/*
 * GDE Advocu Bulk Add: service worker. One job: fetch a draft's thumbnail.
 * The content script cannot (CORS), so it sends { type: 'thumbnail', link } and gets back
 * { ok: true, data: base64, type, source } or { ok: false, reason }.
 */
import './urls.js'; // classic script: defines globalThis.AdvocuUrls

const U = globalThis.AdvocuUrls;
const TIMEOUT_MS = 15000;
const MAX_HTML_BYTES = 1_000_000;

async function get(url) {
	const u = new URL(url);
	if (u.protocol !== 'https:' || !U.isPublicHost(u.hostname))
		throw new Error('not a public https address');
	return fetch(u.href, {
		credentials: 'omit',
		redirect: 'follow',
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
}

/** A real image (allowed type, under the size cap), or a reason string. */
async function image(url, {placeholder = false} = {}) {
	const res = await get(url);
	if (!res.ok) return `HTTP ${res.status}`;
	const type = U.imageType(res.headers.get('content-type'));
	if (!type) return 'not a JPEG, PNG, GIF or WEBP image';
	if (Number(res.headers.get('content-length')) > U.MAX_IMAGE_BYTES)
		return 'image over 5 MB';
	const blob = await res.blob();
	if (blob.size > U.MAX_IMAGE_BYTES) return 'image over 5 MB';
	if (!blob.size) return 'empty image';
	if (placeholder) {
		// YouTube serves a 120x90 grey placeholder when there is no maxres thumbnail.
		try {
			const bmp = await createImageBitmap(blob);
			const small = bmp.width <= 120 && bmp.height <= 90;
			bmp.close();
			if (small) return 'placeholder';
		} catch {}
	}
	return {blob, type};
}

async function pageImage(page) {
	const res = await get(page);
	if (!res.ok) return {reason: `page HTTP ${res.status}`};
	if (!/html/i.test(res.headers.get('content-type') || ''))
		return {reason: 'link is not a web page'};
	const html = (await res.text()).slice(0, MAX_HTML_BYTES);
	const url = U.metaImage(html, res.url || page);
	return url ? {url} : {reason: 'page has no og:image'};
}

function base64(buf) {
	const bytes = new Uint8Array(buf);
	let s = '';
	for (let i = 0; i < bytes.length; i += 0x8000)
		s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(s);
}

async function thumbnail(link) {
	const plan = U.thumbnailPlan(link);
	if (!plan) return {ok: false, reason: 'no usable link'};
	let urls = plan.urls;
	if (plan.kind === 'page') {
		const found = await pageImage(plan.page);
		if (!found.url) return {ok: false, reason: found.reason};
		urls = [found.url];
	}
	let last = 'no image';
	for (const url of urls) {
		const got = await image(url, {placeholder: plan.kind === 'youtube'});
		if (typeof got === 'string') {
			last = got;
			continue;
		}
		return {
			ok: true,
			data: base64(await got.blob.arrayBuffer()),
			type: got.type,
			source: url,
		};
	}
	return {ok: false, reason: last};
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
	if (sender.id !== chrome.runtime.id || msg?.type !== 'thumbnail') return;
	let origin = '';
	try {
		origin = new URL(sender.tab?.url || sender.url || '').origin;
	} catch {}
	if (origin !== 'https://app.advocu.com') return;
	if (typeof msg.link !== 'string' || msg.link.length > 2000) {
		reply({ok: false, reason: 'bad link'});
		return;
	}
	thumbnail(msg.link).then(reply, err =>
		reply({ok: false, reason: String(err?.message || err)}),
	);
	return true;
});
