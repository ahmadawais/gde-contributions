import ora from 'ora';
import { createClient, type Activity } from '../lib/api.js';
import { toIso } from '../lib/dates.js';
import { activityTitle, dim, fail, printActivities } from '../lib/output.js';
import { getToken, readToken } from '../lib/token.js';
import { showIntro } from '../ui/effects.js';
import { canAnimate } from '../ui/motion.js';
import * as ui from '../ui/prompts.js';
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
	interactive?: boolean;
	animation?: boolean;
}

/** Fetch and filter activities. `quiet` skips the spinner, for the full-screen views. */
export const fetchActivities = async (opts: ListOptions, quiet = false): Promise<Activity[]> => {
	if (opts.type && !isActivityType(opts.type)) fail(`--type must be one of: ${ACTIVITY_TYPES.join(', ')}`);
	const client = await createClient();
	const q = {
		from: toIso(opts.from, '--from'),
		to: toIso(opts.to, '--to'),
		updatedAfter: toIso(opts.updatedAfter, '--updated-after')
	};

	const spin = !quiet && !opts.json && process.stdout.isTTY ? ora('Fetching activities...').start() : undefined;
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

/** Fetch while the intro plays, with a spinner if the fetch outlasts it. */
export const fetchWithIntro = async (opts: ListOptions): Promise<Activity[]> => {
	if (opts.type && !isActivityType(opts.type)) fail(`--type must be one of: ${ACTIVITY_TYPES.join(', ')}`);
	// Ask for a missing token first: the prompt can't share the screen with the intro.
	if (!readToken()) await getToken();
	const pending = fetchActivities(opts, true);
	pending.catch(() => {});
	await showIntro(true);
	const spinner = ui.spinner('Fetching activities...');
	try {
		const items = await pending;
		spinner.succeed(`Fetched ${items.length} activit${items.length === 1 ? 'y' : 'ies'}`);
		return items;
	} catch (e) {
		spinner.fail('Could not fetch activities.');
		throw e;
	}
};

export const list = async (opts: ListOptions) => {
	const interactive = opts.interactive !== false && !opts.json;
	const rich = interactive && canAnimate({ interactive, json: opts.json, animation: opts.animation });
	if (!rich) {
		// Exactly what 0.1.0 printed.
		const items = await fetchActivities(opts);
		if (opts.json) console.log(JSON.stringify(items, null, 2));
		else printActivities(items);
		return;
	}

	const items = await fetchWithIntro(opts);
	if (!items.length) {
		console.log(dim('No activities found.'));
		return;
	}
	const { browseActivities } = await import('../ui/list-browser.js');
	await browseActivities(items);
	const privateCount = items.filter((a) => a.data?.private === true).length;
	console.log(dim(`${items.length} activit${items.length === 1 ? 'y' : 'ies'} · ${privateCount} private · gdec list -x prints them as a table`));
};
