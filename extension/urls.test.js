import {describe, expect, it} from 'vitest';
import './urls.js'; // classic script: defines globalThis.AdvocuUrls

const U = globalThis.AdvocuUrls;
const T = Date.UTC(2026, 11, 23, 9, 0);

describe('classify: GitHub', () => {
	it('normalises repo URLs', () => {
		for (const s of [
			'https://github.com/ahmadawais/cut',
			'https://github.com/ahmadawais/cut/',
			'https://github.com/ahmadawais/cut.git',
			'https://github.com/ahmadawais/cut?tab=readme-ov-file#readme',
			'http://www.github.com/ahmadawais/cut',
			'github.com/ahmadawais/cut',
			'https://github.com/ahmadawais/cut/tree/main/src',
			'  - https://github.com/ahmadawais/cut (CLI)  ',
		]) {
			expect(U.classify(s), s).toEqual({
				type: 'github',
				url: 'https://github.com/ahmadawais/cut',
				key: 'https://github.com/ahmadawais/cut',
			});
		}
	});

	it('keeps casing in the URL, not in the key', () => {
		expect(
			U.classify('https://github.com/CommandCodeAI/Command-Code'),
		).toEqual({
			type: 'github',
			url: 'https://github.com/CommandCodeAI/Command-Code',
			key: 'https://github.com/commandcodeai/command-code',
		});
	});

	it('refuses non-repo paths', () => {
		for (const s of [
			'https://github.com/ahmadawais',
			'https://github.com/',
			'https://github.com/settings/profile',
			'https://github.com/orgs/vercel/repositories',
			'https://github.com/marketplace/actions',
			'https://github.com/topics/cli',
			'https://gist.github.com/ahmadawais/abc123',
		]) {
			expect(U.classify(s).type, s).toBe(null);
		}
		expect(U.classify('https://github.com/settings/profile').reason).toBe(
			'not a GitHub repo',
		);
	});
});

describe('classify: YouTube', () => {
	const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
	it('normalises every video URL form', () => {
		for (const s of [
			'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
			'https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s&list=PL123',
			'https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ',
			'https://youtu.be/dQw4w9WgXcQ',
			'https://youtu.be/dQw4w9WgXcQ?si=abc&t=10',
			'youtu.be/dQw4w9WgXcQ',
			'https://www.youtube.com/shorts/dQw4w9WgXcQ',
			'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share',
			'www.youtube.com/watch?v=dQw4w9WgXcQ.',
		]) {
			expect(U.classify(s), s).toEqual({type: 'youtube', url, key: url});
		}
	});

	it('refuses channels, playlists and bad ids', () => {
		for (const s of [
			'https://www.youtube.com/@AhmadAwais',
			'https://www.youtube.com/playlist?list=PL123',
			'https://www.youtube.com/watch?v=short',
			'https://youtu.be/',
			'https://www.youtube.com/shorts/',
		]) {
			expect(U.classify(s).type, s).toBe(null);
		}
		expect(U.classify('https://www.youtube.com/@AhmadAwais').reason).toBe(
			'not a YouTube video',
		);
	});
});

describe('classify: anything else', () => {
	it('is invalid', () => {
		expect(U.classify('https://ahmadawais.com/talks')).toEqual({
			type: null,
			reason: 'not GitHub or YouTube',
		});
		expect(U.classify('hello world')).toEqual({
			type: null,
			reason: 'not a URL',
		});
		expect(U.classify('javascript:alert(1)').type).toBe(null);
		expect(U.classify('ftp://github.com/a/b').type).toBe(null);
	});
});

describe('parseList', () => {
	it('classifies, dedupes and skips blank and # lines', () => {
		const items = U.parseList(
			[
				'# my repos',
				'https://github.com/ahmadawais/cut',
				'',
				'https://github.com/AhmadAwais/cut.git',
				'https://youtu.be/dQw4w9WgXcQ',
				'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
				'https://example.com',
				'   ',
			].join('\r\n'),
		);
		expect(items.map(i => [i.type, i.status])).toEqual([
			['github', 'ready'],
			['github', 'duplicate'],
			['youtube', 'ready'],
			['youtube', 'duplicate'],
			[null, 'invalid'],
		]);
		expect(items[1].reason).toBe('already in this list');
		expect(items[4]).toMatchObject({
			line: 'https://example.com',
			url: null,
			reason: 'not GitHub or YouTube',
		});
	});

	it('caps the number of lines', () => {
		const text = Array.from(
			{length: U.MAX_LINES + 50},
			(_, i) => `https://github.com/a/r${i}`,
		).join('\n');
		expect(U.parseList(text)).toHaveLength(U.MAX_LINES);
		expect(U.parseList(undefined)).toEqual([]);
	});
});

