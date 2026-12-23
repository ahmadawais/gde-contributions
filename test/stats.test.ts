import { describe, expect, it } from 'vitest';
import type { Activity } from '../src/lib/api.js';
import {
	byNewest,
	compact,
	computeStats,
	dayOf,
	monthlyCounts,
	reachOf,
	sumReach
} from '../src/lib/stats.js';

const a = (
	type: string,
	date: string | undefined,
	data: Record<string, unknown> = {},
	submitted = '2026-12-20'
): Activity =>
	({
		activityId: `${type}-${date ?? submitted}`,
		type,
		data: {
			...(date ? { activityDate: date } : {}),
			title: `${type} ${date}`,
			...data
		},
		submissionDate: `${submitted}T10:00:00Z`,
		updatedDate: `${submitted}T10:00:00Z`
	}) as Activity;

const list: Activity[] = [
	a('public-speaking', '2026-03-10', { metrics: { attendees: 300 } }),
	a('public-speaking', '2026-03-22', {
		metrics: { attendees: 120 },
		private: true
	}),
	a('content-creation', '2026-07-01', { metrics: { readers: 5000 } }),
	a('stories', undefined, { metrics: { impact: 40 } }, '2026-11-02'),
	a('youtube-video', '2026-11-30', { metrics: { views: 9000 } }),
	a('github-repository', '2025-05-05', { metrics: { stars: 700 } }),
	a('product-feedback-given', '2026-02-02', { metrics: { timeSpent: 90 } })
];

describe('stats', () => {
	it('dates an activity by its activity date, or else its submission', () => {
		expect(dayOf(list[0])).toBe('2026-03-10');
		expect(dayOf(list[3])).toBe('2026-11-02');
	});

	it('counts reach from readers, attendees, impact, views and stars, not minutes', () => {
		expect(reachOf(list[0])).toBe(300);
		expect(reachOf(list[6])).toBe(0);
		expect(sumReach(list)).toEqual({
			total: 15160,
			readers: 5000,
			attendees: 420,
			impact: 40,
			views: 9000,
			stars: 700
		});
	});

	it('reviews one year: totals by type, busiest month, reach and the latest activity', () => {
		const stats = computeStats(list, 2026);
		expect(stats.total).toBe(7);
		expect(stats.private).toBe(1);
		expect(stats.year.total).toBe(6);
		expect(stats.year.byType[0]).toEqual({
			type: 'public-speaking',
			count: 2
		});
		expect(stats.year.busiestMonth).toEqual({ month: 'Mar', count: 2 });
		expect(stats.year.byMonth).toEqual([0, 1, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0]);
		expect(stats.year.reach.total).toBe(14460);
		expect(stats.year.latest).toMatchObject({
			type: 'youtube-video',
			date: '2026-11-30'
		});
		expect(stats.byYear).toEqual([
			{ year: 2026, count: 6 },
			{ year: 2025, count: 1 }
		]);
	});

	it('has no busiest month or latest activity for an empty year', () => {
		const stats = computeStats(list, 2020);
		expect(stats.year.total).toBe(0);
		expect(stats.year.busiestMonth).toBeNull();
		expect(stats.year.latest).toBeNull();
		expect(stats.year.reach.total).toBe(0);
	});

	it('counts per month for a sparkline, oldest first', () => {
		const counts = monthlyCounts(list, new Date('2026-12-15T00:00:00Z'), 12);
		expect(counts).toHaveLength(12);
		expect(counts[11]).toBe(0); // December
		expect(counts[10]).toBe(2); // November
		expect(counts[2]).toBe(2); // March
	});

	it('sorts newest first and shortens big numbers', () => {
		expect(byNewest(list)[0].type).toBe('youtube-video');
		expect(compact(950)).toBe('950');
		expect(compact(4700)).toBe('4.7K');
		expect(compact(217_400)).toBe('217K');
		expect(compact(2_500_000)).toBe('2.5M');
	});
});
