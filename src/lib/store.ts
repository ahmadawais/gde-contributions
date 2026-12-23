import Conf from 'conf';
import type { DraftType } from './schema.js';

export const TOKEN_KEY = 'AdvocuAccessToken';
const DRAFTS_KEY = 'drafts';

// GDEC_CONFIG_DIR keeps tests and screenshots away from the real config (and its token).
export const config = new Conf({
	projectName: 'gde-contributions',
	...(process.env.GDEC_CONFIG_DIR ? { cwd: process.env.GDEC_CONFIG_DIR } : {})
});

/** Advocu has no endpoint to list drafts, so the CLI keeps its own record of drafts it created. */
export interface DraftRecord {
	id: string;
	type: DraftType;
	title?: string;
	url?: string;
	date?: string;
	createdAt: string;
}

export const getDrafts = (): DraftRecord[] => (config.get(DRAFTS_KEY) as DraftRecord[] | undefined) ?? [];

export const saveDraft = (d: DraftRecord) => config.set(DRAFTS_KEY, [...getDrafts(), d]);

export const clearDrafts = () => config.delete(DRAFTS_KEY);

const norm = (s?: string) => (s ?? '').trim().toLowerCase();

/**
 * Same title, or same URL on the same date. A URL alone is not enough:
 * many talks share one link, like a talks page.
 */
export const isSameActivity = (
	a: { title?: unknown; url?: unknown; date?: unknown },
	b: { title?: unknown; url?: unknown; date?: unknown }
) =>
	Boolean(
		(a.title && norm(String(a.title)) === norm(String(b.title ?? ''))) ||
			(a.url && a.date && norm(String(a.url)) === norm(String(b.url ?? '')) && a.date === b.date)
	);

/** A draft of the same type this CLI already sent. */
export const findDuplicateDraft = (type: DraftType, title?: string, url?: string, date?: string) =>
	getDrafts().find((d) => d.type === type && isSameActivity({ title, url, date }, d));
