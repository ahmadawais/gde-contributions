import { blue, dim, fail, green } from '../lib/output.js';
import { DRAFT_TYPES, FIELDS, isDraftType, TYPE_LABELS, type Field } from '../lib/schema.js';

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const rules = (f: Field): string => {
	const r: string[] = [];
	if (f.kind === 'int') r.push(`number >= ${f.min ?? 0}`);
	if (f.kind === 'date') r.push('YYYY-MM-DD');
	if (f.kind === 'url') r.push('http(s) URL');
	if (f.kind === 'bool') r.push('flag');
	if (f.kind === 'tags') r.push('comma separated, see: gdec tags');
	if (f.min && f.kind !== 'int') r.push(`min ${f.min}`);
	if (f.max) r.push(`max ${f.max}`);
	if (f.whenEventFormat) r.push(`only ${f.whenEventFormat.join('/')}`);
	return r.join(', ');
};

export const types = (type: string | undefined, opts: { json?: boolean }) => {
	if (type && !isDraftType(type)) fail(`Unknown type "${type}". One of: ${DRAFT_TYPES.join(', ')}`);
	const list = type ? [type as (typeof DRAFT_TYPES)[number]] : [...DRAFT_TYPES];
	if (opts.json) {
		console.log(JSON.stringify(Object.fromEntries(list.map((t) => [t, FIELDS[t]])), null, 2));
		return;
	}
	for (const t of list) {
		console.log(`${blue(t)} ${dim(TYPE_LABELS[t])}`);
		for (const f of FIELDS[t]) {
			console.log(`  ${green(`--${kebab(f.option)}`.padEnd(24))} ${f.path.padEnd(20)} ${f.label} ${dim(rules(f))}`);
			if (f.values) console.log(dim(`  ${''.padEnd(45)}${f.values.join(' | ')}`));
		}
		console.log('');
	}
};