describe('history', () => {
	it('plan skips what was posted before, unless forced', () => {
		const items = U.parseList(
			'https://github.com/ahmadawais/cut\nhttps://youtu.be/dQw4w9WgXcQ\nnope',
		);
		const history = U.remember({}, 'https://github.com/ahmadawais/cut', T);
		const planned = U.plan(items, history);
		expect(planned.map(i => i.status)).toEqual([
			'skipped',
			'ready',
			'invalid',
		]);
		expect(planned[0].reason).toBe('posted 2026-12-23');
		expect(U.plan(items, history, true).map(i => i.status)).toEqual([
			'ready',
			'ready',
			'invalid',
		]);
		expect(items[0].status).toBe('ready'); // plan does not mutate
	});

	it('cleanHistory drops junk and keeps the newest entries', () => {
		const iso = new Date(T).toISOString();
		expect(
			U.cleanHistory({
				'https://github.com/a/b': iso,
				'https://www.youtube.com/watch?v=dQw4w9WgXcQ': iso,
				'https://github.com/A/B': iso, // not a normalised key
				'https://example.com': iso,
				'https://github.com/a/c': 'yesterday',
				'https://github.com/a/d': 5,
			}),
		).toEqual({
			'https://github.com/a/b': iso,
			'https://www.youtube.com/watch?v=dQw4w9WgXcQ': iso,
		});
		expect(U.cleanHistory(null)).toEqual({});
		expect(U.cleanHistory(['x'])).toEqual({});

		let h = {};
		for (let i = 0; i < U.MAX_HISTORY + 5; i++)
			h[`https://github.com/a/r${i}`] = new Date(
				T + i * 1000,
			).toISOString();
		h = U.cleanHistory(h);
		expect(Object.keys(h)).toHaveLength(U.MAX_HISTORY);
		expect(h['https://github.com/a/r0']).toBeUndefined();
		expect(
			Object.hasOwn(
				U.remember(h, 'https://github.com/a/new', T + 1e9),
				'https://github.com/a/new',
			),
		).toBe(true);
	});
});

describe('thumbnailPlan', () => {
	const yt = id => ({
		kind: 'youtube',
		urls: [
			`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
			`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
		],
	});
	it('YouTube: maxres, then hq, for every video URL form', () => {
		for (const s of [
			'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1',
			'https://youtu.be/dQw4w9WgXcQ?si=x',
			'https://www.youtube.com/shorts/dQw4w9WgXcQ',
			'https://www.youtube.com/live/dQw4w9WgXcQ',
		])
			expect(U.thumbnailPlan(s), s).toEqual(yt('dQw4w9WgXcQ'));
	});

	it('GitHub: the opengraph image of the repo, PR or issue', () => {
		const og = p => ({
			kind: 'github',
			urls: [`https://opengraph.githubassets.com/1/${p}`],
		});
		expect(U.thumbnailPlan('https://github.com/ahmadawais/cut')).toEqual(
			og('ahmadawais/cut'),
		);
		expect(
			U.thumbnailPlan('https://github.com/ahmadawais/cut.git'),
		).toEqual(og('ahmadawais/cut'));
		expect(
			U.thumbnailPlan('https://github.com/ahmadawais/cut/tree/main/src'),
		).toEqual(og('ahmadawais/cut'));
		expect(
			U.thumbnailPlan('https://github.com/vercel/ai/pull/1234/files'),
		).toEqual(og('vercel/ai/pull/1234'));
		expect(
			U.thumbnailPlan('https://github.com/vercel/ai/issues/77#top'),
		).toEqual(og('vercel/ai/issues/77'));
	});

	it('anything else: read the page; no plan for bad or private links', () => {
		expect(U.thumbnailPlan('https://commandcode.ai')).toEqual({
			kind: 'page',
			page: 'https://commandcode.ai/',
		});
		expect(U.thumbnailPlan('https://ahmadawais.com/talks#x')).toEqual({
			kind: 'page',
			page: 'https://ahmadawais.com/talks',
		});
		expect(U.thumbnailPlan('https://github.com/settings')).toEqual({
			kind: 'page',
			page: 'https://github.com/settings',
		});
		for (const s of [
			'',
			undefined,
			'not a link',
			'http://example.com',
			'https://localhost:3000',
			'https://192.168.1.1/x',
			'https://[::1]/',
			'https://printer.local/',
		])
			expect(U.thumbnailPlan(s), String(s)).toBe(null);
	});
});

