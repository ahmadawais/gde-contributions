import chalk from 'chalk';
import type { Activity } from './api.js';
import type { Data } from './data.js';

export const blue = chalk.hex('#4285F4');
export const green = chalk.hex('#0F9D58');
export const yellow = chalk.hex('#F4B400');
export const red = chalk.hex('#EA4335');
export const dim = chalk.dim;

export const DRAFTS_URL = 'https://app.advocu.com/activities';

export function fail(message: string, details: string[] = []): never {
	console.error(red(`Error: ${message}`));
	for (const d of details) console.error(red(`  - ${d}`));
	process.exit(1);
};

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s.padEnd(n));

const METRIC_LABELS: Record<string, string> = {
	readers: 'readers',
	attendees: 'attendees',
	timeSpent: 'min',
	impact: 'impact',
	views: 'views',
	stars: 'stars'
};

export const metricSummary = (data: Data): string => {
	const m = (data.metrics ?? {}) as Record<string, number>;
	const key = Object.keys(METRIC_LABELS).find((k) => m[k] !== undefined);
	return key ? `${Number(m[key]).toLocaleString('en-US')} ${METRIC_LABELS[key]}` : '';
};

export const activityTitle = (a: Activity): string => {
	const d = a.data as Data & { repositoryData?: { owner?: string; repository?: string } };
	if (d.title) return String(d.title);
	if (d.repositoryData) return [d.repositoryData.owner, d.repositoryData.repository].filter(Boolean).join('/');
	return '(untitled)';
};

export const printActivities = (list: Activity[]) => {
	if (!list.length) {
		console.log(dim('No activities found.'));
		return;
	}
	const cols = Math.max(process.stdout.columns ?? 120, 100);
	const titleWidth = Math.max(cols - 24 - 26 - 12 - 18 - 4, 20);
	console.log(
		dim(`${'ID'.padEnd(24)} ${'TYPE'.padEnd(25)} ${'SUBMITTED'.padEnd(11)} ${'TITLE'.padEnd(titleWidth)} METRIC`)
	);
	for (const a of list) {
		const archived = a.archiveDate ? dim(' (archived)') : '';
		console.log(
			`${dim(a.activityId.padEnd(24))} ${blue(cut(a.type, 25))} ${a.submissionDate.slice(0, 10).padEnd(11)} ${cut(activityTitle(a), titleWidth)} ${green(metricSummary(a.data))}${archived}`
		);
	}
	console.log(dim(`\n${list.length} activit${list.length === 1 ? 'y' : 'ies'}`));
};

/** A readable key: value view of a request body. */
export const printData = (data: Data, indent = '  ') => {
	for (const [k, v] of Object.entries(data)) {
		if (v && typeof v === 'object' && !Array.isArray(v)) {
			console.log(`${indent}${dim(k)}`);
			printData(v as Data, indent + '  ');
		} else {
			const shown = Array.isArray(v) ? v.map((t) => String(t).trim()).join(', ') : String(v);
			console.log(`${indent}${dim(k + ':')} ${shown}`);
		}
	}
};
