import ora from 'ora';
import { createClient, type Activity } from '../lib/api.js';
import { toIso } from '../lib/dates.js';
import { activityTitle, fail, printActivities } from '../lib/output.js';
import { ACTIVITY_TYPES, isActivityType } from '../lib/schema.js';

export interface ListOptions {
	type?: string;
	from?: string;
	to?: string;
	updatedAfter?: string;
	page?: string;
	size?: string;
	search?: string;
	archived?: boolean;
	json?: boolean;
}

export const fetchActivities = async (opts: ListOptions): Promise<Activity[]> => {
	if (opts.type && !isActivityType(opts.type)) fail(`--type must be one of: ${ACTIVITY_TYPES.join(', ')}`);
	const client = await createClient();
	const q = {
		from: toIso(opts.from, '--from'),
		to: toIso(opts.to, '--to'),
		updatedAfter: toIso(opts.updatedAfter, '--updated-after')
	};

	const spin = !opts.json && process.stdout.isTTY ? ora('Fetching activities...').start() : undefined;
	try {
		let list: Activity[];
		if (opts.page !== undefined || opts.size !== undefined) {
			const page = Number(opts.page ?? 0);
			const size = Number(opts.size ?? 10);
			if (!Number.isInteger(page) || page < 0) fail('--page must be 0 or more');
			if (!Number.isInteger(size) || size < 1 || size > 100) fail('--size must be between 1 and 100');
			list = await client.listActivities({ ...q, page, size });
		} else {
			list = await client.listAllActivities(q, (n) => spin && (spin.text = `Fetching activities, page ${n}...`));
		}
		spin?.stop();

		if (opts.type) list = list.filter((a) => a.type === opts.type);
		if (!opts.archived) list = list.filter((a) => !a.archiveDate);
		if (opts.search) {
			const s = opts.search.toLowerCase();
			list = list.filter((a) =>
				[activityTitle(a), a.data.description, a.data.activityUrl, a.activityId]
					.filter(Boolean)
					.some((v) => String(v).toLowerCase().includes(s))
			);
		}
		return list;
	} catch (e) {
		spin?.fail('Could not fetch activities.');
		throw e;
	}
};

export const list = async (opts: ListOptions) => {
	const items = await fetchActivities(opts);
	if (opts.json) console.log(JSON.stringify(items, null, 2));
	else printActivities(items);
};
