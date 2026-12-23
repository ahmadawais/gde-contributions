/**
 * The full-screen form's logic, kept apart from drawing so it can be tested: which fields of a
 * type show, what the form's values send, and which field each problem belongs to.
 *
 * Every field comes from `FIELDS[type]` in the schema. Nothing here is written per type.
 */
import {
	coerce,
	getPath,
	matchValue,
	prepare,
	setPath,
	tagsFor,
	type Data,
	type Mode
} from '../lib/data.js';
import { FIELDS, type DraftType, type Field } from '../lib/schema.js';

/** A value as the form holds it: text for most fields, a boolean for flags, a list for tags. */
export type FormValue = string | boolean | string[];

/** The form's values, by field path (`title`, `metrics.attendees`, ...). */
export type FormValues = Record<string, FormValue>;

/** How a field is edited. */
export type Editor = 'line' | 'area' | 'choice' | 'tags';

export const editorOf = (field: Field): Editor =>
	field.kind === 'text'
		? 'area'
		: field.kind === 'enum' || field.kind === 'bool'
			? 'choice'
			: field.kind === 'tags'
				? 'tags'
				: 'line';

/** Labels for the form's label column. The schema's labels are questions, shown as placeholders. */
const SHORT: Record<string, string> = {
	title: 'Title',
	description: 'Description',
	activityDate: 'Date',
	activityUrl: 'URL',
	tags: 'Tags',
	additionalInfo: 'More info',
	private: 'Private',
	'metrics.attendees': 'Attendees',
	'metrics.readers': 'Readers',
	'metrics.timeSpent': 'Minutes',
	'metrics.impact': 'Impact',
	eventFormat: 'Format',
	country: 'Country',
	city: 'City',
	cityState: 'State',
	cityPlaceId: 'Place ID',
	inPersonAttendees: 'In person',
	productDescription: 'Product',
	format: 'Format',
	interactionType: 'Interaction',
	additionalLinks: 'Links',
	whyIsSignificant: 'Why it matters',
	significanceType: 'Significance'
};

/** A field's short label. `contentType` is "Content type" or "Feedback type", as the schema says. */
export const shortLabel = (field: Field): string =>
	field.path === 'contentType' ? field.label : (SHORT[field.path] ?? field.label);

/** Shorter still, for terminals under 60 columns. */
export const tinyLabel = (field: Field): string => {
	const label = shortLabel(field);
	return label.length <= 7 ? label : label.slice(0, 6) + '.';
};

/** Whether a field applies to an event format: location fields need In-Person or Hybrid. */
export const isShownFor = (field: Field, eventFormat: string | undefined): boolean =>
	!field.whenEventFormat || field.whenEventFormat.includes(eventFormat ?? '');

/** The event format the values pick, matched to Advocu's spelling, or the fallback. */
export const eventFormatOf = (values: FormValues, fallback?: string): string | undefined => {
	const raw = values.eventFormat;
	if (typeof raw === 'string' && raw)
		return matchValue(raw, ['In-Person', 'Virtual', 'Hybrid']) ?? raw;
	return fallback;
};

export interface VisibleOptions {
	/** Update: only these fields (by path). Picking `eventFormat` brings the location fields along. */
	only?: readonly string[];
	/** Update: the activity's current event format, when the form does not change it. */
	eventFormat?: string;
}

/**
 * The fields the form shows, in schema order. Location fields show only for In-Person or Hybrid
 * events, and in-person attendees only for Hybrid ones.
 */
export const visibleFields = (
	type: DraftType,
	values: FormValues,
	options: VisibleOptions = {}
): Field[] => {
	const format = eventFormatOf(values, options.eventFormat);
	const only = options.only ? new Set(options.only) : null;
	return FIELDS[type].filter((field) => {
		if (only && !only.has(field.path) && !(field.whenEventFormat && only.has('eventFormat')))
			return false;
		return isShownFor(field, format);
	});
};

/** The value a field starts with when nothing fills it. */
export const emptyValue = (field: Field): FormValue =>
	field.kind === 'tags' ? [] : field.kind === 'bool' ? false : '';

/** Today as YYYY-MM-DD. */
export const today = () => new Date().toISOString().slice(0, 10);

/**
 * The form's starting values: from flags or `--json` when adding, or from the activity when
 * updating. Choices and tags are matched to Advocu's spelling when they can be.
 */
