import { describe, expect, it, vi } from 'vitest';
import { createTestApp, widthOf } from 'tui';
import type { Activity } from '../../src/lib/api.js';
import { computeStats } from '../../src/lib/stats.js';
import { createProgress, drawProgress, WINDOW } from '../../src/ui/batch-progress.js';
import { browserApp, matchesQuery, urlOf } from '../../src/ui/list-browser.js';
import { LOGO_LARGE, LOGO_SMALL } from '../../src/ui/logo-art.js';
import { LOGO_DONE, logoLook, pixelColor, to256 } from '../../src/ui/logo.js';
import { drawIntro, drawShower, INTRO_MS, introLayout } from '../../src/ui/scenes.js';
import { drawStats, statsHeight, statsLines } from '../../src/ui/stats-view.js';
import { expectBoxesAligned } from './boxes.js';

const act = (
	id: string,
	type: string,
	date: string,
	data: Record<string, unknown> = {}
): Activity =>
	({
		activityId: id,
		type,
		data: { activityDate: date, title: `${type} ${id}`, ...data },
		submissionDate: `${date}T10:00:00Z`,
		updatedDate: `${date}T10:00:00Z`
	}) as Activity;

const data: Activity[] = [
	act('a1', 'public-speaking', '2026-11-10', {
		title: 'Agents with Gemini',
		city: 'Lahore',
		metrics: { attendees: 300 },
		activityUrl: 'https://example.com/a1',
		tags: ['AI - Gemini']
	}),
	act('a2', 'content-creation', '2026-10-01', {
		title: 'My article 漢字 🎉',
		metrics: { readers: 5000 },
		private: true
	}),
	act('a3', 'github-repository', '2026-05-05', {
		title: undefined,
		repositoryData: { owner: 'me', repository: 'cli' },
		metrics: { stars: 900 }
	}),
	act('a4', 'public-speaking', '2025-03-01', { title: 'Older talk' })
];

const text = (test: ReturnType<typeof createTestApp>) => test.screen().join('\n');

describe('list browser', () => {
	const open = (options = {}, columns = 120, rows = 30) => {
		const { app, state } = browserApp(data, {
			unicode: true,
			now: new Date('2026-12-23T00:00:00Z'),
			...options
		});
		const test = createTestApp({ columns, rows, ...app });
		test.advance(1000);
		return { test, state };
	};

	it('lists newest first with counts, badges, metrics and a private marker', () => {
		const { test } = open();
		const all = text(test);
		expect(all).toContain('All 4');
		expect(all).toContain('4 total · 1 private');
		expect(all).toContain('300 attendees');
		expect(all).toContain('me/cli');
		expect(all).toContain('🔒');
		const lines = test.screen();
		expect(lines.findIndex((l) => l.includes('Agents with Gemini'))).toBeLessThan(
			lines.findIndex((l) => l.includes('Older talk'))
		);
	});

	it('fits every width', () => {
		for (const columns of [50, 80, 140]) {
			const { test } = open({}, columns, 24);
			for (const line of test.screen()) expect(widthOf(line), line).toBeLessThanOrEqual(columns);
		}
	});

	it('filters, switches type, and shows details', () => {
		const { test, state } = open();
		test.press('/');
		test.type('lahore');
		test.press('enter');
		expect(text(test)).toContain('1 shown');
		test.press('escape');
		test.press('tab');
		expect(state.tab).toBe(1);
		test.press('enter');
		const all = text(test);
		expect(all).toContain('Visibility');
		expect(expectBoxesAligned(test.screen())).toBeGreaterThanOrEqual(1);
	});

	it('opens the URL with o', () => {
		const openUrl = vi.fn();
		const { test } = open({ openUrl });
		test.press('o');
		expect(openUrl).toHaveBeenCalledWith('https://example.com/a1');
	});

	it('picks an editable activity in pick mode, and refuses read-only ones', () => {
		const onPick = vi.fn();
		const { test } = open({ onPick });
		expect(text(test)).toContain('pick an activity to update');
		test.press('down');
		test.press('down');
		test.press('enter');
		expect(onPick).not.toHaveBeenCalled();
		expect(text(test)).toContain('read only');
		test.press('up');
		test.press('enter');
		expect(onPick).toHaveBeenCalledWith(data[1]);
	});

	it('matches by title, tag, city and id, and links repos to GitHub', () => {
		expect(matchesQuery(data[0], 'gemini')).toBe(true);
		expect(matchesQuery(data[0], 'LAHORE')).toBe(true);
		expect(matchesQuery(data[1], 'a2')).toBe(true);
		expect(matchesQuery(data[1], 'nope')).toBe(false);
		expect(urlOf(data[2])).toBe('https://github.com/me/cli');
	});
});

