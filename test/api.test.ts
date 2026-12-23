import { describe, expect, it } from 'vitest';
import { createClient } from '../src/lib/api.js';

const fakeFetch = (pages: unknown[][], calls: string[]) =>
	(async (url: string, init: RequestInit) => {
		calls.push(`${init.method} ${url}`);
		const page = Number(new URL(url).searchParams.get('page') ?? 0);
		return new Response(JSON.stringify({ content: pages[page] ?? [] }), { status: 200 });
	}) as unknown as typeof fetch;

describe('api client', () => {
	it('pages through all activities until a short page', async () => {
		const calls: string[] = [];
		const full = Array.from({ length: 100 }, (_, i) => ({ activityId: String(i) }));
		const client = await createClient({ token: 't', fetch: fakeFetch([full, [{ activityId: 'x' }]], calls) });
		const all = await client.listAllActivities({ from: '2026-01-01T00:00:00Z' });
		expect(all).toHaveLength(101);
		expect(calls[0]).toBe('GET https://api.advocu.com/personal-api/v1/gde/activities?from=2026-01-01T00%3A00%3A00Z&page=0&size=100');
	}, 10_000);

	it('sends drafts and updates to the right endpoints', async () => {
		const calls: { method?: string; url: string; body?: string; auth?: string }[] = [];
		const f = (async (url: string, init: RequestInit) => {
			calls.push({ method: init.method, url, body: init.body as string, auth: (init.headers as Record<string, string>).Authorization });
			return new Response(JSON.stringify({ id: 'd1' }), { status: 201 });
		}) as unknown as typeof fetch;
		const client = await createClient({ token: 'secret', fetch: f });
		expect(await client.createDraft('workshop', { title: 'WS' })).toEqual({ id: 'd1' });
		await client.updateActivity('abc', { title: 'New' });
		expect(calls[0]).toMatchObject({ method: 'POST', url: expect.stringMatching(/\/activity-drafts\/workshop$/), auth: 'Bearer secret' });
		expect(calls[1]).toMatchObject({ method: 'PATCH', url: expect.stringMatching(/\/activities\/abc$/), body: '{"data":{"title":"New"}}' });
	}, 10_000);

	it('explains API errors', async () => {
		const f = (async () => new Response('{"message":"tags[0] invalid"}', { status: 400 })) as unknown as typeof fetch;
		const client = await createClient({ token: 't', fetch: f });
		await expect(client.createDraft('stories', {})).rejects.toThrow('Advocu API error 400: tags[0] invalid');
	}, 10_000);
});
