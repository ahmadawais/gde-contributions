import { getToken } from './token.js';
import type { ActivityType, DraftType } from './schema.js';
import type { Data } from './data.js';

export const BASE_URL = 'https://api.advocu.com/personal-api/v1/gde';

/** The API root. GDEC_API_URL points it at a local mock, for tests and screenshots. */
const apiUrl = () => process.env.GDEC_API_URL || BASE_URL;

/** Advocu allows 60 requests a minute per IP. Stay a little under it. */
const MIN_GAP_MS = 1100;
const RETRY_429_MS = 61_000;

export interface Activity {
	activityId: string;
	type: ActivityType;
	data: Data;
	submissionDate: string;
	updatedDate: string;
	archiveDate?: string;
}

export interface ListQuery {
	from?: string;
	to?: string;
	updatedAfter?: string;
	page?: number;
	size?: number;
}

export class ApiError extends Error {
	constructor(
		message: string,
		public status: number,
		public body: string
	) {
		super(message);
	}
}

let lastCall = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const explain = (status: number, body: string): string => {
	let detail = body;
	try {
		const j = JSON.parse(body);
		const parts = [j.message, j.error, ...(Array.isArray(j.errors) ? j.errors.map((e: unknown) => JSON.stringify(e)) : [])];
		detail = parts.filter(Boolean).join(' ') || body;
	} catch {}
	if (status === 401 || status === 403)
		return 'Advocu rejected your token. Run `gdec login` with a fresh token from https://app.advocu.com/settings/integrations/personal-api';
	if (status === 404) return `Not found. ${detail}`.trim();
	if (status === 429) return 'Rate limited by Advocu (60 requests a minute). Wait a minute and try again.';
	return `Advocu API error ${status}: ${detail}`;
};

export interface Client {
	request: <T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown) => Promise<T>;
	listActivities: (q?: ListQuery) => Promise<Activity[]>;
	listAllActivities: (q?: Omit<ListQuery, 'page' | 'size'>, onPage?: (n: number) => void) => Promise<Activity[]>;
	createDraft: (type: DraftType, data: Data) => Promise<{ id: string }>;
	updateActivity: (id: string, data: Data) => Promise<unknown>;
}

export const createClient = async (opts: { token?: string; fetch?: typeof fetch } = {}): Promise<Client> => {
	const token = opts.token ?? (await getToken());
	const doFetch = opts.fetch ?? fetch;

	const request = async <T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown, retries = 2): Promise<T> => {
		const wait = lastCall + MIN_GAP_MS - Date.now();
		if (wait > 0) await sleep(wait);
		lastCall = Date.now();

		const res = await doFetch(`${apiUrl()}${path}`, {
			method,
			headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
			body: body === undefined ? undefined : JSON.stringify(body)
		});

		if (res.status === 429 && retries > 0) {
			process.stderr.write('Rate limited by Advocu, waiting 61s before retrying...\n');
			await sleep(RETRY_429_MS);
			return request<T>(method, path, body, retries - 1);
		}

		const text = await res.text();
		if (!res.ok) throw new ApiError(explain(res.status, text), res.status, text);
		return (text ? JSON.parse(text) : {}) as T;
	};

	const listActivities = async (q: ListQuery = {}) => {
		const params = new URLSearchParams();
		for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') params.set(k, String(v));
		const qs = params.toString();
		const res = await request<{ content?: Activity[] }>('GET', `/activities${qs ? `?${qs}` : ''}`);
		return res.content ?? [];
	};

	const listAllActivities: Client['listAllActivities'] = async (q = {}, onPage) => {
		const all: Activity[] = [];
		for (let page = 0; ; page++) {
			const batch = await listActivities({ ...q, page, size: 100 });
			all.push(...batch);
			onPage?.(page + 1);
			if (batch.length < 100) return all;
		}
	};

	return {
		request,
		listActivities,
		listAllActivities,
		createDraft: (type, data) => request<{ id: string }>('POST', `/activity-drafts/${type}`, data),
		updateActivity: (id, data) => request('PATCH', `/activities/${encodeURIComponent(id)}`, { data })
	};
};
