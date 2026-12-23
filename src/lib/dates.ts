/** Accept 2026-01-31 or a full ISO time; Advocu wants 2026-01-31T00:00:00Z. */
export const toIso = (v: string | undefined, name: string): string | undefined => {
	if (!v) return undefined;
	if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${v}T00:00:00Z`;
	const d = new Date(v);
	if (Number.isNaN(d.getTime())) throw new Error(`${name}: "${v}" is not a date. Use 2026-01-31 or 2026-01-31T00:00:00Z`);
	return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
};