describe('metaImage', () => {
	it('prefers og:image, then twitter:image, resolved against the page', () => {
		const base = 'https://example.com/blog/post';
		expect(
			U.metaImage(
				'<meta property="og:image" content="/img/a.png?x=1&amp;y=2">',
				base,
			),
		).toBe('https://example.com/img/a.png?x=1&y=2');
		expect(
			U.metaImage(`<meta content='b.jpg' property='og:image'>`, base),
		).toBe('https://example.com/blog/b.jpg');
		expect(
			U.metaImage(
				'<meta name="twitter:image" content="https://cdn.x.com/t.png"><meta property="og:image" content="https://cdn.x.com/o.png">',
				base,
			),
		).toBe('https://cdn.x.com/o.png');
		expect(
			U.metaImage(
				'<META NAME=twitter:image CONTENT=https://cdn.x.com/t.png>',
				base,
			),
		).toBe('https://cdn.x.com/t.png');
		expect(
			U.metaImage(
				'<meta property="og:image" content="javascript:alert(1)"><meta name="twitter:image" content="//cdn.x.com/t.png">',
				base,
			),
		).toBe('https://cdn.x.com/t.png');
		expect(
			U.metaImage('<meta property="og:title" content="x">', base),
		).toBe(null);
		expect(U.metaImage(undefined, base)).toBe(null);
	});
});

describe('parseNumbers and numberFor', () => {
	it('reads "title fragment = number" lines', () => {
		const {entries, bad} = U.parseNumbers(
			[
				'# attendees',
				'Gemini models = 4,500',
				'cloudflare connect=1200',
				'  a = b = 7 ',
				'no number here',
				'zero = 0',
				'x = 12abc',
				'= 5',
				'',
			].join('\n'),
		);
		expect(entries).toEqual([
			{fragment: 'Gemini models', number: 4500},
			{fragment: 'cloudflare connect', number: 1200},
			{fragment: 'a = b', number: 7},
		]);
		expect(bad).toEqual(['no number here', 'zero = 0', 'x = 12abc', '= 5']);
		expect(U.parseNumbers(undefined)).toEqual({entries: [], bad: []});
	});

	it('matches titles case-insensitively, the longest fragment wins', () => {
		const {entries} = U.parseNumbers(
			'gemini = 10\nGemini models in Command Code = 20\nconnect = 30',
		);
		expect(
			U.numberFor(
				'Gemini models in Command Code: hundreds of trillions of tokens',
				entries,
			),
		).toBe(20);
		expect(U.numberFor('Using GEMINI at work', entries)).toBe(10);
		expect(U.numberFor('Cloudflare Connect 2026', entries)).toBe(30);
		expect(U.numberFor('Something else', entries)).toBe(null);
		expect(U.numberFor(undefined, entries)).toBe(null);
	});
});

describe('imageType', () => {
	it('accepts only jpeg, png, gif and webp', () => {
		expect(U.imageType('image/JPEG; charset=binary')).toBe('image/jpeg');
		expect(U.imageType('image/jpg')).toBe('image/jpeg');
		expect(U.imageType('image/webp')).toBe('image/webp');
		expect(U.imageType('image/svg+xml')).toBe(null);
		expect(U.imageType('text/html')).toBe(null);
		expect(U.imageType(null)).toBe(null);
	});
});
