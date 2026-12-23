/*
 * GDE Advocu Bulk Add: content script on app.advocu.com.
 * Adds "Bulk add" beside Advocu's own buttons on /activities. Paste GitHub repo and YouTube video URLs,
 * check the preview, click "Post N": it drives Advocu's own "Add GitHub/YouTube activity" forms one by one.
 * Nothing is posted until "Post N" is clicked. URLs posted before are skipped (history in chrome.storage.local).
 */
(() => {
	'use strict';
	if (globalThis.__advocuBulkAdd) return;
	globalThis.__advocuBulkAdd = true;

	const U = globalThis.AdvocuUrls;

	// Advocu's markup (Angular + ng-zorro). Fix here if Advocu changes it.
	const SEL = {
		header: '[data-testid="Submit activity buttons div"]',
		github: {
			open: '#addGithubActivityButton, button[data-testid="Add github activity button"]',
			input: 'input[data-testid="Repository url input"]',
			preview:
				'[data-testid="Repository summary"] [data-testid="Repository name"]',
		},
		youtube: {
			open: '#addYoutubeActivityButton, button[data-testid="Add youtube activity button"]',
			input: 'input[data-testid="Video url input"]',
			preview:
				'[data-testid="Video summary"] [data-testid="Video title"]',
		},
		submit: 'button[data-testid="Submit button"]',
		modalWrap: '.ant-modal-wrap',
		modal: '.ant-modal',
		modalClose: '.ant-modal-close',
		fieldError: '.ant-form-item-explain-error',
		toastError:
			'.ant-message-error, .ant-notification-notice-error, .ant-notification-notice-icon-error',
	};
	const STEP_MS = 20000; // per step
	const GAP_MS = 1750; // between items
	const FIELD_ERROR_GRACE_MS = 3000; // a field error must last this long after typing to count
	const HISTORY_KEY = 'posted';
	const ID = 'aab';

	let button = null;
	let panel = null;
	let ui = null;
	let items = [];
	let history = {};
	let running = false;
	let stopAsked = false;
	let observer = null;
	let syncTimer = 0;
	let drafts = null; // the Drafts tab (drafts.js)
	const anyRunning = () => running || !!drafts?.running();

	const sleep = ms => new Promise(r => setTimeout(r, ms));
	const onActivities = () =>
		location.hostname === 'app.advocu.com' &&
		/^\/activities(?:[/?#]|$)/.test(location.pathname);
	const visible = el =>
		!!el && el.isConnected && el.getClientRects().length > 0;
	const enabled = b =>
		!b.disabled &&
		!b.hasAttribute('disabled') &&
		!b.classList.contains('ant-btn-loading');
	const text = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
	const lastVisible = sel =>
		[...document.querySelectorAll(sel)].filter(visible).pop() || null;

	/** Resolves with fn()'s first truthy value, or null after ms. */
	function waitFor(fn, ms = STEP_MS) {
		return new Promise(resolve => {
			const end = performance.now() + ms;
			const tick = () => {
				let v = null;
				try {
					v = fn();
				} catch {}
				if (v) return resolve(v);
				if (performance.now() > end) return resolve(null);
				setTimeout(tick, 100);
			};
			tick();
		});
	}

	// ------------------------------------------------------------ history

	async function loadHistory() {
		try {
			history = U.cleanHistory(
				(await chrome.storage.local.get(HISTORY_KEY))[HISTORY_KEY],
			);
		} catch {
			history = {};
		}
	}
	async function remember(key) {
		history = U.remember(history, key, Date.now());
		try {
			await chrome.storage.local.set({[HISTORY_KEY]: history});
		} catch {}
	}

	// ------------------------------------------------------------ driving Advocu

	/** Set an input so Angular's form control sees it. */
	function setValue(input, value) {
		const setter = Object.getOwnPropertyDescriptor(
			HTMLInputElement.prototype,
			'value',
		).set;
		input.focus();
		setter.call(input, value);
		input.dispatchEvent(new Event('input', {bubbles: true}));
		input.dispatchEvent(new Event('change', {bubbles: true}));
		input.dispatchEvent(new KeyboardEvent('keyup', {bubbles: true}));
		input.dispatchEvent(new Event('blur', {bubbles: true}));
		input.dispatchEvent(new FocusEvent('focusout', {bubbles: true}));
	}

	/** Error toasts already on screen are not ours: only new ones count. */
	const seenToasts = new WeakSet();
	function markToasts() {
		for (const t of document.querySelectorAll(SEL.toastError))
			seenToasts.add(t);
	}
	function newToast() {
		for (const t of document.querySelectorAll(SEL.toastError)) {
			if (!seenToasts.has(t) && visible(t)) {
				seenToasts.add(t);
				const box =
					t.closest(
						'.ant-message-notice, .ant-notification-notice',
					) || t;
				for (const inner of box.querySelectorAll(SEL.toastError))
					seenToasts.add(inner);
				seenToasts.add(box);
				return text(box) || 'Advocu showed an error';
			}
		}
		return null;
	}
	const fieldError = modal =>
		[...modal.querySelectorAll(SEL.fieldError)].map(text).find(Boolean) ||
		null;

	async function closeModal(modal, input) {
		const gone = () =>
			!visible(input) &&
			!visible(modal.querySelector?.(SEL.modal) || modal);
		if (gone()) return true;
		const x = modal.querySelector(SEL.modalClose);
		if (x) x.click();
		else {
			const esc = {
				key: 'Escape',
				code: 'Escape',
				keyCode: 27,
				which: 27,
				bubbles: true,
			};
			(input.isConnected ? input : document.body).dispatchEvent(
				new KeyboardEvent('keydown', esc),
			);
			document.dispatchEvent(new KeyboardEvent('keydown', esc));
		}
		return !!(await waitFor(gone, 5000));
	}

	/** Posts one item. Resolves with the preview title; throws Error(reason) on failure. */
	async function postOne(item) {
		const kind = SEL[item.type];
		const open = document.querySelector(kind.open);
		if (!open)
			throw new Error('Advocu\'s "Add" button is not on this page');
		markToasts();
		open.click();

		const input = await waitFor(() => lastVisible(kind.input));
		if (!input) throw new Error('the form did not open');
		const modal =
			input.closest(SEL.modalWrap) ||
			input.closest(SEL.modal) ||
			document.body;
		const fail = async reason => {
			await closeModal(modal, input);
			throw new Error(reason);
		};

		setValue(input, item.url);
		const typedAt = performance.now();
		let nudged = false;
		const shown = await waitFor(() => {
			if (!input.isConnected) return {error: 'the form closed by itself'};
			const p = modal.querySelector(kind.preview);
			if (p && text(p)) return {title: text(p)};
			const toast = newToast();
			if (toast) return {error: toast};
			const since = performance.now() - typedAt;
			if (since > FIELD_ERROR_GRACE_MS) {
				const err = fieldError(modal);
				if (err) return {error: err};
			}
			// One retry of the events, in case the first ones landed before Angular was listening.
			if (!nudged && since > 5000) {
				nudged = true;
				setValue(input, item.url);
			}
			return null;
		});
		if (!shown)
			await fail('no preview (private, deleted or not a valid URL?)');
		if (shown.error) await fail(shown.error);

		const submit = await waitFor(() => {
			const b = [...modal.querySelectorAll(SEL.submit)].find(visible);
			return b && enabled(b) ? b : null;
		});
		if (!submit) await fail('"Post it!" stayed disabled');
		markToasts();
		submit.click();

		const done = await waitFor(() => {
			const toast = newToast();
			if (toast) return {error: toast};
			if (!visible(input)) return {ok: true};
			return null;
		});
		if (!done) await fail('the form did not close after "Post it!"');
		if (done.error) await fail(done.error);
		// Some forms show a "done" step instead of closing: close it so the next item starts clean.
		if (
			visible(
				modal.matches?.(SEL.modal)
					? modal
					: modal.querySelector?.(SEL.modal),
			)
		)
			await closeModal(modal, input);
		// A late error toast right after closing still counts as failed.
		await sleep(400);
		const late = newToast();
		if (late) throw new Error(late);
		return shown.title;
	}

	async function run() {
		if (anyRunning()) return;
		const queue = items.filter(it => it.status === 'ready');
		if (!queue.length) return;
		running = true;
		stopAsked = false;
		render();
		const count = {posted: 0, failed: 0};
		for (let i = 0; i < queue.length; i++) {
			const it = queue[i];
			if (stopAsked || !onActivities()) break;
			it.status = 'posting';
			it.reason = '';
			render();
			try {
				const title = await postOne(it);
				it.status = 'posted';
				it.reason = title;
				count.posted++;
				await remember(it.key);
			} catch (err) {
				it.status = 'failed';
				it.reason = String(err?.message || err);
				count.failed++;
			}
			render();
			if (i < queue.length - 1 && !stopAsked) await sleep(GAP_MS);
		}
		const left = queue.filter(it => it.status === 'ready').length;
		running = false;
		const skipped = items.filter(
			it => it.status === 'skipped' || it.status === 'duplicate',
		).length;
		const invalid = items.filter(it => it.status === 'invalid').length;
		ui.summary.textContent =
			`Done. Posted ${count.posted}, failed ${count.failed}, skipped ${skipped}, invalid ${invalid}` +
			(left
				? `, ${left} not tried (${stopAsked ? 'stopped' : 'left /activities'}).`
				: '.');
		render();
	}

	// ------------------------------------------------------------ the panel

	/** What drafts.js gets from here. */
	const kit = {
		SEL,
		el: (...a) => el(...a),
		on: (...a) => on(...a),
		text,
		visible,
		enabled,
		waitFor,
		sleep,
		setValue,
		markToasts,
		newToast,
		fieldError,
		closeModal,
		onActivities,
		busy: () => running,
		changed: () => {
			if (!ui) return;
			ui.close.disabled = anyRunning();
			for (const t of ui.tabs ?? []) t.btn.disabled = anyRunning();
		},
	};

	function el(tag, props = {}, kids = []) {
		const e = document.createElement(tag);
		for (const [k, v] of Object.entries(props)) {
			if (k === 'class') e.className = v;
			else if (k in e) e[k] = v;
			else e.setAttribute(k, v);
		}
		e.append(...kids);
		return e;
	}
	const on = (node, type, fn) =>
		node.addEventListener(type, e => {
			if (e.isTrusted) fn(e);
		});

	function preview() {
		if (running) return;
		items = U.plan(U.parseList(ui.list.value), history, ui.force.checked);
		ui.summary.textContent = '';
		render();
	}

	const LABEL = {
		ready: 'ready',
		duplicate: 'duplicate',
		invalid: 'invalid',
		skipped: 'skipped',
		posting: 'posting…',
		posted: 'posted',
		failed: 'failed',
	};

	function render() {
		if (!ui) return;
		const n = s => items.filter(it => it.status === s).length;
		const ready = n('ready');
		ui.post.textContent = running ? 'Posting…' : `Post ${ready}`;
		ui.post.disabled = running || ready === 0;
		ui.stop.hidden = !running;
		ui.stop.disabled = stopAsked;
		ui.stop.textContent = stopAsked ? 'Stopping after this one…' : 'Stop';
		ui.close.disabled = anyRunning();
		ui.list.disabled = running;
		ui.force.disabled = running;
		ui.retry.hidden = running || n('failed') === 0;
		for (const t of ui.tabs ?? []) t.btn.disabled = anyRunning();
		const typed = t =>
			items.filter(it => it.type === t && it.status !== 'duplicate')
				.length;
		ui.counts.textContent = items.length
			? [
					`${typed('github')} GitHub`,
					`${typed('youtube')} YouTube`,
					n('posted') && `${n('posted')} posted`,
					n('failed') && `${n('failed')} failed`,
					n('skipped') && `${n('skipped')} posted before`,
					n('duplicate') && `${n('duplicate')} duplicate`,
					n('invalid') && `${n('invalid')} invalid`,
				]
					.filter(Boolean)
					.join(' · ')
			: `${Object.keys(history).length} posted before by this extension.`;
		ui.rows.replaceChildren(
			...items.map(it =>
				el('li', {class: `${ID}-row ${ID}-${it.status}`}, [
					el('span', {
						class: `${ID}-badge`,
						textContent: LABEL[it.status],
					}),
					el('span', {
						class: `${ID}-type`,
						textContent:
							it.type === 'github'
								? 'GitHub'
								: it.type === 'youtube'
									? 'YouTube'
									: '—',
					}),
					el('span', {class: `${ID}-main`}, [
						el('span', {
							class: `${ID}-url`,
							textContent: it.url || it.line,
							title: it.line,
						}),
						it.reason
							? el('small', {
									class: `${ID}-reason`,
									textContent: it.reason,
								})
							: '',
					]),
				]),
			),
		);
		ui.rows
			.querySelector(`.${ID}-posting`)
			?.scrollIntoView({block: 'nearest'});
	}

	function buildPanel() {
		const list = el('textarea', {
			class: `${ID}-list`,
			rows: 8,
			spellcheck: false,
			placeholder:
				'One URL per line:\nhttps://github.com/owner/repo\nhttps://youtu.be/VIDEO_ID',
		});
		const force = el('input', {type: 'checkbox'});
		const post = el('button', {
			type: 'button',
			class: 'ant-btn ant-btn-primary',
		});
		const stop = el('button', {
			type: 'button',
			class: 'ant-btn ant-btn-dangerous',
			hidden: true,
		});
		const retry = el('button', {
			type: 'button',
			class: 'ant-btn',
			textContent: 'Load failed into list',
			hidden: true,
		});
		const close = el('button', {
			type: 'button',
			class: `${ID}-x`,
			textContent: '×',
			title: 'Close',
			'aria-label': 'Close',
		});
		const counts = el('p', {class: `${ID}-counts`});
		const summary = el('p', {
			class: `${ID}-summary`,
			'aria-live': 'polite',
		});
		const rows = el('ol', {class: `${ID}-rows`});
		const bulkPane = el('div', {class: `${ID}-pane`}, [
			list,
			el('label', {class: `${ID}-force`}, [
				force,
				' Post again even if posted before',
			]),
			counts,
			el('div', {class: `${ID}-actions`}, [post, stop, retry]),
			summary,
			rows,
		]);
		drafts = globalThis.AdvocuDrafts.mount(kit);
		drafts.root.hidden = true;
		const tabs = [
			['Bulk add', 'Bulk add GitHub and YouTube', bulkPane],
			['Drafts', 'Submit drafts', drafts.root],
		].map(([label, heading, pane]) => ({
			btn: el('button', {
				type: 'button',
				class: `${ID}-tab`,
				textContent: label,
			}),
			heading,
			pane,
		}));
		const heading = el('strong', {textContent: tabs[0].heading});
		const root = el(
			'section',
			{id: `${ID}-panel`, 'aria-label': 'Bulk add activities'},
			[
				el('header', {class: `${ID}-head`}, [heading, close]),
				el(
					'nav',
					{class: `${ID}-tabs`, role: 'tablist'},
					tabs.map(t => t.btn),
				),
				bulkPane,
				drafts.root,
			],
		);
		const show = pick => {
			for (const t of tabs) {
				t.pane.hidden = t !== pick;
				t.btn.setAttribute('aria-selected', String(t === pick));
			}
			heading.textContent = pick.heading;
		};
		for (const t of tabs)
			on(t.btn, 'click', () => {
				if (!anyRunning()) show(t);
			});
		show(tabs[0]);
		ui = {
			tabs,
			root,
			list,
			force,
			post,
			stop,
			retry,
			close,
			counts,
			summary,
			rows,
		};

		let t = 0;
		list.addEventListener('input', () => {
			clearTimeout(t);
			t = setTimeout(preview, 250);
		});
		force.addEventListener('change', preview);
		on(post, 'click', run);
		on(stop, 'click', () => {
			stopAsked = true;
			render();
		});
		on(retry, 'click', () => {
			list.value = items
				.filter(it => it.status === 'failed')
				.map(it => it.url)
				.join('\n');
			preview();
		});
		on(close, 'click', () => {
			if (!anyRunning()) root.hidden = true;
		});
		// Keep Advocu's own key handlers out of our text box.
		for (const type of ['keydown', 'keyup', 'keypress'])
			root.addEventListener(type, e => e.stopPropagation());
		return root;
	}

	async function togglePanel() {
		if (!panel) {
			panel = buildPanel();
			document.body.append(panel);
			await loadHistory();
			render();
			ui.list.focus();
			return;
		}
		if (anyRunning()) return;
		panel.hidden = !panel.hidden;
		if (!panel.hidden) {
			await loadHistory();
			preview();
			ui.list.focus();
		}
	}

	// ------------------------------------------------------------ the header button, SPA-aware

	function makeButton() {
		const b = el(
			'button',
			{
				type: 'button',
				class: `ant-btn ${ID}-open`,
				title: 'Paste many GitHub or YouTube URLs and post them all',
			},
			[el('span', {textContent: 'Bulk add'})],
		);
		on(b, 'click', e => {
			e.preventDefault();
			e.stopPropagation();
			togglePanel();
		});
		return b;
	}

	function sync() {
		syncTimer = 0;
		if (!onActivities()) {
			button?.remove();
			if (panel && !anyRunning()) panel.hidden = true;
			return;
		}
		const header = document.querySelector(SEL.header);
		if (!header) return;
		if (!button) button = makeButton();
		if (button.parentElement !== header) header.append(button);
	}
	const schedule = () => {
		if (!syncTimer) syncTimer = setTimeout(sync, 250);
	};

	function route() {
		if (onActivities()) {
			if (!observer) {
				observer = new MutationObserver(schedule);
				observer.observe(document.body, {
					childList: true,
					subtree: true,
				});
			}
		} else if (observer) {
			observer.disconnect();
			observer = null;
		}
		schedule();
	}

	// Angular routes with pushState: follow it with the Navigation API, plus a cheap URL check as a fallback.
	let lastHref = location.href;
	const check = () => {
		if (location.href === lastHref) return;
		lastHref = location.href;
		route();
	};
	globalThis.navigation?.addEventListener('currententrychange', check);
	addEventListener('popstate', check);
	setInterval(check, 1000);
	route();
})();
