/*
 * GDE Advocu Bulk Add: pure URL helpers (no DOM, no chrome.* APIs).
 * Classic script: the content script gets globalThis.AdvocuUrls; tests import it for its side effect.
 */
(function (root) {
	'use strict';

	const MAX_LINES = 2000;
	const MAX_HISTORY = 10000;

	// First path segments on github.com that are never an owner.
	const GITHUB_RESERVED = new Set([
		'about',
		'account',
		'apps',
		'blog',
		'codespaces',
		'collections',
		'contact',
		'copilot',
		'customer-stories',
		'dashboard',
		'enterprise',
		'events',
		'explore',
		'features',
		'gist',
		'github-copilot',
		'issues',
		'join',
		'login',
		'logout',
		'marketplace',
		'new',
		'notifications',
		'organizations',
		'orgs',
		'pricing',
		'pulls',
		'readme',
		'resources',
		'search',
		'security',
		'sessions',
		'settings',
		'signup',
		'site',
		'solutions',
		'sponsors',
		'stars',
		'team',
		'topics',
		'trending',
		'users',
		'watching',
	]);
	const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
	const REPO = /^[A-Za-z0-9._-]{1,100}$/;
	const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
	const YOUTUBE_HOSTS = new Set([
		'youtube.com',
		'www.youtube.com',
		'm.youtube.com',
	]);

	/** The first URL-looking token in a line ("- https://x (note)" -> "https://x"), or the trimmed line. */
	function extract(line) {
		const s = String(line).trim();
		const m =
			/(?:https?:\/\/|(?<![\w/:.@-])(?:www\.|m\.)?(?:github\.com|youtube\.com|youtu\.be)\/)[^\s<>"'`]+/i.exec(
				s,
			);
		let url = m ? m[0] : s;
		url = url.replace(/[)\].,;:!?>]+$/, '');
		if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `https://${url}`;
		return url;
	}

	function toUrl(text) {
		try {
			const u = new URL(text);
			return u.protocol === 'https:' || u.protocol === 'http:' ? u : null;
		} catch {
			return null;
		}
	}

	/** github.com/owner/repo[/anything][.git][?q][#h] -> https://github.com/owner/repo, or null. */
	function githubRepo(u) {
		const host = u.hostname.toLowerCase();
		if (host !== 'github.com' && host !== 'www.github.com') return null;
		const parts = u.pathname.split('/').filter(Boolean);
		if (parts.length < 2) return null;
		const owner = parts[0];
		const repo = parts[1].replace(/\.git$/i, '');
		if (GITHUB_RESERVED.has(owner.toLowerCase())) return null;
		if (
			!OWNER.test(owner) ||
			!REPO.test(repo) ||
			repo === '.' ||
			repo === '..'
		)
			return null;
		return `https://github.com/${owner}/${repo}`;
	}

	/** watch?v= / youtu.be/ / shorts/ / live/ -> https://www.youtube.com/watch?v=ID, or null. */
	function youtubeVideo(u) {
		const host = u.hostname.toLowerCase();
		let id = null;
		if (host === 'youtu.be') {
			id = u.pathname.split('/').filter(Boolean)[0] ?? null;
		} else if (YOUTUBE_HOSTS.has(host)) {
			const parts = u.pathname.split('/').filter(Boolean);
			if (parts[0] === 'watch') id = u.searchParams.get('v');
			else if ((parts[0] === 'shorts' || parts[0] === 'live') && parts[1])
				id = parts[1];
		}
		return id && VIDEO_ID.test(id)
			? `https://www.youtube.com/watch?v=${id}`
			: null;
	}

	/** One line -> { type: 'github' | 'youtube', url, key } or { type: null, reason }. */
	function classify(line) {
		const u = toUrl(extract(line));
		if (!u) return {type: null, reason: 'not a URL'};
		const repo = githubRepo(u);
		// GitHub names are case-insensitive; YouTube ids are not.
		if (repo) return {type: 'github', url: repo, key: repo.toLowerCase()};
		const video = youtubeVideo(u);
		if (video) return {type: 'youtube', url: video, key: video};
		const host = u.hostname.toLowerCase();
		if (host.endsWith('github.com'))
			return {type: null, reason: 'not a GitHub repo'};
		if (host.endsWith('youtube.com') || host === 'youtu.be')
			return {type: null, reason: 'not a YouTube video'};
		return {type: null, reason: 'not GitHub or YouTube'};
	}

	/**
	 * Pasted text -> one entry per non-empty line (lines starting with # are comments):
	 * { line, type, url, key, status: 'ready' | 'duplicate' | 'invalid', reason }.
	 */
	function parseList(text) {
		const seen = new Set();
		const out = [];
		const lines = String(text ?? '')
			.split(/\r?\n/)
			.slice(0, MAX_LINES);
		for (const raw of lines) {
			const line = raw.trim();
			if (!line || line.startsWith('#')) continue;
			const c = classify(line);
			if (!c.type)
				out.push({
					line,
					type: null,
					url: null,
					key: null,
					status: 'invalid',
					reason: c.reason,
				});
			else if (seen.has(c.key))
				out.push({
					line,
					...c,
					status: 'duplicate',
					reason: 'already in this list',
				});
			else {
				seen.add(c.key);
				out.push({line, ...c, status: 'ready', reason: ''});
			}
		}
		return out;
	}

	/** Mark ready entries posted before as 'skipped', unless force. Returns new entries. */
	function plan(items, history, force = false) {
		const h = cleanHistory(history);
		return items.map(it =>
			it.status === 'ready' && !force && Object.hasOwn(h, it.key)
				? {
						...it,
						status: 'skipped',
						reason: `posted ${String(h[it.key]).slice(0, 10)}`,
					}
				: it,
		);
	}

	/** Stored history { key: ISO date } -> a clean copy (bad entries dropped, newest MAX_HISTORY kept). */
	function cleanHistory(raw) {
		if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
		const entries = Object.entries(raw).filter(
			([k, v]) =>
				typeof k === 'string' &&
				k.length <= 300 &&
				classify(k).key === k &&
				typeof v === 'string' &&
				!Number.isNaN(Date.parse(v)),
		);
		entries.sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]));
		return Object.fromEntries(entries.slice(0, MAX_HISTORY));
	}

	/** History with key added as posted at `at` (ms). */
	function remember(history, key, at) {
		return cleanHistory({
			...cleanHistory(history),
			[key]: new Date(at).toISOString(),
		});
	}

	// ------------------------------------------------------------ drafts

	const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
	const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

	/** An image content type we accept ("image/jpeg; charset=x" -> "image/jpeg"), or null. */
	function imageType(contentType) {
		let t = String(contentType ?? '')
			.split(';')[0]
			.trim()
			.toLowerCase();
		if (t === 'image/jpg') t = 'image/jpeg';
		return IMAGE_TYPES.includes(t) ? t : null;
	}

	/** False for localhost, bare names and IP literals: the worker only fetches public sites. */
	function isPublicHost(hostname) {
		const h = String(hostname ?? '').toLowerCase();
		if (
			!h.includes('.') ||
			h.endsWith('.local') ||
			h.endsWith('.localhost')
		)
			return false;
		if (h.startsWith('[') || /^[\d.]+$/.test(h)) return false;
		return true;
	}

	/**
	 * Where to get a draft's thumbnail from its link:
	 *   { kind: 'youtube', urls: [maxres, hq] }      first that is a real image wins
	 *   { kind: 'github', urls: [opengraph] }
	 *   { kind: 'page', page }                        read og:image / twitter:image from the page
	 *   null                                          no usable link
	 */
	function thumbnailPlan(link) {
		const u = toUrl(extract(link ?? ''));
		if (!u || !isPublicHost(u.hostname)) return null;
		const video = youtubeVideo(u);
		if (video) {
			const id = new URL(video).searchParams.get('v');
			return {
				kind: 'youtube',
				urls: [
					`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
					`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
				],
			};
		}
		const repo = githubRepo(u);
		if (repo) {
			const [owner, name] = repo.split('/').slice(3);
			const parts = u.pathname.split('/').filter(Boolean);
			const sub =
				['pull', 'issues', 'discussions', 'releases'].includes(
					parts[2],
				) &&
				parts[3] &&
				/^[\w.-]{1,100}$/.test(parts[3])
					? `/${parts[2]}/${parts[3]}`
					: '';
			return {
				kind: 'github',
				urls: [
					`https://opengraph.githubassets.com/1/${owner}/${name}${sub}`,
				],
			};
		}
		if (u.protocol !== 'https:') return null;
		u.hash = '';
		return {kind: 'page', page: u.href};
	}

	const decode = s =>
		s
			.replace(/&amp;/gi, '&')
			.replace(/&quot;/gi, '"')
			.replace(/&#0*39;|&apos;/gi, "'")
			.replace(/&#x2F;/gi, '/')
			.replace(/&lt;/gi, '<')
			.replace(/&gt;/gi, '>');

	/** og:image, then twitter:image, from a page's HTML, resolved against base. Only http(s) URLs. */
	function metaImage(html, base) {
		const found = {};
		const head = String(html ?? '').slice(0, 1_000_000);
		for (const [tag] of head.matchAll(/<meta\b[^>]{0,2000}>/gi)) {
			const attrs = {};
			for (const m of tag.matchAll(
				/([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi,
			))
				attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
			const key = (attrs.property || attrs.name || '').toLowerCase();
			if (attrs.content && !found[key])
				found[key] = decode(attrs.content.trim());
		}
		for (const key of [
			'og:image',
			'og:image:secure_url',
			'og:image:url',
			'twitter:image',
			'twitter:image:src',
		]) {
			if (!found[key]) continue;
			try {
				const u = new URL(found[key], base);
				if (u.protocol === 'https:' || u.protocol === 'http:')
					return u.href;
			} catch {}
		}
		return null;
	}

	/**
	 * Pasted "title fragment = number" lines -> { entries: [{ fragment, number }], bad: [line] }.
	 * The last "=" splits, so titles may hold "=". Numbers may use , _ or spaces: "1,200".
	 */
	function parseNumbers(text) {
		const entries = [];
		const bad = [];
		for (const raw of String(text ?? '')
			.split(/\r?\n/)
			.slice(0, MAX_LINES)) {
			const line = raw.trim();
			if (!line || line.startsWith('#')) continue;
			const at = line.lastIndexOf('=');
			const fragment = at > 0 ? line.slice(0, at).trim() : '';
			const digits =
				at > 0 ? line.slice(at + 1).replace(/[\s,_]/g, '') : '';
			const number = /^\d{1,12}$/.test(digits) ? Number(digits) : NaN;
			if (!fragment || !(number >= 1)) bad.push(line);
			else entries.push({fragment, number});
		}
		return {entries, bad};
	}

	/** The number for a draft title: case-insensitive substring match, the longest fragment wins. */
	function numberFor(title, entries) {
		const t = String(title ?? '').toLowerCase();
		let best = null;
		for (const e of entries ?? []) {
			if (
				t.includes(e.fragment.toLowerCase()) &&
				(!best || e.fragment.length > best.fragment.length)
			)
				best = e;
		}
		return best ? best.number : null;
	}

	const api = Object.freeze({
		MAX_LINES,
		MAX_HISTORY,
		MAX_IMAGE_BYTES,
		IMAGE_TYPES,
		extract,
		classify,
		parseList,
		plan,
		cleanHistory,
		remember,
		imageType,
		isPublicHost,
		thumbnailPlan,
		metaImage,
		parseNumbers,
		numberFor,
	});
	root.AdvocuUrls = api;
})(globalThis);
