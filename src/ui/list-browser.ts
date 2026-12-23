/**
 * `gdec list` in a terminal: a full-screen browser for your submitted activities. `gdec update`
 * uses it to pick an activity.
 *
 *   ↑/↓ or j/k move · / filter · tab (or ←/→) switch type · enter details · o open the URL · q quit
 */
import open from 'open';
import {
	type AppOptions,
	asciiGlyphs,
	Dialog,
	drawSparkline,
	type Frame,
	Input,
	type Key,
	matchesShortcut,
	mergeStyles,
	paint,
	runApp,
	type StyleInput,
	text,
	type Theme,
	truncate,
	widthOf
} from 'tui';
import type { Activity } from '../lib/api.js';
import type { Data } from '../lib/data.js';
import { activityTitle, metricSummary } from '../lib/output.js';
import { isDraftType, TYPE_LABELS, type ActivityType } from '../lib/schema.js';
import {
	byNewest,
	compact,
	countsByType,
	countsByYear,
	dayOf,
	monthlyCounts,
	reachOf
} from '../lib/stats.js';
import { clampLines } from './fit.js';
import { isNarrow, supportsUnicode } from './motion.js';
import { badge, G, glyph, GOOGLE, type Hex, mix, surface, theme, typeMeta } from './palette.js';
import { terminalInput } from './stdin.js';

export interface BrowserOptions {
	now?: Date;
	unicode?: boolean;
	/** Opens a URL in the browser. `open` by default. */
	openUrl?: (url: string) => unknown;
	/** Called when the user quits (q, Escape, Ctrl+C). */
	onQuit?: () => void;
	/** Pick mode (`gdec update`): Enter picks an activity instead of showing its details. */
	onPick?: (activity: Activity) => void;
}

export interface BrowserState {
	tab: number;
	query: string;
	filtering: boolean;
	index: number;
	offset: number;
	detail: Activity | null;
	toast: string;
}

export const ALL = 'ALL';

/** The link an activity points to, if any. */
export const urlOf = (activity: Activity): string => {
	const data = activity.data as Data & {
		repositoryData?: { owner?: string; repository?: string };
	};
	if (typeof data.activityUrl === 'string' && data.activityUrl) return data.activityUrl;
	const repo = data.repositoryData;
	if (repo?.owner && repo?.repository) return `https://github.com/${repo.owner}/${repo.repository}`;
	return typeof data.url === 'string' ? data.url : '';
};

const isPrivate = (activity: Activity) => activity.data?.private === true;

/** Whether an activity matches a filter query: title, description, type, date, URL, tags, place or id. */
export const matchesQuery = (activity: Activity, query: string): boolean => {
	const needle = query.trim().toLowerCase();
	if (!needle) return true;
	const data = activity.data ?? {};
	return [
		activityTitle(activity),
		data.description,
		activity.type,
		typeMeta(activity.type).label,
		dayOf(activity),
		urlOf(activity),
		Array.isArray(data.tags) ? data.tags.join(' ') : '',
		data.city,
		data.country,
		activity.activityId
	].some((value) =>
		String(value ?? '')
			.toLowerCase()
			.includes(needle)
	);
};

const browserTheme: Theme = { ...theme, surface: { bg: G.overlay, fg: G.bright } };

const on = (base: StyleInput, over: StyleInput) => mergeStyles(base, over);

