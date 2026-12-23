import * as clack from '@clack/prompts';
import ora from 'ora';
import { createClient } from '../lib/api.js';
import { banner } from '../lib/banner.js';
import { fromJson, fromOptions, merge, prepare, type Data } from '../lib/data.js';
import { blue, DRAFTS_URL, dim, fail, green, printData, yellow } from '../lib/output.js';
import { guard, promptMissing } from '../lib/prompts.js';
import { DRAFT_TYPES, FIELDS, isDraftType, TYPE_LABELS, type DraftType } from '../lib/schema.js';
import { findDuplicateDraft, saveDraft } from '../lib/store.js';
import { runForm } from '../ui/add-form.js';
import { showIntro } from '../ui/effects.js';
import { logoDepth } from '../ui/logo.js';
import { canAnimate, supportsUnicode } from '../ui/motion.js';

export interface AddOptions extends Record<string, unknown> {
	type?: string;
	json?: string;
	dryRun?: boolean;
	force?: boolean;
	interactive?: boolean;
	animation?: boolean;
}

export const isInteractive = (opts: { interactive?: boolean }) =>
	opts.interactive !== false && Boolean(process.stdin.isTTY && process.stdout.isTTY);

const parseJson = (s: string): Data => {
	try {
		return JSON.parse(s);
	} catch (e) {
		return fail(`--json is not valid JSON: ${(e as Error).message}`);
	}
};

const typeError = (type: string) => {
	const hint =
		type === 'github-repository' || type === 'youtube-video'
			? ' Advocu adds those through its GitHub and YouTube integrations; the API can only read them.'
			: '';
	return `"${type}" is not a draft type. Use one of: ${DRAFT_TYPES.join(', ')}.${hint}`;
};

const duplicateOf = (type: DraftType, body: Data) =>
	findDuplicateDraft(type, body.title as string, body.activityUrl as string, body.activityDate as string);

/** The full-screen path: the intro, one form, then a summary line. */
const addWithForm = async (opts: AddOptions, json: Data | undefined) => {
	const given = (opts.type ?? json?.type) as string | undefined;
	if (given && !isDraftType(given)) fail(typeError(given));
	// Flags and --json for every type, so whichever type is picked starts filled in.
	const prefill = merge(
		...DRAFT_TYPES.map((t) => merge(json ? fromJson(t, json) : {}, fromOptions(t, opts)))
	);

	await showIntro(true);
	// Ask for a missing token now, inline, before the full-screen form takes over.
	const client = opts.dryRun ? null : await createClient();
	const unicode = supportsUnicode();
	const result = await runForm({
		mode: 'draft',
		type: given as DraftType | undefined,
		data: prefill,
		dryRun: opts.dryRun,
		unicode,
		depth: logoDepth(process.env, unicode),
		duplicate: (type, body) => {
			const dup = duplicateOf(type, body);
			return dup && !opts.force ? `You already sent this draft on ${dup.createdAt.slice(0, 10)} (id ${dup.id}).` : undefined;
		},
		submit: async (type, body) => {
			const { id } = await client!.createDraft(type, body);
			saveDraft({
				id,
				type,
				title: body.title as string,
				url: body.activityUrl as string | undefined,
				date: body.activityDate as string | undefined,
				createdAt: new Date().toISOString()
			});
			return { id };
		}
	});

	if (result.status === 'cancelled') {
		console.log(dim('Cancelled. Nothing sent.'));
		return;
	}
	if (result.status === 'error') throw result.error;
	if (opts.dryRun || !result.outcome) {
		console.log(JSON.stringify({ type: result.type, data: result.data }, null, 2));
		console.log(dim('\nDry run: nothing was sent.'));
		return;
	}
	console.log(green(`✔ Draft created: ${result.outcome.id}`));
	console.log(dim(`Submit it at ${DRAFTS_URL}: Add New Activity, then Activity from Drafts.`));
};

export const add = async (opts: AddOptions) => {
	const interactive = isInteractive(opts);
	const json = opts.json ? parseJson(opts.json) : undefined;
	if (interactive && canAnimate({ interactive, animation: opts.animation })) return addWithForm(opts, json);
	// From here on: 0.1.0's prompts (or -x), byte for byte.

	if (interactive) {
		banner();
		clack.intro(blue('ADD A GDE CONTRIBUTION'));
		clack.log.info('Creates a draft in Advocu. You submit it from the Advocu app.');
	}

	let type = (opts.type ?? json?.type) as string | undefined;
	if (!type && interactive) {
		type = guard(
			await clack.select({
				message: 'Activity type',
				options: DRAFT_TYPES.map((value) => ({ value, label: TYPE_LABELS[value] }))
			})
		) as string;
	}
	if (!type) fail(`--type is required. One of: ${DRAFT_TYPES.join(', ')}`);
	if (!isDraftType(type)) {
		const hint = type === 'github-repository' || type === 'youtube-video'
			? ' Advocu adds those through its GitHub and YouTube integrations; the API can only read them.'
			: '';
		fail(`"${type}" is not a draft type. Use one of: ${DRAFT_TYPES.join(', ')}.${hint}`);
	}
	const draftType = type as DraftType;

	let data: Data = merge(json ? fromJson(draftType, json) : {}, fromOptions(draftType, opts));

	if (interactive) {
		data = await promptMissing(draftType, data);
	} else if (data.activityDate === undefined && FIELDS[draftType].some((f) => f.path === 'activityDate')) {
		data.activityDate = new Date().toISOString().slice(0, 10);
	}

	const { data: body, errors } = prepare(draftType, data, 'draft');
	if (errors.length) fail('The draft does not match the Advocu API:', errors);
	if (!body.title) fail('A title is required.');

	const dup = findDuplicateDraft(
		draftType,
		body.title as string,
		body.activityUrl as string,
		body.activityDate as string
	);
	if (dup && !opts.force) {
		const msg = `You already sent this draft on ${dup.createdAt.slice(0, 10)} (id ${dup.id}).`;
		if (!interactive) fail(`${msg} Pass --force to send it again.`);
		clack.log.warn(yellow(msg));
		if (!guard(await clack.confirm({ message: 'Send it again anyway?', initialValue: false }))) {
			clack.outro('Nothing sent.');
			return;
		}
	}

	if (opts.dryRun) {
		console.log(JSON.stringify({ type: draftType, data: body }, null, 2));
		console.log(dim('\nDry run: nothing was sent.'));
		return;
	}

	if (interactive) {
		clack.log.message(blue(TYPE_LABELS[draftType]));
		printData(body);
		if (!guard(await clack.confirm({ message: 'Create this draft in Advocu?' }))) {
			clack.outro('Nothing sent.');
			return;
		}
	}

	const client = await createClient();
	const spinner = interactive ? ora('Creating draft...').start() : undefined;
	try {
		const { id } = await client.createDraft(draftType, body);
		saveDraft({
			id,
			type: draftType,
			title: body.title as string,
			url: body.activityUrl as string | undefined,
			date: body.activityDate as string | undefined,
			createdAt: new Date().toISOString()
		});
		spinner?.succeed(green(`Draft created: ${id}`));
		if (!interactive) console.log(id);
		const next = `Submit it at ${DRAFTS_URL}: Add New Activity, then Activity from Drafts.`;
		if (interactive) clack.outro(next);
		else console.error(dim(next));
	} catch (e) {
		spinner?.fail('Could not create the draft.');
		throw e;
	}
};
