import * as clack from '@clack/prompts';
import ora from 'ora';
import { createClient } from '../lib/api.js';
import { banner } from '../lib/banner.js';
import { fromJson, fromOptions, merge, prepare, type Data } from '../lib/data.js';
import { activityTitle, blue, dim, fail, green, printData } from '../lib/output.js';
import { guard, promptChanges } from '../lib/prompts.js';
import { isDraftType, type DraftType } from '../lib/schema.js';
import { isInteractive } from './add.js';
import { fetchActivities, fetchWithIntro } from './list.js';
import { runForm } from '../ui/add-form.js';
import { logoDepth } from '../ui/logo.js';
import { canAnimate, supportsUnicode } from '../ui/motion.js';

export interface UpdateOptions extends Record<string, unknown> {
	type?: string;
	json?: string;
	dryRun?: boolean;
	yes?: boolean;
	interactive?: boolean;
	animation?: boolean;
}

export const update = async (id: string | undefined, opts: UpdateOptions) => {
	const interactive = isInteractive(opts);
	const rich = interactive && canAnimate({ interactive, animation: opts.animation });
	if (interactive && !rich) {
		banner();
		clack.intro(blue('UPDATE A GDE ACTIVITY'));
	}

	const all = rich ? await fetchWithIntro({}) : await fetchActivities({ json: true });
	const editable = all.filter((a) => isDraftType(a.type));

	if (!id && rich) {
		if (!editable.length) fail('No activities you can edit.');
		const { pickActivity } = await import('../ui/list-browser.js');
		const picked = await pickActivity(all);
		if (!picked) {
			console.log(dim('Cancelled. Nothing sent.'));
			return;
		}
		id = picked.activityId;
	}

	if (!id) {
		if (!interactive) fail('Give the activity id: gdec update <id>. Find it with: gdec list');
		if (!editable.length) fail('No activities you can edit.');
		id = guard(
			await clack.select({
				message: 'Which activity?',
				options: editable
					.slice()
					.reverse()
					.map((a) => ({
						value: a.activityId,
						label: activityTitle(a).slice(0, 70),
						hint: `${a.type}, ${a.submissionDate.slice(0, 10)}`
					}))
			})
		) as string;
	}

	const activity = all.find((a) => a.activityId === id);
	if (!activity) fail(`No activity with id ${id}. Drafts can't be updated through the API until they are submitted.`);
	if (!isDraftType(activity!.type))
		fail(`${activity!.type} activities are read only. Advocu syncs them from GitHub or YouTube.`);
	const type = activity!.type as DraftType;
	if (opts.type && opts.type !== type) fail(`Activity ${id} is ${type}, not ${opts.type}.`);

	let json: Data | undefined;
	if (opts.json) {
		try {
			json = JSON.parse(opts.json);
		} catch (e) {
			fail(`--json is not valid JSON: ${(e as Error).message}`);
		}
	}
	let changes = merge(json ? fromJson(type, json) : {}, fromOptions(type, opts));

	if (!Object.keys(changes).length && rich) {
		const unicode = supportsUnicode();
		const result = await runForm({
			mode: 'update',
			type,
			data: activity!.data,
			activity: { id: id!, title: activityTitle(activity!) },
			eventFormat: activity!.data.eventFormat as string | undefined,
			dryRun: opts.dryRun,
			unicode,
			depth: logoDepth(process.env, unicode),
			submit: async (_type, data) => {
				const client = await createClient();
				await client.updateActivity(id!, data);
				return { id: id! };
			}
		});
		if (result.status === 'cancelled') {
			console.log(dim('Cancelled. Nothing sent.'));
			return;
		}
		if (result.status === 'error') throw result.error;
		if (!result.outcome) {
			console.log(JSON.stringify({ activityId: id, data: result.data }, null, 2));
			console.log(dim('\nDry run: nothing was sent.'));
			return;
		}
		console.log(green(`✔ Updated ${id}`));
		return;
	}

	if (!Object.keys(changes).length) {
		if (!interactive) fail(`Nothing to change. Pass field flags (see: gdec types ${type}) or --json.`);
		changes = await promptChanges(type, activity!.data);
	}

	const { data, errors } = prepare(type, changes, 'update', {
		eventFormat: activity!.data.eventFormat as string | undefined
	});
	if (errors.length) fail('The update does not match the Advocu API:', errors);
	if (!Object.keys(data).length) fail('Nothing to change.');

	if (opts.dryRun) {
		console.log(JSON.stringify({ activityId: id, data }, null, 2));
		console.log(dim('\nDry run: nothing was sent.'));
		return;
	}

	if (interactive && !opts.yes) {
		clack.log.message(`${blue(activityTitle(activity!))}\nChanges:`);
		printData(data);
		if (!guard(await clack.confirm({ message: 'Update this activity in Advocu?' }))) {
			clack.outro('Nothing sent.');
			return;
		}
	}

	const spinner = interactive ? ora('Updating...').start() : undefined;
	try {
		const client = await createClient();
		await client.updateActivity(id!, data);
		spinner?.succeed(green(`Updated ${id}`));
		if (!interactive) console.log(`Updated ${id}`);
		if (interactive) clack.outro('Done.');
	} catch (e) {
		spinner?.fail('Could not update the activity.');
		throw e;
	}
};
