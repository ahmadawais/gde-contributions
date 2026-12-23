import * as clack from '@clack/prompts';
import { FIELDS, type DraftType, type Field } from './schema.js';
import { coerce, getPath, setPath, tagsFor, type Data, type Mode } from './data.js';

export const guard = <T>(v: T | symbol): T => {
	if (clack.isCancel(v)) {
		clack.cancel('Cancelled.');
		process.exit(0);
	}
	return v as T;
};

const today = () => new Date().toISOString().slice(0, 10);

const textRule = (field: Field, required: boolean) => (raw: string) => {
	const v = (raw ?? '').trim();
	if (!v) return required ? `${field.label} is required` : undefined;
	if (field.min !== undefined && v.length < field.min) return `At least ${field.min} characters`;
	if (field.max !== undefined && v.length > field.max) return `At most ${field.max} characters (has ${v.length})`;
	if (field.kind === 'url' && !/^https?:\/\//.test(v)) return 'Must start with http:// or https://';
	if (field.kind === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))))
		return 'Use YYYY-MM-DD';
	if (field.kind === 'int') {
		const n = Number(v.replace(/[,_\s]/g, ''));
		if (!Number.isInteger(n)) return 'Enter a whole number';
		if (field.min !== undefined && n < field.min) return `Must be ${field.min} or more`;
	}
	return undefined;
};

/** Group tags by their prefix ("AI - Gemini" goes under "AI") for the picker. */
const groupTags = (mode: Mode) => {
	const groups: Record<string, { value: string; label: string }[]> = {};
	for (const t of tagsFor(mode)) {
		const [head] = t.split(' - ');
		const group = head.trim();
		(groups[group] ??= []).push({ value: t, label: t.trim() });
	}
	return groups;
};

export const askField = async (field: Field, mode: Mode, current?: unknown): Promise<unknown> => {
	const required = mode === 'draft' && field.path === 'title';
	const hint = required ? '' : ' (optional)';

	switch (field.kind) {
		case 'bool':
			return guard(await clack.confirm({ message: field.label, initialValue: Boolean(current) }));

		case 'enum': {
			const SKIP = '__skip__';
			const v = guard(
				await clack.select({
					message: field.label + hint,
					initialValue: (current as string) ?? undefined,
					options: [
						...(field.values ?? []).map((value) => ({ value, label: value })),
						{ value: SKIP, label: mode === 'draft' ? 'Skip' : 'Keep as is' }
					]
				})
			) as string;
			return v === SKIP ? (mode === 'update' ? current : undefined) : v;
		}

		case 'tags': {
			const v = guard(
				await clack.groupMultiselect({
					message: `${field.label}${hint}: space to pick, enter to confirm`,
					options: groupTags(mode),
					initialValues: Array.isArray(current) ? (current as string[]) : [],
					required: false
				})
			) as string[];
			return v.length ? v : mode === 'update' ? [] : undefined;
		}

		default: {
			const initial =
				current !== undefined ? String(current) : field.kind === 'date' && mode === 'draft' ? today() : '';
			const v = guard(
				await clack.text({
					message: field.label + hint,
					initialValue: initial,
					validate: textRule(field, required)
				})
			) as string;
			return v.trim() ? coerce(field, v) : undefined;
		}
	}
};

/**
 * Ask for every field of a type that is not already in `given`.
 * Location fields are only asked for in-person or hybrid events.
 */
export const promptMissing = async (type: DraftType, given: Data): Promise<Data> => {
	const data: Data = structuredClone(given);
	for (const field of FIELDS[type]) {
		if (getPath(data, field.path) !== undefined) continue;
		if (field.whenEventFormat && !field.whenEventFormat.includes(String(data.eventFormat ?? ''))) continue;
		const v = await askField(field, 'draft');
		if (v !== undefined) setPath(data, field.path, v);
	}
	return data;
};

/** Let the user pick fields of an existing activity, then edit them. Returns only the changes. */
export const promptChanges = async (type: DraftType, current: Data): Promise<Data> => {
	const fields = FIELDS[type];
	const picked = guard(
		await clack.multiselect({
			message: 'Which fields do you want to change?',
			options: fields.map((x) => {
				const v = getPath(current, x.path);
				const shown = Array.isArray(v) ? v.map((t) => String(t).trim()).join(', ') : v;
				return {
					value: x.path,
					label: x.label,
					hint: shown === undefined || shown === '' ? 'empty' : String(shown).slice(0, 50)
				};
			}),
			required: true
		})
	) as string[];

	const changes: Data = {};
	for (const path of picked) {
		const field = fields.find((x) => x.path === path)!;
		const v = await askField(field, 'update', getPath(current, path));
		if (v !== undefined) setPath(changes, path, v);
	}
	return changes;
};
