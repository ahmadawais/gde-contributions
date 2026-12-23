import { FIELDS, type DraftType, type Field } from './schema.js';
import { ACTIVITY_TAGS, DRAFT_TAGS } from './tags.js';

export type Mode = 'draft' | 'update';
export type Data = Record<string, unknown>;

const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const URL_RE = /^https?:\/\/(www\.)?.*$/;

const squash = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Match a value to an allowed one, ignoring case and extra spaces. */
export const matchValue = (input: string, allowed: readonly string[]): string | undefined => {
	if (allowed.includes(input)) return input;
	const want = squash(input);
	return allowed.find((v) => squash(v) === want);
};

export const tagsFor = (mode: Mode): readonly string[] => (mode === 'draft' ? DRAFT_TAGS : ACTIVITY_TAGS);

export const getPath = (obj: Data, path: string): unknown =>
	path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Data)[k] : undefined), obj);

export const setPath = (obj: Data, path: string, value: unknown) => {
	const keys = path.split('.');
	let cur = obj;
	for (const k of keys.slice(0, -1)) {
		if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
		cur = cur[k] as Data;
	}
	cur[keys[keys.length - 1]] = value;
};

const splitList = (v: unknown): string[] =>
	(Array.isArray(v) ? v : String(v).split(','))
		.map((s) => String(s).trim())
		.filter((s) => s.length > 0);

/** Turn a raw value (from a flag, prompt or JSON) into the type the API expects. */
export const coerce = (field: Field, value: unknown): unknown => {
	if (value === undefined || value === null) return undefined;
	switch (field.kind) {
		case 'int': {
			const n = typeof value === 'number' ? value : Number(String(value).replace(/[,_\s]/g, ''));
			return Number.isFinite(n) ? n : value;
		}
		case 'bool':
			if (typeof value === 'boolean') return value;
			return ['true', 'yes', 'y', '1'].includes(String(value).toLowerCase());
		case 'tags':
			return splitList(value);
		default:
			return typeof value === 'string' ? value.trim() : value;
	}
};

/** Build a request body from flat CLI options, keyed by each field's option name. */
export const fromOptions = (type: DraftType, opts: Record<string, unknown>): Data => {
	const data: Data = {};
	for (const field of FIELDS[type]) {
		const v = coerce(field, opts[field.option]);
		if (v !== undefined) setPath(data, field.path, v);
	}
	return data;
};

/**
 * Accept a JSON entry in either shape: nested like the API (`metrics.readers`)
 * or flat like the CLI flags (`readers`, `date`, `url`).
 */
export const fromJson = (type: DraftType, input: Data): Data => {
	const data: Data = {};
	const known = new Set(['type', 'data']);
	const src = (input.data && typeof input.data === 'object' ? input.data : input) as Data;
	for (const field of FIELDS[type]) {
		const raw = getPath(src, field.path) ?? src[field.option];
		const v = coerce(field, raw);
		if (v !== undefined) setPath(data, field.path, v);
		known.add(field.path.split('.')[0]).add(field.option);
	}
	for (const k of Object.keys(src)) if (!known.has(k)) setPath(data, k, src[k]);
	if (src.metrics && typeof src.metrics === 'object') {
		for (const [k, v] of Object.entries(src.metrics as Data)) {
			if (getPath(data, `metrics.${k}`) === undefined) setPath(data, `metrics.${k}`, v);
		}
	}
	return data;
};

/** Normalise enums and tags to Advocu's exact spelling and check every rule from the docs. */
export const prepare = (
	type: DraftType,
	input: Data,
	mode: Mode,
	ctx: { eventFormat?: string } = {}
): { data: Data; errors: string[] } => {
	const fields = FIELDS[type];
	const errors: string[] = [];
	const data: Data = structuredClone(input);

	const allowedTop = new Set(fields.map((x) => x.path.split('.')[0]));
	const allowedMetrics = new Set(
		fields.filter((x) => x.path.startsWith('metrics.')).map((x) => x.path.slice(8))
	);
	for (const k of Object.keys(data)) {
		if (!allowedTop.has(k)) errors.push(`${k}: not a ${type} field`);
	}
	if (data.metrics && typeof data.metrics === 'object') {
		for (const k of Object.keys(data.metrics as Data)) {
			if (!allowedMetrics.has(k)) errors.push(`metrics.${k}: not a ${type} metric`);
		}
	}

	const eventFormatRaw = (data.eventFormat as string | undefined) ?? ctx.eventFormat;
	const eventFormat = eventFormatRaw ? (matchValue(eventFormatRaw, ['In-Person', 'Virtual', 'Hybrid']) ?? eventFormatRaw) : undefined;

	for (const field of fields) {
		const v = getPath(data, field.path);
		if (v === undefined) continue;
		const name = field.path;

		const knowsFormat = mode === 'draft' || eventFormat !== undefined;
		if (field.whenEventFormat && knowsFormat && !field.whenEventFormat.includes(eventFormat ?? '')) {
			errors.push(`${name}: only allowed when eventFormat is ${field.whenEventFormat.join(' or ')}`);
			continue;
		}

		switch (field.kind) {
			case 'string':
			case 'text':
			case 'url':
			case 'date': {
				if (typeof v !== 'string') {
					errors.push(`${name}: must be text`);
					break;
				}
				if (field.min !== undefined && v.length < field.min)
					errors.push(`${name}: at least ${field.min} characters`);
				if (field.max !== undefined && v.length > field.max)
					errors.push(`${name}: at most ${field.max} characters (has ${v.length})`);
				if (field.kind === 'url' && !URL_RE.test(v)) errors.push(`${name}: must start with http:// or https://`);
				if (field.kind === 'date' && (!DATE_RE.test(v) || Number.isNaN(Date.parse(v))))
					errors.push(`${name}: must be a date like 2026-01-31`);
				break;
			}
			case 'int':
				if (typeof v !== 'number' || !Number.isInteger(v)) errors.push(`${name}: must be a whole number`);
				else if (field.min !== undefined && v < field.min) errors.push(`${name}: must be ${field.min} or more`);
				break;
			case 'bool':
				if (typeof v !== 'boolean') errors.push(`${name}: must be true or false`);
				break;
			case 'enum': {
				const hit = typeof v === 'string' ? matchValue(v, field.values ?? []) : undefined;
				if (hit) setPath(data, field.path, hit);
				else errors.push(`${name}: "${v}" is not one of: ${(field.values ?? []).join(', ')}`);
				break;
			}
			case 'tags': {
				if (!Array.isArray(v)) {
					errors.push(`${name}: must be a list`);
					break;
				}
				const allowed = tagsFor(mode);
				const out: string[] = [];
				for (const t of v) {
					const hit = matchValue(String(t), allowed);
					if (hit) {
						if (!out.includes(hit)) out.push(hit);
					} else errors.push(`tags: "${t}" is not a valid tag (run: gdec tags)`);
				}
				setPath(data, field.path, out);
				break;
			}
		}
	}

	return { data, errors };
};

/** Merge plain objects one level deep, so `metrics` from both sides is kept. Later wins. */
export const merge = (...parts: Data[]): Data => {
	const out: Data = {};
	for (const p of parts) {
		for (const [k, v] of Object.entries(p)) {
			const prev = out[k];
			out[k] =
				v && typeof v === 'object' && !Array.isArray(v) && prev && typeof prev === 'object' && !Array.isArray(prev)
					? { ...(prev as Data), ...(v as Data) }
					: v;
		}
	}
	return out;
};
