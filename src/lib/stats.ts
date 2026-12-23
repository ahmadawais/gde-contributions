import type { Activity } from './api.js';
import { activityTitle } from './output.js';

export const MONTHS = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'May',
	'Jun',
	'Jul',
	'Aug',
	'Sep',
	'Oct',
	'Nov',
	'Dec'
];

/** The metrics that count as reach: people who read, attended, watched or starred. */
export const REACH_METRICS = ['readers', 'attendees', 'impact', 'views', 'stars'] as const;
export type ReachMetric = (typeof REACH_METRICS)[number];

type Dated = Pick<Activity, 'data' | 'submissionDate'>;

/** YYYY-MM-DD the activity happened: its activity date, or else when it was submitted. */
export const dayOf = (activity: Dated): string =>
	String(
		(activity.data?.activityDate as string | undefined) || activity.submissionDate || ''
	).slice(0, 10);

const yearOf = (activity: Dated): number => Number(dayOf(activity).slice(0, 4)) || 0;
const monthOf = (activity: Dated): number => Number(dayOf(activity).slice(5, 7)) || 0;

/** Newest first, by the day it happened. */
export const byNewest = <T extends Dated>(activities: T[]): T[] =>
	[...activities].sort((a, b) => dayOf(b).localeCompare(dayOf(a)));

/** Count per key, largest first, then by key. */
const tally = <K extends string | number>(keys: K[]): { key: K; count: number }[] => {
	const counts = new Map<K, number>();
	for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
	return [...counts.entries()]
		.map(([key, count]) => ({ key, count }))
		.sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key)));
};

export const countsByType = (activities: Activity[]) =>
	tally(activities.map((a) => String(a.type ?? ''))).map(({ key, count }) => ({
		type: key,
		count
	}));

/** Count per year, newest year first. */
export const countsByYear = (activities: Activity[]) =>
	tally(activities.map(yearOf).filter(Boolean))
		.map(({ key, count }) => ({ year: key, count }))
		.sort((a, b) => b.year - a.year);

/** Activities per month for the `months` months ending with `now`'s month, oldest first. */
export const monthlyCounts = (activities: Activity[], now: Date, months = 12): number[] => {
	const counts = new Array<number>(months).fill(0);
	const end = now.getUTCFullYear() * 12 + now.getUTCMonth();
	for (const activity of activities) {
		const year = yearOf(activity);
		const month = monthOf(activity);
		if (!year || !month) continue;
		const index = months - 1 - (end - (year * 12 + month - 1));
		if (index >= 0 && index < months) counts[index] += 1;
	}
	return counts;
};

/** A metric's value, or 0 when the activity does not have it. */
const metric = (activity: Activity, name: string): number => {
	const value = (activity.data?.metrics as Record<string, unknown> | undefined)?.[name];
	return typeof value === 'number' && Number.isFinite(value) ? value : 0;
};

/** Readers, attendees, impact, views and stars, summed. */
export const reachOf = (activity: Activity): number =>
	REACH_METRICS.reduce((sum, name) => sum + metric(activity, name), 0);

export interface Reach {
	total: number;
	readers: number;
	attendees: number;
	impact: number;
	views: number;
	stars: number;
}

export const sumReach = (activities: Activity[]): Reach => {
	const reach: Reach = {
		total: 0,
		readers: 0,
		attendees: 0,
		impact: 0,
		views: 0,
		stars: 0
	};
	for (const activity of activities) {
		for (const name of REACH_METRICS) reach[name] += metric(activity, name);
	}
	reach.total = REACH_METRICS.reduce((sum, name) => sum + reach[name], 0);
	return reach;
};

export interface LatestActivity {
	activityId: string;
	type: string;
	title: string;
	date: string;
}

export interface YearStats {
	year: number;
	total: number;
	private: number;
	byType: { type: string; count: number }[];
	/** Twelve counts, January first. */
	byMonth: number[];
	busiestMonth: { month: string; count: number } | null;
	reach: Reach;
	latest: LatestActivity | null;
}

export interface Stats {
	total: number;
	private: number;
	byType: { type: string; count: number }[];
	byYear: { year: number; count: number }[];
	year: YearStats;
}

const isPrivate = (activity: Activity) => activity.data?.private === true;

/** Everything `gdec stats` shows, for one year plus all time. */
export const computeStats = (activities: Activity[], year: number): Stats => {
	const inYear = activities.filter((a) => yearOf(a) === year);
	const byMonth = new Array<number>(12).fill(0);
	for (const activity of inYear) {
		const month = monthOf(activity);
		if (month) byMonth[month - 1] += 1;
	}
	const peak = Math.max(0, ...byMonth);
	const newest = byNewest(inYear)[0];

	return {
		total: activities.length,
		private: activities.filter(isPrivate).length,
		byType: countsByType(activities),
		byYear: countsByYear(activities),
		year: {
			year,
			total: inYear.length,
			private: inYear.filter(isPrivate).length,
			byType: countsByType(inYear),
			byMonth,
			busiestMonth: peak > 0 ? { month: MONTHS[byMonth.indexOf(peak)], count: peak } : null,
			reach: sumReach(inYear),
			latest: newest
				? {
						activityId: newest.activityId,
						type: newest.type,
						title: activityTitle(newest),
						date: dayOf(newest)
					}
				: null
		}
	};
};

/** 12345 as "12.3K", for tight spaces. */
export const compact = (value: number): string => {
	if (value < 1000) return String(value);
	if (value < 1_000_000)
		return `${(value / 1000).toFixed(value < 10_000 ? 1 : 0).replace(/\.0$/, '')}K`;
	return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
};