describe('batch progress', () => {
	const items = Array.from({ length: 10 }, (_, i) => ({
		index: i,
		type: 'workshop',
		title: `Workshop ${i}`
	}));

	it('tracks events, the ETA, and a window that follows the work', () => {
		let now = 0;
		const progress = createProgress(items, () => now);
		progress.apply({ kind: 'sending', index: 0 });
		now = 1000;
		progress.apply({ kind: 'created', index: 0, id: 'd0' });
		progress.apply({ kind: 'failed', index: 1, error: 'bad' });
		expect(progress.done()).toBe(2);
		expect(progress.failed()).toBe(1);
		expect(progress.eta()).toBe(4000);
		expect(progress.window()).toHaveLength(WINDOW);
		expect(progress.window()[0].index).toBe(0);
		progress.finish();
		expect(progress.eta()).toBeNull();
	});

	it('draws rows that fit the terminal', () => {
		const progress = createProgress(items.slice(0, 3));
		progress.apply({ kind: 'created', index: 0, id: 'draft-0' });
		progress.apply({
			kind: 'failed',
			index: 1,
			error: 'Advocu API error 400'
		});
		for (const columns of [50, 100]) {
			const test = createTestApp({
				columns,
				rows: 4,
				view: (frame) => drawProgress(frame, progress, true)
			});
			const all = text(test);
			expect(all).toContain('Creating 3 drafts');
			expect(all).toContain('✔');
			expect(all).toContain('✖');
			for (const line of test.screen()) expect(widthOf(line)).toBeLessThanOrEqual(columns);
		}
	});
});

describe('stats panel', () => {
	const stats = computeStats(data, 2026);

	it('prints the plain panel with totals, reach, types and the busiest month', () => {
		const lines = statsLines(stats, true).join('\n');
		expect(lines).toContain('3 activities in 2026');
		expect(lines).toContain('Total reach');
		expect(lines).toContain('6,200');
		expect(lines).toContain('public-speaking');
		expect(lines).toContain('Per month in 2026');
	});

	it('draws the animated panel inside its box at any width', () => {
		for (const columns of [60, 100]) {
			const test = createTestApp({
				columns,
				rows: statsHeight(stats, true),
				view: (frame) => drawStats(frame, stats, 2000, true, 'truecolor')
			});
			expect(text(test)).toContain('2026 in review');
			expect(expectBoxesAligned(test.screen())).toBe(1);
			for (const line of test.screen()) expect(widthOf(line)).toBeLessThanOrEqual(columns);
		}
	});
});

describe('intro and logo', () => {
	it('draws < > in the four colours, mirrored', () => {
		for (const art of [LOGO_LARGE, LOGO_SMALL]) {
			expect(art.pixels).toHaveLength(art.rows * 2);
			const kinds = new Set(art.pixels.join('').replace(/0/g, ''));
			expect([...kinds].sort()).toEqual(['1', '2', '3', '4']);
			for (const row of art.pixels) {
				const mirrored = [...row]
					.reverse()
					.map((c) => ({ '1': '3', '3': '1', '2': '4', '4': '2' })[c] ?? c)
					.join('');
				expect(mirrored).toBe(row);
			}
		}
	});

	it('grows the arms in, then settles', () => {
		const start = logoLook(0);
		expect(start.arms).toEqual([0, 0, 0, 0]);
		expect(logoLook(5000)).toBe(LOGO_DONE);
		const y = LOGO_LARGE.pixels.findIndex((row) => row.includes('1'));
		const x = LOGO_LARGE.pixels[y].indexOf('1');
		expect(pixelColor(LOGO_LARGE, x, y, LOGO_DONE)).toBe('#4285F4');
		expect(to256('#4285F4')).toBeGreaterThan(15);
	});

	it('picks a layout for the width and colour depth', () => {
		expect(introLayout(100, true, 'truecolor').kind).toBe('large');
		expect(introLayout(60, true, 'truecolor').kind).toBe('beside');
		expect(introLayout(60, true, 'plain').kind).toBe('classic');
		expect(introLayout(20, true, 'plain').kind).toBe('text');
		expect(introLayout(100, false, 'truecolor').kind).toBe('text');
	});

	it('ends on the wordmark, the title and the byline', () => {
		for (const [columns, depth] of [
			[100, 'truecolor'],
			[60, 'truecolor'],
			[40, 'plain'],
			[20, 'plain']
		] as const) {
			const rows = introLayout(columns, true, depth).rows;
			const test = createTestApp({
				columns,
				rows,
				view: (frame) => drawIntro(frame, INTRO_MS, true, depth)
			});
			const all = text(test);
			expect(all).toMatch(/Contributions CLI|GDE/);
			for (const line of test.screen()) expect(widthOf(line)).toBeLessThanOrEqual(columns);
		}
		const test = createTestApp({
			columns: 100,
			rows: 13,
			view: (frame) => drawIntro(frame, INTRO_MS, true, 'truecolor')
		});
		expect(text(test)).toContain('Google Developer Experts');
		expect(text(test)).toContain('by Ahmad Awais');
	});

	it('settles the confetti above the message', () => {
		const test = createTestApp({
			columns: 60,
			rows: 3,
			view: (frame) => drawShower(frame, 5000, '7 drafts created', true)
		});
		expect(text(test)).toContain('✔ 7 drafts created');
	});
});