/** The browser as a tui app, so tests can drive it with `createTestApp`. */
export const browserApp = (activities: Activity[], options: BrowserOptions = {}) => {
	const unicode = options.unicode ?? supportsUnicode();
	const g = glyph(unicode);
	const now = options.now ?? new Date();
	const openUrl = options.openUrl ?? ((url: string) => open(url).catch(() => undefined));
	const picking = Boolean(options.onPick);
	const items = byNewest(activities);
	const types = [ALL, ...countsByType(items).map((t) => t.type)];
	const months = monthlyCounts(items, now, 24);
	const years = countsByYear(items);
	const privateCount = items.filter(isPrivate).length;
	let openedAt = -1;
	let toastUntil = 0;
	let pageSize = 10;

	const state: BrowserState = {
		tab: 0,
		query: '',
		filtering: false,
		index: 0,
		offset: 0,
		detail: null,
		toast: ''
	};

	const shown = () =>
		items.filter(
			(a) =>
				(types[state.tab] === ALL || a.type === types[state.tab]) && matchesQuery(a, state.query)
		);

	const countOf = (type: string) =>
		type === ALL ? items.length : items.filter((a) => a.type === type).length;

	const move = (to: number) => {
		const count = shown().length;
		state.index = count === 0 ? 0 : Math.max(0, Math.min(count - 1, to));
	};

	const switchTab = (by: number) => {
		state.tab = (state.tab + by + types.length) % types.length;
		state.index = 0;
		state.offset = 0;
	};

	const toast = (message: string, frame: Frame) => {
		state.toast = message;
		toastUntil = frame.time + 2000;
	};

	const openCurrent = (activity: Activity | undefined, frame: Frame) => {
		const url = activity ? urlOf(activity) : '';
		if (!url) {
			toast('No URL on this one', frame);
			return;
		}
		toast(`Opening ${url}`, frame);
		void openUrl(url);
	};

	const pick = (activity: Activity | undefined, frame: Frame) => {
		if (!activity) return;
		if (!isDraftType(activity.type)) {
			toast(
				`${activity.type} is read only: Advocu syncs it from ${activity.type === 'youtube-video' ? 'YouTube' : 'GitHub'}`,
				frame
			);
			return;
		}
		options.onPick?.(activity);
	};

	const tabLabel = (type: string, narrow: boolean) => {
		if (type === ALL) return `All ${items.length}`;
		const meta = typeMeta(type);
		const mark = unicode ? meta.icon : meta.ascii;
		return narrow ? `${mark} ${countOf(type)}` : `${mark} ${meta.label} ${countOf(type)}`;
	};

	const drawHeader = (frame: Frame) => {
		const { columns } = frame.rect;
		paint(frame, { x: 0, y: 0, columns, rows: 1 }, surface.raised);
		let x = 1;
		if (unicode)
			GOOGLE.forEach((color, i) => text(frame, 1 + i, 0, '●', on(surface.raised, { fg: color })));
		else text(frame, 1, 0, '*', on(surface.raised, { fg: G.blue, bold: true }));
		x = unicode ? 6 : 3;
		x = text(frame, x, 0, 'GDE', on(surface.raised, { fg: G.bright, bold: true }));
		text(
			frame,
			x,
			0,
			` ${g.dot} ${picking ? 'pick an activity to update' : 'activities'}`,
			on(surface.raised, { fg: G.muted })
		);
		const right = `${items.length} total ${g.dot} ${privateCount} private`;
		if (columns > widthOf(right) + 44)
			text(frame, columns - widthOf(right) - 1, 0, right, on(surface.raised, { fg: G.muted }));
	};

	const drawSummary = (frame: Frame, y: number) => {
		const { columns } = frame.rect;
		const bg = surface.background;
		let x = 2;
		if (unicode) {
			x = text(frame, 2, y, 'Last 24 months ', on(bg, { fg: G.muted }));
			drawSparkline(frame, { x, y, columns: 24, rows: 1 }, months, {
				min: 0,
				style: on(bg, { fg: G.green })
			});
			x += 26;
		}
		for (const { year, count } of years.slice(0, 4)) {
			if (x + 12 > columns) break;
			x = text(frame, x, y, `${year} `, on(bg, { fg: G.muted }));
			x = text(frame, x, y, `${count}`, on(bg, { fg: G.bright, bold: true })) + 3;
		}

		// Type counts with a mini bar each.
		const counts = countsByType(items);
		const peak = Math.max(1, ...counts.map((c) => c.count));
		x = 2;
		for (const { type, count } of counts) {
			const meta = typeMeta(type);
			const bar = (unicode ? '▮' : '#').repeat(Math.max(1, Math.round((count / peak) * 5)));
			const chip = `${unicode ? meta.icon : meta.ascii} ${count} `;
			if (x + widthOf(chip) + bar.length + 2 > columns) break;
			x = text(frame, x, y + 1, chip, on(bg, { fg: G.bright }));
			x = text(frame, x, y + 1, bar, on(bg, { fg: meta.color })) + 2;
		}
	};

	const drawTabs = (frame: Frame, y: number, narrow: boolean) => {
		const { columns } = frame.rect;
		const labels = types.map((type) => ` ${tabLabel(type, narrow)} `);
		// Scroll the row so the open tab is in view.
		let start = 0;
		const widthFrom = (from: number, to: number) =>
			labels.slice(from, to + 1).reduce((sum, label) => sum + widthOf(label) + 1, 0);
		while (start < state.tab && widthFrom(start, state.tab) > columns - 4) start += 1;
		let x = 1;
		if (start > 0)
			x = text(frame, x, y, unicode ? '‹' : '<', on(surface.background, { fg: G.muted }));
		for (let i = start; i < labels.length; i++) {
			if (x + widthOf(labels[i]) > columns - 2) {
				text(frame, columns - 2, y, unicode ? '›' : '>', on(surface.background, { fg: G.muted }));
				break;
			}
			const active = i === state.tab;
			const style = active
				? ({ bg: G.accent, fg: '#ffffff', bold: true } as StyleInput)
				: on(surface.background, {
						fg: types[i] === ALL ? G.fg : typeMeta(types[i]).color
					});
			x = text(frame, x, y, labels[i], style) + 1;
		}
	};

	const drawFilter = (frame: Frame, y: number, count: number) => {
		const { columns } = frame.rect;
		const bg = surface.background;
		const right = `${count} shown`;
		text(frame, columns - widthOf(right) - 2, y, right, on(bg, { fg: G.muted }));
		const x = text(frame, 2, y, '/ ', on(bg, { fg: G.blue, bold: true }));
		if (state.filtering) {
			Input.Root(
				frame,
				{
					id: 'filter',
					label: 'Filter',
					value: state.query,
					placeholder: 'title, type, date, tag, city, id',
					onValueChange: (value) => {
						state.query = value;
						state.index = 0;
						state.offset = 0;
					},
					onSubmit: () => {
						state.filtering = false;
						frame.redraw();
					}
				},
				(root) =>
					Input.Field(root, {
						x,
						y,
						columns: Math.max(4, columns - x - widthOf(right) - 4),
						rows: 1
					})
			);
		} else if (state.query) {
			const end = text(frame, x, y, state.query, on(bg, { fg: G.yellow, bold: true }));
			text(frame, end + 2, y, 'esc clears', on(bg, { fg: G.muted }));
		} else {
			text(frame, x, y, 'to filter', on(bg, { fg: G.muted }));
		}
	};

	const drawRow = (
		frame: Frame,
		y: number,
		activity: Activity,
		selected: boolean,
		fade: number,
		narrow: boolean
	) => {
		const { columns } = frame.rect;
		const base = selected ? { bg: G.overlay, fg: G.bright } : surface.background;
		const fg = (color: Hex) => on(base, { fg: fade < 1 ? mix(G.canvas, color, fade) : color });
		if (selected) paint(frame, { x: 0, y, columns, rows: 1 }, base);
		const meta = typeMeta(activity.type);
		const readOnly = !isDraftType(activity.type);

		// Columns give way as the terminal narrows: the metric, then the type name, then the year.
		const showType = columns >= 100;
		const showMetric = columns >= 80;
		let x = text(frame, 0, y, selected ? ` ${g.pointer} ` : '   ', on(fg(G.blue), { bold: true }));
		x = text(frame, x, y, narrow ? dayOf(activity).slice(2) : dayOf(activity), fg(G.green)) + 1;
		x = text(frame, x, y, badge(activity.type, unicode), fg(meta.color)) + 1;
		if (showType) {
			text(
				frame,
				x,
				y,
				truncate(activity.type, 25),
				fg(picking && readOnly ? G.muted : meta.color)
			);
			x += 26;
		}

		const tail: { value: string; color: Hex }[] = [];
		const metric = metricSummary(activity.data ?? {});
		if (metric && showMetric) tail.push({ value: metric, color: G.muted });
		if (isPrivate(activity)) tail.push({ value: unicode ? '🔒' : '[private]', color: G.purple });
		if (activity.archiveDate) tail.push({ value: 'archived', color: G.yellow });
		const tailWidth = Math.min(widthOf(tail.map((t) => t.value).join(' ')), 30);
		const room = Math.max(4, columns - x - (tailWidth ? tailWidth + 2 : 1));
		text(
			frame,
			x,
			y,
			truncate(activityTitle(activity), room),
			on(fg(selected ? G.bright : G.fg), { bold: selected })
		);
		let tx = columns - tailWidth - 1;
		for (const part of tail) {
			if (tx >= columns - 1) break;
			tx = text(frame, tx, y, truncate(part.value, columns - tx - 1), fg(part.color)) + 1;
		}
	};

	const drawDetail = (frame: Frame) => {
		const { columns, rows } = frame.rect;
		const width = Math.max(8, Math.min(columns - 4, 80));
		const height = Math.max(5, Math.min(rows - 2, 22));
		const rect = {
			x: Math.floor((columns - width) / 2),
			y: Math.floor((rows - height) / 2),
			columns: width,
			rows: height
		};
		const a = state.detail;
		const meta = typeMeta(String(a?.type ?? ''));
		Dialog.Root(
			frame,
			{
				id: 'detail',
				label: 'Activity details',
				open: a !== null,
				title: a ? `${unicode ? meta.icon : meta.ascii} ${a.type}` : '',
				onOpenChange: (next) => {
					if (!next) state.detail = null;
				},
				keys: (key: Key) => {
					if (key.name === 'char' && key.text === 'o') {
						openCurrent(state.detail ?? undefined, frame);
						return true;
					}
					if (key.name === 'enter' || (key.name === 'char' && key.text === 'q')) {
						state.detail = null;
						return true;
					}
					return false;
				}
			},
			(root) =>
				Dialog.Content(root, rect, () => {
					if (!a) return;
					const data = a.data ?? {};
					const inner = {
						x: rect.x + 2,
						y: rect.y + 1,
						columns: rect.columns - 4,
						rows: rect.rows - 2
					};
					const style = (over: StyleInput) => on(surface.overlay, over);
					let y = inner.y;
					const ellipsis = unicode ? '…' : '.';
					for (const line of clampLines(activityTitle(a), inner.columns, 2, ellipsis)) {
						text(frame, inner.x, y++, line, style({ fg: G.bright, bold: true }));
					}
					y++;
					// Labels beside values while there is room, short ones on narrow terminals.
					const labelWidth = inner.columns >= 36 ? 11 : 7;
					const valueWidth = Math.max(1, inner.columns - labelWidth);
					const field = (
						label: string,
						short: string,
						value: string,
						color: Hex = G.fg,
						max = 1
					) => {
						if (!value) return;
						clampLines(value, valueWidth, max, ellipsis).forEach((line, i) => {
							if (y >= inner.y + inner.rows - 1) return;
							if (i === 0)
								text(
									frame,
									inner.x,
									y,
									truncate(labelWidth === 11 ? label : short, labelWidth - 1, ''),
									style({ fg: G.muted })
								);
							text(frame, inner.x + labelWidth, y++, line, style({ fg: color }));
						});
					};
					const metrics = Object.entries((data.metrics ?? {}) as Record<string, number>)
						.map(([name, value]) => `${Number(value).toLocaleString('en-US')} ${name}`)
						.join(` ${g.dot} `);
					const place = [data.city, data.cityState, data.country].filter(Boolean).join(', ');
					const event = [
						data.eventFormat,
						place,
						data.inPersonAttendees !== undefined ? `${data.inPersonAttendees} in person` : ''
					]
						.filter(Boolean)
						.join(` ${g.dot} `);
					const choices = [
						'contentType',
						'format',
						'interactionType',
						'significanceType',
						'productDescription'
					]
						.map((key) => data[key])
						.filter(Boolean)
						.join(` ${g.dot} `);
					field('Type', 'Type', TYPE_LABELS[a.type as ActivityType] ?? a.type, meta.color);
					field('Date', 'Date', dayOf(a), G.green);
					field('Kind', 'Kind', choices);
					field('Event', 'Event', event, G.fg, 2);
					field('Metrics', 'Nums', metrics, G.bright);
					field('URL', 'URL', urlOf(a), G.blueLight, 2);
					field(
						'Tags',
						'Tags',
						Array.isArray(data.tags) ? data.tags.map((t) => String(t).trim()).join(', ') : '',
						G.yellow,
						2
					);
					field(
						'Visibility',
						'Shown',
						isPrivate(a) ? 'private (hidden on your profile)' : 'public',
						isPrivate(a) ? G.purple : G.fg
					);
					field(
						'Submitted',
						'Sent',
						`${a.submissionDate.slice(0, 10)}${a.archiveDate ? ` ${g.dot} archived ${a.archiveDate.slice(0, 10)}` : ''}`,
						G.muted
					);
					field('ID', 'ID', a.activityId, G.muted);
					y++;
					const room = inner.y + inner.rows - y - 1;
					const description = String(data.description ?? '').replace(/\s+/g, ' ');
					for (const line of clampLines(description, inner.columns, Math.max(0, room), ellipsis)) {
						text(frame, inner.x, y++, line, style({ fg: G.fg }));
					}
					text(
						frame,
						inner.x,
						inner.y + inner.rows - 1,
						truncate(`o open URL ${g.dot} esc close`, inner.columns),
						style({ fg: G.muted })
					);
				})
		);
	};

	const view = (frame: Frame) => {
		const { columns, rows } = frame.rect;
		if (openedAt < 0) openedAt = frame.time;
		paint(frame, frame.rect, surface.background);
		const narrow = isNarrow(columns);
		const roomy = !narrow && rows >= 16;

		drawHeader(frame);
		let y = 2;
		if (roomy) {
			drawSummary(frame, y);
			y += 3;
		}
		drawTabs(frame, y, narrow);
		y += 1;
		const list = shown();
		drawFilter(frame, y, list.length);
		y += 2;

		// The list, with the highlighted row kept in view.
		const height = Math.max(1, rows - y - 1);
		pageSize = height;
		move(state.index);
		if (state.index < state.offset) state.offset = state.index;
		if (state.index >= state.offset + height) state.offset = state.index - height + 1;
		state.offset = Math.max(0, Math.min(state.offset, Math.max(0, list.length - height)));

		if (list.length === 0) {
			text(
				frame,
				3,
				y,
				state.query ? `Nothing matches "${state.query}".` : 'No activities of this type.',
				on(surface.background, { fg: G.muted })
			);
		}
		const since = frame.time - openedAt;
		let revealing = false;
		for (let i = 0; i < height && state.offset + i < list.length; i++) {
			// Rows fade in from the top, one after another, when the browser opens.
			const fade = Math.max(0, Math.min(1, (since - i * 20) / 160));
			if (fade < 1) revealing = true;
			if (fade <= 0) continue;
			drawRow(frame, y + i, list[state.offset + i], state.offset + i === state.index, fade, narrow);
		}
		if (revealing) frame.animate();

		// Footer: keys, or a short-lived message.
		paint(frame, { x: 0, y: rows - 1, columns, rows: 1 }, surface.raised);
		if (state.toast && frame.time > toastUntil) state.toast = '';
		const d = ` ${g.dot} `;
		const help = narrow
			? unicode
				? '↑↓ / ⇥ ⏎ o q'
				: 'j/k / tab enter o q'
			: state.filtering
				? ['type to filter', 'enter keep', 'esc clear'].join(d)
				: [
						`${unicode ? '↑↓ ' : ''}j/k move`,
						'/ filter',
						'tab type',
						picking ? 'enter update' : 'enter details',
						...(picking ? ['i details'] : []),
						'o open',
						'q quit'
					].join(d);
		text(
			frame,
			1,
			rows - 1,
			truncate(state.toast || help, columns - 2),
			on(surface.raised, { fg: state.toast ? G.yellow : G.muted })
		);
		if (state.toast) frame.animate();
		if (!state.toast && columns >= 110 && !picking) {
			const reach = items.reduce((sum, a) => sum + reachOf(a), 0);
			const note = `${compact(reach)} reached`;
			text(frame, columns - widthOf(note) - 1, rows - 1, note, on(surface.raised, { fg: G.green }));
		}

		drawDetail(frame);
	};

	const keys = (key: Key, frame: Frame): boolean => {
		if (matchesShortcut(key, 'ctrl+c')) {
			options.onQuit?.();
			return true;
		}
		if (state.filtering) {
			if (key.name === 'escape') {
				state.filtering = false;
				state.query = '';
				return true;
			}
			return false;
		}
		if (state.detail) return false;

		const list = shown();
		const char = key.name === 'char' && !key.ctrl && !key.alt ? key.text : '';
		if (key.name === 'up' || char === 'k') move(state.index - 1);
		else if (key.name === 'down' || char === 'j') move(state.index + 1);
		else if (key.name === 'pageup') move(state.index - pageSize);
		else if (key.name === 'pagedown' || char === ' ') move(state.index + pageSize);
		else if (key.name === 'home' || char === 'g') move(0);
		else if (key.name === 'end' || char === 'G') move(list.length - 1);
		else if ((key.name === 'tab' && key.shift) || key.name === 'left' || char === 'h')
			switchTab(-1);
		else if (key.name === 'tab' || key.name === 'right' || char === 'l') switchTab(1);
		else if (char === '/') state.filtering = true;
		else if (key.name === 'enter') {
			if (picking) pick(list[state.index], frame);
			else state.detail = list[state.index] ?? null;
		} else if (char === 'i' && picking) state.detail = list[state.index] ?? null;
		else if (char === 'o') openCurrent(list[state.index], frame);
		else if (key.name === 'escape' && state.query) {
			state.query = '';
			state.index = 0;
		} else if (char === 'q' || key.name === 'escape') options.onQuit?.();
		else return false;
		return true;
	};

	const app: AppOptions = {
		view,
		keys,
		theme: browserTheme,
		...(unicode ? {} : { glyphs: asciiGlyphs })
	};
	return { app, state };
};

/** Open the browser full screen (alternate screen) and wait until the user quits. */
export const browseActivities = async (activities: Activity[]): Promise<void> => {
	let stop = () => {};
	const { app } = browserApp(activities, { onQuit: () => stop() });
	const running = runApp({
		...app,
		output: process.stdout,
		input: terminalInput()
	});
	stop = () => running.stop();
	await running.done();
};

/** Pick an activity full screen. Null when the user quits. */
export const pickActivity = async (activities: Activity[]): Promise<Activity | null> => {
	let picked: Activity | null = null;
	let stop = () => {};
	const { app } = browserApp(activities, {
		onQuit: () => stop(),
		onPick: (activity) => {
			picked = activity;
			stop();
		}
	});
	const running = runApp({
		...app,
		output: process.stdout,
		input: terminalInput()
	});
	stop = () => running.stop();
	await running.done();
	return picked;
};