export const initialValues = (
	type: DraftType,
	data: Data,
	mode: Mode,
	now = today()
): FormValues => {
	const values: FormValues = {};
	for (const field of FIELDS[type]) {
		const raw = getPath(data, field.path);
		if (raw === undefined || raw === null) {
			values[field.path] = field.kind === 'date' && mode === 'draft' ? now : emptyValue(field);
			continue;
		}
		if (field.kind === 'tags') {
			const list = Array.isArray(raw) ? raw : String(raw).split(',');
			const allowed = tagsFor(mode);
			values[field.path] = list
				.map((tag) => String(tag))
				.filter((tag) => tag.trim())
				.map((tag) => matchValue(tag, allowed) ?? tag.trim());
		} else if (field.kind === 'bool') {
			values[field.path] = coerce(field, raw) === true;
		} else if (field.kind === 'enum') {
			values[field.path] = matchValue(String(raw), field.values ?? []) ?? String(raw);
		} else {
			values[field.path] = String(raw);
		}
	}
	return values;
};

/** Whether a value counts as filled in. */
export const isFilled = (value: FormValue | undefined): boolean =>
	Array.isArray(value)
		? value.length > 0
		: typeof value === 'boolean'
			? true
			: (value ?? '').trim() !== '';

/**
 * The request body for the shown fields. Empty fields are left out; flags are always sent, as
 * 0.1.0's prompts did. When updating, a tags field left empty clears the tags.
 */
export const formData = (fields: readonly Field[], values: FormValues, mode: Mode): Data => {
	const data: Data = {};
	for (const field of fields) {
		const value = values[field.path];
		if (value === undefined) continue;
		if (field.kind === 'tags') {
			const list = (value as string[]) ?? [];
			if (list.length || mode === 'update') setPath(data, field.path, [...list]);
			continue;
		}
		if (!isFilled(value)) continue;
		setPath(data, field.path, coerce(field, value));
	}
	return data;
};

export interface FormCheck {
	/** The body to send, normalised by `prepare`. */
	data: Data;
	/** The first problem per field path. */
	byField: Record<string, string>;
	/** Problems that belong to no shown field. */
	other: string[];
	/** Every problem, as `prepare` words them. */
	all: string[];
}

const sentence = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Check the form's values with `prepare`, and put each problem under its field. */
export const checkForm = (
	type: DraftType,
	fields: readonly Field[],
	values: FormValues,
	mode: Mode,
	context: { eventFormat?: string } = {}
): FormCheck => {
	const { data, errors } = prepare(type, formData(fields, values, mode), mode, context);
	const all = [...errors];
	if (mode === 'draft' && !isFilled(values.title)) all.unshift('title: a title is required');
	const byField: Record<string, string> = {};
	const other: string[] = [];
	const paths = new Set(fields.map((field) => field.path));
	for (const error of all) {
		const match = error.match(/^([\w.]+): (.*)$/);
		if (match && paths.has(match[1])) {
			byField[match[1]] ??= sentence(match[2]);
		} else other.push(error);
	}
	return { data, byField, other, all };
};

/** A value as text, for the preview and the field picker. */
export const displayValue = (field: Field, value: FormValue | undefined): string => {
	if (value === undefined) return '';
	if (Array.isArray(value)) return value.map((tag) => tag.trim()).join(', ');
	if (typeof value === 'boolean') return value ? 'yes' : 'no';
	return value;
};

// Tags

export interface TagGroup {
	name: string;
	tags: string[];
}

/** Tags grouped by their prefix: "AI - Gemini" goes under "AI". */
export const tagGroups = (mode: Mode): TagGroup[] => {
	const groups = new Map<string, string[]>();
	for (const tag of tagsFor(mode)) {
		const name = tag.split(' - ')[0].trim();
		groups.set(name, [...(groups.get(name) ?? []), tag]);
	}
	return [...groups.entries()].map(([name, tags]) => ({ name, tags }));
};

const squash = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

export type TagRow =
	| { kind: 'group'; name: string; count: number }
	| { kind: 'tag'; tag: string; group: string };

/**
 * The picker's rows for a filter: a heading for each group of more than one tag, then its tags.
 * A query matches a tag's text, or its group's name.
 */
export const tagRows = (mode: Mode, query = ''): TagRow[] => {
	const needle = squash(query);
	const rows: TagRow[] = [];
	for (const group of tagGroups(mode)) {
		const groupHit = needle && squash(group.name).includes(needle);
		const tags = group.tags.filter((tag) => !needle || groupHit || squash(tag).includes(needle));
		if (!tags.length) continue;
		if (group.tags.length > 1) rows.push({ kind: 'group', name: group.name, count: tags.length });
		for (const tag of tags) rows.push({ kind: 'tag', tag, group: group.name });
	}
	return rows;
};

/** Add or remove a tag, keeping the order they were picked in. */
export const toggleTag = (picked: readonly string[], tag: string): string[] =>
	picked.includes(tag) ? picked.filter((value) => value !== tag) : [...picked, tag];
