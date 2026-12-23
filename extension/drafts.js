/*
 * GDE Advocu Bulk Add: the "Drafts" tab of the panel.
 * Scan drafts lists every card in Advocu's sidebar Drafts tab. "Submit N drafts" then, per draft:
 * Edit -> fill an empty required number (only if you gave one) -> Next -> attach a thumbnail -> Submit.
 * It only ever clicks Edit, Next, Submit and the modal's close button: never Save draft, Remove or Duplicate.
 * A draft with any other empty required field is closed untouched and reported.
 */
(() => {
	'use strict';
	if (globalThis.AdvocuDrafts) return;

	// Advocu's markup for drafts. Fix here if Advocu changes it.
	const SEL = {
		tab: '[role="tab"]',
		tabs: 'nz-tabs, .ant-tabs',
		activePane: '.ant-tabs-tabpane-active',
		card: 'advocu-ui-activity-card',
		badge: '[data-testid="Activity slug badge"]',
		title: '[data-testid="Activity title"]',
		edit: 'button[data-testid="Edit activity button"]',
		scrollTrigger: '[data-testid="Infinite scroll trigger"]',
		form: 'jsonforms[data-testid="Edit activity form"]',
		titleInput: 'input[id="#/properties/title"]',
		linkInput: 'input[id="#/properties/activityUrl"]',
		item: 'nz-form-item',
		required:
			'nz-form-label .ant-form-item-required, label.ant-form-item-required',
		number: 'nz-input-number input, input.ant-input-number-input',
		quill: '.ql-editor',
		select: 'nz-select, .ant-select',
		selected: '.ant-select-selection-item, nz-select-item',
		stepsAction: '.steps-action button',
		stepTitle:
			'.ant-steps-item-active .ant-steps-item-title, [data-testid="Stepper step content"] h2',
		upload: 'nz-upload',
		uploadItem: '.ant-upload-list-item',
	};
	const DRAFTS_TAB = /^Drafts \((\d+)\)/;
	const STEP2 = 'Additional information';
	const GAP_MS = 2000;
	const UPLOAD_MS = 30000;

	globalThis.AdvocuDrafts = {mount};

	function mount(kit) {
		const U = globalThis.AdvocuUrls;
		const {el, on, text, visible, enabled, waitFor, sleep} = kit;
		const ID = 'aab';

		let rows = [];
		let running = false;
		let stopAsked = false;

		// ------------------------------------------------------------ finding drafts

		const draftsTab = () =>
			[...document.querySelectorAll(SEL.tab)].find(t =>
				DRAFTS_TAB.test(text(t)),
			) || null;
		const labelCount = () => {
			const m = DRAFTS_TAB.exec(text(draftsTab()));
			return m ? Number(m[1]) : null;
		};
		function pane() {
			const tab = draftsTab();
			if (!tab) return null;
			// Advocu (ng-zorro) gives the tab button and its panel the same id,
			// so getElementById would return the tab itself. Ask for the panel.
			const id = tab.getAttribute('aria-controls');
			const byId =
				id &&
				document.querySelector(`[role="tabpanel"][id="${CSS.escape(id)}"]`);
			if (byId) return byId;
			return tab.closest(SEL.tabs)?.querySelector(SEL.activePane) || null;
		}
		const isActive = tab =>
			tab.getAttribute('aria-selected') === 'true' ||
			!!tab.closest('.ant-tabs-tab-active');
		const cards = () => [...(pane()?.querySelectorAll(SEL.card) ?? [])];
		const titleOf = card =>
			text(
				card.querySelector(`${SEL.title} strong`) ||
					card.querySelector(SEL.title),
			);
		const sameTitle = title => cards().filter(c => titleOf(c) === title);

		async function openDraftsTab() {
			const tab = draftsTab();
			if (!tab)
				throw new Error('the "Drafts (N)" tab is not on this page');
			if (!isActive(tab)) tab.click();
			const ok = await waitFor(() => isActive(tab) && pane(), 10000);
			if (!ok) throw new Error('the Drafts tab did not open');
		}

		/** Scroll the infinite list once; true if more cards showed up. */
		async function loadMore() {
			const before = cards().length;
			const trigger = pane()?.querySelector(SEL.scrollTrigger);
			if (!trigger) return false;
			trigger.scrollIntoView({block: 'end'});
			return !!(await waitFor(() => cards().length > before, 2500));
		}

		async function loadAll() {
			let misses = 0;
			for (let i = 0; i < 60 && misses < 2; i++) {
				const want = labelCount();
				if (want !== null && cards().length >= want) break;
				misses = (await loadMore()) ? 0 : misses + 1;
			}
		}

		/** The card for a row, loading more of the list if needed. */
		async function findCard(row) {
			const done = rows.filter(
				r =>
					r !== row &&
					r.title === row.title &&
					r.nth < row.nth &&
					r.status === 'submitted',
			).length;
			const nth = row.nth - done;
			for (let i = 0; i < 30; i++) {
				const list = sameTitle(row.title);
				if (list[nth]) return list[nth];
				if (!(await loadMore())) break;
			}
			return null;
		}

		// ------------------------------------------------------------ reading the form

		/** Required fields that are visible: { label, kind, empty, input }. */
		function requiredFields(form) {
			const out = [];
			for (const item of form.querySelectorAll(SEL.item)) {
				const label = item.querySelector(SEL.required);
				if (!label || !visible(item)) continue;
				const name =
					text(label).replace(/:$/, '') || 'a required field';
				const number = item.querySelector(SEL.number);
				const quill = item.querySelector(SEL.quill);
				const select = item.querySelector(SEL.select);
				const input = item.querySelector(
					'input:not([type=file]):not([type=hidden]), textarea',
				);
				if (number)
					out.push({
						label: name,
						kind: 'number',
						empty: !number.value.trim(),
						input: number,
					});
				else if (quill)
					out.push({
						label: name,
						kind: 'text',
						empty:
							quill.classList.contains('ql-blank') ||
							!text(quill),
					});
				else if (select)
					out.push({
						label: name,
						kind: 'select',
						empty: !select.querySelector(SEL.selected),
					});
				else if (input)
					out.push({
						label: name,
						kind: 'text',
						empty: !input.value.trim(),
					});
			}
			return out;
		}

		const stepIs = (form, name) =>
			[...form.querySelectorAll(SEL.stepTitle)].some(
				t => text(t) === name,
			);
		const actionButton = (form, label) =>
			[...form.querySelectorAll(SEL.stepsAction)].find(
				b => visible(b) && text(b) === label,
			) || null;
		const short = s => (s.length > 60 ? `${s.slice(0, 57)}…` : s);

		function fileFrom(reply) {
			const bin = atob(reply.data);
			const bytes = new Uint8Array(bin.length);
			for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
			const ext = {
				'image/jpeg': 'jpg',
				'image/png': 'png',
				'image/gif': 'gif',
				'image/webp': 'webp',
			}[reply.type];
			return new File([bytes], `thumbnail.${ext}`, {type: reply.type});
		}

		/** Attach a thumbnail. Resolves with a note for the row ('' when attached). */
		async function attachImage(form, link) {
			const upload = form.querySelector(SEL.upload);
			if (!upload) return 'no image field';
			if (upload.querySelector(SEL.uploadItem)) return ''; // has one already
			if (!link) return 'no image: no link';
			let reply;
			try {
				reply = await chrome.runtime.sendMessage({
					type: 'thumbnail',
					link,
				});
			} catch (err) {
				return `no image: ${err?.message || err}`;
			}
			if (!reply?.ok) return `no image: ${reply?.reason || 'not found'}`;
			const input = upload.querySelector('input[type=file]');
			if (!input) return 'no image: upload input not found';
			const dt = new DataTransfer();
			dt.items.add(fileFrom(reply));
			input.files = dt.files;
			input.dispatchEvent(new Event('change', {bubbles: true}));
			const state = await waitFor(() => {
				const item = upload.querySelector(SEL.uploadItem);
				if (!item) return null;
				if (item.className.includes('-error')) return 'error';
				if (item.className.includes('-uploading')) return null;
				return 'done';
			}, UPLOAD_MS);
			if (state === 'done') return '';
			return state === 'error'
				? 'image upload failed'
				: 'image upload timed out';
		}

		// ------------------------------------------------------------ one draft

		class Skip extends Error {
			constructor(status, reason) {
				super(reason);
				this.status = status;
			}
		}

		async function submitOne(row) {
			await openDraftsTab();
			const card = await findCard(row);
			if (!card)
				throw new Error(
					'card not found in Drafts (submitted already?)',
				);
			const edit = card.querySelector(SEL.edit);
			if (!edit) throw new Error('no Edit button on the card');
			const countBefore = labelCount();
			const sameBefore = sameTitle(row.title).length;
			kit.markToasts();
			edit.click();

			const form = await waitFor(() =>
				[...document.querySelectorAll(SEL.form)].find(visible),
			);
			if (!form) throw new Error('the edit form did not open');
			const modal =
				form.closest(kit.SEL.modalWrap) ||
				form.closest(kit.SEL.modal) ||
				document.body;
			let closed = false;
			const close = async () => {
				if (closed) return;
				closed = true;
				if (!(await kit.closeModal(modal, form))) {
					stopAsked = true; // never go on with a form left open
					throw new Error('could not close the form: stopped');
				}
			};

			try {
				// The form must be this draft's, and filled in by Advocu, before we read it.
				const titleInput = form.querySelector(SEL.titleInput);
				if (titleInput) {
					const ok = await waitFor(
						() => titleInput.value.trim() === row.title,
						10000,
					);
					if (!ok)
						throw new Error(
							`the form shows "${short(titleInput.value.trim())}", not this draft`,
						);
				} else await sleep(800);

				// Step 1: required fields. Only an empty number is ever filled, and only with your number.
				const fields = requiredFields(form);
				const missing = fields
					.filter(f => f.empty && f.kind !== 'number')
					.map(f => f.label);
				if (missing.length)
					throw new Skip(
						'missing',
						`missing ${missing.map(short).join(', ')}`,
					);
				const numbers = fields.filter(
					f => f.empty && f.kind === 'number',
				);
				if (numbers.length && !row.number)
					throw new Skip(
						'needs',
						`needs number: ${short(numbers[0].label)}`,
					);
				for (const f of numbers) {
					kit.setValue(f.input, String(row.number));
					const stuck = await waitFor(
						() =>
							f.input.value.replace(/[^\d]/g, '') ===
							String(row.number),
						3000,
					);
					if (!stuck)
						throw new Error(
							`the number did not stick in "${short(f.label)}"`,
						);
				}
				row.link =
					form.querySelector(SEL.linkInput)?.value.trim() || '';

				const next = actionButton(form, 'Next');
				if (!next || !enabled(next))
					throw new Error('no "Next" button');
				kit.markToasts();
				next.click();
				const step = await waitFor(() => {
					if (stepIs(form, STEP2)) return {ok: true};
					const toast = kit.newToast();
					if (toast) return {error: toast};
					const err = kit.fieldError(form);
					if (err) return {error: err};
					return null;
				});
				if (!step) throw new Error(`"${STEP2}" did not open`);
				if (step.error) throw new Error(step.error);

				// Step 2: thumbnail.
				const note = row.image ? await attachImage(form, row.link) : '';

				const submit = await waitFor(() => {
					const b = actionButton(form, 'Submit');
					return b &&
						b.classList.contains('ant-btn-primary') &&
						enabled(b)
						? b
						: null;
				});
				if (!submit) throw new Error('"Submit" stayed disabled');
				kit.markToasts();
				submit.click();
				const done = await waitFor(() => {
					const toast = kit.newToast();
					if (toast) return {error: toast};
					const err = visible(form) && kit.fieldError(form);
					if (err) return {error: err};
					if (!visible(form)) return {ok: true};
					return null;
				});
				if (!done)
					throw new Error('the form did not close after "Submit"');
				if (done.error) throw new Error(done.error);
				closed = true;

				const left = await waitFor(
					() =>
						(countBefore !== null && labelCount() < countBefore) ||
						sameTitle(row.title).length < sameBefore,
					20000,
				);
				if (!left)
					throw new Skip(
						'check',
						'submitted, but it is still in Drafts: check it on Advocu',
					);
				return note;
			} catch (err) {
				if (!closed) await close();
				throw err;
			}
		}

		// ------------------------------------------------------------ running

		const todo = () =>
			rows.filter(
				r => r.checked && !['submitted', 'check'].includes(r.status),
			);

		async function run() {
			if (running || kit.busy()) return;
			const queue = todo();
			if (!queue.length) return;
			running = true;
			stopAsked = false;
			ui.summary.textContent = '';
			render();
			for (let i = 0; i < queue.length; i++) {
				const row = queue[i];
				if (stopAsked || !kit.onActivities()) break;
				row.status = 'working';
				row.reason = '';
				paint(row);
				render();
				try {
					const note = await submitOne(row);
					row.status = 'submitted';
					row.reason = note;
				} catch (err) {
					row.status = err instanceof Skip ? err.status : 'failed';
					row.reason = String(err?.message || err);
				}
				paint(row);
				render();
				if (i < queue.length - 1 && !stopAsked) await sleep(GAP_MS);
			}
			running = false;
			const n = s => queue.filter(r => r.status === s).length;
			const notTried = n('ready');
			ui.summary.textContent =
				`Done. Submitted ${n('submitted')}, needs number ${n('needs')}, missing fields ${n('missing')}, failed ${n('failed')}` +
				(n('check') ? `, ${n('check')} to check` : '') +
				(notTried
					? `, ${notTried} not tried (${stopAsked ? 'stopped' : 'left /activities'}).`
					: '.');
			render();
		}

		async function scan() {
			if (running || kit.busy()) return;
			running = true;
			ui.summary.textContent = 'Scanning drafts…';
			render();
			try {
				await openDraftsTab();
				await loadAll();
				const seen = new Map();
				rows = cards().map(card => {
					const title = titleOf(card);
					const nth = seen.get(title) ?? 0;
					seen.set(title, nth + 1);
					const badge = [...card.querySelectorAll(SEL.badge)]
						.map(text)
						.filter(Boolean)
						.join(', ');
					return {
						title,
						badge,
						nth,
						checked: true,
						number: null,
						manual: false,
						image: true,
						status: 'ready',
						reason: '',
						link: '',
					};
				});
				applyNumbers();
				buildRows();
				const want = labelCount();
				ui.summary.textContent =
					want !== null && want !== rows.length
						? `Found ${rows.length} of ${want} drafts (the list stopped loading).`
						: `Found ${rows.length} drafts.`;
			} catch (err) {
				ui.summary.textContent = `Scan failed: ${err?.message || err}`;
			}
			running = false;
			render();
		}

		/** Fill number boxes from the pasted "title = number" list, where you did not type one. */
		function applyNumbers() {
			const {entries, bad} = U.parseNumbers(ui.numbers.value);
			for (const r of rows) {
				if (r.manual) continue;
				r.number = U.numberFor(r.title, entries);
				if (r.ui) r.ui.number.value = r.number ?? '';
			}
			const matched = rows.filter(r => !r.manual && r.number).length;
			ui.numbersHint.textContent =
				entries.length || bad.length
					? `${entries.length} line${entries.length === 1 ? '' : 's'}, ${matched} draft${matched === 1 ? '' : 's'} matched` +
						(bad.length
							? `, ${bad.length} not understood: ${short(bad[0])}`
							: '')
					: '';
		}

		// ------------------------------------------------------------ UI

		const LABEL = {
			ready: 'ready',
			working: 'working…',
			submitted: 'submitted',
			needs: 'needs number',
			missing: 'missing',
			failed: 'failed',
			check: 'check',
		};

		function paint(row) {
			const r = row.ui;
			if (!r) return;
			r.li.className = `${ID}-row ${ID}-draft ${ID}-${row.status}${row.checked ? '' : ` ${ID}-off`}`;
			r.badge.textContent = LABEL[row.status];
			r.reason.textContent = row.reason;
			r.reason.hidden = !row.reason;
			if (row.status === 'working')
				r.li.scrollIntoView({block: 'nearest'});
		}

		function buildRows() {
			ui.rows.replaceChildren(
				...rows.map(row => {
					const check = el('input', {
						type: 'checkbox',
						checked: row.checked,
						title: 'Submit this draft',
					});
					const number = el('input', {
						type: 'number',
						min: 1,
						step: 1,
						class: `${ID}-num`,
						placeholder: 'attendees / readers / impact',
						title: 'attendees / readers / impact, used only if the form needs it',
						value: row.number ?? '',
					});
					const image = el('input', {
						type: 'checkbox',
						checked: row.image,
					});
					const badge = el('span', {class: `${ID}-badge`});
					const reason = el('small', {class: `${ID}-reason`});
					const li = el('li', {}, [
						el('span', {class: `${ID}-pick`}, [check]),
						el('span', {class: `${ID}-main`}, [
							el('span', {
								class: `${ID}-url`,
								textContent: row.title,
								title: row.title,
							}),
							el('small', {
								class: `${ID}-type`,
								textContent: row.badge || '—',
							}),
							el('span', {class: `${ID}-opts`}, [
								number,
								el('label', {class: `${ID}-img`}, [
									image,
									' Add image',
								]),
							]),
							reason,
						]),
						badge,
					]);
					row.ui = {li, check, number, image, badge, reason};
					check.addEventListener('change', () => {
						row.checked = check.checked;
						paint(row);
						render();
					});
					number.addEventListener('input', () => {
						const v = number.value.trim();
						row.manual = v !== '';
						row.number =
							/^\d{1,12}$/.test(v) && Number(v) >= 1
								? Number(v)
								: null;
						if (!row.manual) applyNumbers();
					});
					image.addEventListener('change', () => {
						row.image = image.checked;
					});
					paint(row);
					return li;
				}),
			);
		}

		function render() {
			const n = todo().length;
			ui.scan.disabled = running;
			ui.submit.disabled = running || n === 0;
			ui.submit.textContent =
				running && rows.some(r => r.status === 'working')
					? 'Submitting…'
					: `Submit ${n} draft${n === 1 ? '' : 's'}`;
			ui.stop.hidden = !(
				running && rows.some(r => r.status === 'working')
			);
			ui.stop.disabled = stopAsked;
			ui.stop.textContent = stopAsked
				? 'Stopping after this one…'
				: 'Stop';
			ui.numbers.disabled = running;
			for (const r of rows) {
				if (!r.ui) continue;
				r.ui.check.disabled = running;
				r.ui.number.disabled = running;
				r.ui.image.disabled = running;
			}
			const by = s => rows.filter(r => r.status === s).length;
			ui.counts.textContent = rows.length
				? [
						`${rows.length} drafts`,
						`${rows.filter(r => r.checked).length} picked`,
						by('submitted') && `${by('submitted')} submitted`,
						by('needs') && `${by('needs')} need a number`,
						by('missing') && `${by('missing')} missing fields`,
						by('failed') && `${by('failed')} failed`,
						by('check') && `${by('check')} to check`,
					]
						.filter(Boolean)
						.join(' · ')
				: 'Scan to list your drafts. Nothing is submitted until you click Submit.';
			kit.changed();
		}

		const scanBtn = el('button', {
			type: 'button',
			class: 'ant-btn',
			textContent: 'Scan drafts',
		});
		const submit = el('button', {
			type: 'button',
			class: 'ant-btn ant-btn-primary',
		});
		const stop = el('button', {
			type: 'button',
			class: 'ant-btn ant-btn-dangerous',
			hidden: true,
		});
		const numbers = el('textarea', {
			class: `${ID}-list ${ID}-numbers`,
			rows: 3,
			spellcheck: false,
			placeholder:
				'Optional numbers, one per line:\ntitle fragment = 120\nGemini models = 4500',
		});
		const numbersHint = el('p', {class: `${ID}-counts`});
		const counts = el('p', {class: `${ID}-counts`});
		const summary = el('p', {
			class: `${ID}-summary`,
			'aria-live': 'polite',
		});
		const list = el('ol', {class: `${ID}-rows`});
		const root = el('div', {class: `${ID}-pane`}, [
			numbers,
			numbersHint,
			counts,
			el('div', {class: `${ID}-actions`}, [scanBtn, submit, stop]),
			summary,
			list,
		]);
		const ui = {
			scan: scanBtn,
			submit,
			stop,
			numbers,
			numbersHint,
			counts,
			summary,
			rows: list,
		};

		let t = 0;
		numbers.addEventListener('input', () => {
			clearTimeout(t);
			t = setTimeout(() => {
				applyNumbers();
				render();
			}, 250);
		});
		on(scanBtn, 'click', scan);
		on(submit, 'click', run);
		on(stop, 'click', () => {
			stopAsked = true;
			render();
		});
		render();

		return {root, running: () => running};
	}
})();
