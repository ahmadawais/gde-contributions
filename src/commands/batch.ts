import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import * as clack from '@clack/prompts';
import { createClient, type Activity } from '../lib/api.js';
import { fromJson, prepare, type Data } from '../lib/data.js';
import { activityTitle, blue, dim, fail, green, red, yellow, DRAFTS_URL } from '../lib/output.js';
import { guard } from '../lib/prompts.js';
import { DRAFT_TYPES, isDraftType, type DraftType } from '../lib/schema.js';
import { findDuplicateDraft, isSameActivity, saveDraft } from '../lib/store.js';
import { isInteractive } from './add.js';
import { fetchActivities, fetchWithIntro } from './list.js';
import type { ProgressEvent } from '../ui/batch-progress.js';
import { celebrate, showIntro } from '../ui/effects.js';
import { canAnimate, supportsUnicode } from '../ui/motion.js';
import * as ui from '../ui/prompts.js';

export interface BatchOptions {
	dryRun?: boolean;
	force?: boolean;
	yes?: boolean;
	remoteCheck?: boolean;
	interactive?: boolean;
	animation?: boolean;
}

interface Planned {
	index: number;
	type: DraftType;
	data: Data;
	skip?: string;
}

interface Result {
	index: number;
	type: string;
	title?: string;
	status: 'created' | 'skipped' | 'failed';
	id?: string;
	reason?: string;
}

const readEntries = (file: string): Data[] => {
	let parsed: unknown;
	try {
		parsed = JSON.parse(readFileSync(file, 'utf8'));
	} catch (e) {
		fail(`Could not read ${file}: ${(e as Error).message}`);
	}
	const list = Array.isArray(parsed) ? parsed : (parsed as { items?: unknown[] })?.items;
	if (!Array.isArray(list)) fail('The file must hold a JSON array of entries, or { "items": [...] }.');
	return list as Data[];
};

const findSubmitted = (activities: Activity[], type: DraftType, data: Data) =>
	activities.find(
		(a) =>
			a.type === type &&
			isSameActivity(
				{ title: data.title, url: data.activityUrl, date: data.activityDate },
				{ title: a.data.title, url: a.data.activityUrl, date: a.data.activityDate }
			)
	);

export const batch = async (file: string, opts: BatchOptions) => {
	const path = resolve(file);
	const entries = readEntries(path);
	const interactive = isInteractive(opts);
	const rich = interactive && canAnimate({ interactive, animation: opts.animation });

	const planned: Planned[] = [];
	const problems: string[] = [];
	entries.forEach((entry, index) => {
		const type = entry.type;
		if (!isDraftType(type)) {
			problems.push(`#${index}: type "${String(type)}" must be one of ${DRAFT_TYPES.join(', ')}`);
			return;
		}
		const { data, errors } = prepare(type, fromJson(type, entry), 'draft');
		if (!data.title) errors.push('title is required');
		errors.forEach((e) => problems.push(`#${index} ${String(data.title ?? '').slice(0, 40)}: ${e}`));
		planned.push({ index, type, data });
	});
	if (problems.length) fail(`${problems.length} problem(s) in ${basename(path)}. Nothing was sent.`, problems);

	let submitted: Activity[] = [];
	if (rich) {
		if (opts.remoteCheck !== false) submitted = await fetchWithIntro({ archived: true });
		else await showIntro(true);
		ui.heading(opts.dryRun ? 'BATCH (DRY RUN)' : 'BATCH');
	} else if (opts.remoteCheck !== false) submitted = await fetchActivities({ archived: true, json: true });

	for (const p of planned) {
		if (opts.force) continue;
		const local = findDuplicateDraft(
			p.type,
			p.data.title as string,
			p.data.activityUrl as string,
			p.data.activityDate as string
		);
		if (local) p.skip = `already sent as draft ${local.id}`;
		const remote = findSubmitted(submitted, p.type, p.data);
		if (remote) p.skip = `already submitted as ${remote.activityId} (${activityTitle(remote).slice(0, 40)})`;
	}

	const toSend = planned.filter((p) => !p.skip);
	console.log(blue(`${entries.length} entries: ${toSend.length} to send, ${entries.length - toSend.length} skipped`));
	for (const p of planned) {
		const mark = p.skip ? yellow('skip') : green('send');
		console.log(`  ${mark} ${dim(`#${p.index}`)} ${p.type.padEnd(25)} ${String(p.data.title).slice(0, 70)}${p.skip ? dim(`  ${p.skip}`) : ''}`);
	}

	if (opts.dryRun) {
		console.log(JSON.stringify(toSend.map(({ type, data }) => ({ type, data })), null, 2));
		console.log(dim('\nDry run: nothing was sent.'));
		return;
	}
	if (!toSend.length) return;

	const minutes = Math.ceil((toSend.length * 1.1) / 60);
	if (!opts.yes) {
		if (!interactive) fail('Pass --yes to send without a prompt, or --dry-run to preview.');
		const message = `Create ${toSend.length} drafts in Advocu? (about ${minutes} min at the rate limit)`;
		const ok = rich ? await ui.confirm(message) : guard(await clack.confirm({ message }));
		if (!ok) return;
	}

	const client = await createClient();
	const results: Result[] = planned
		.filter((p) => p.skip)
		.map((p) => ({ index: p.index, type: p.type, title: p.data.title as string, status: 'skipped', reason: p.skip }));

	const lines: string[] = [];
	const send = async (onProgress?: (event: ProgressEvent) => void) => {
		let n = 0;
		for (const p of toSend) {
			n++;
			const title = p.data.title as string;
			onProgress?.({ kind: 'sending', index: p.index });
			let line: string;
			try {
				const { id } = await client.createDraft(p.type, p.data);
				saveDraft({
					id,
					type: p.type,
					title,
					url: p.data.activityUrl as string | undefined,
					date: p.data.activityDate as string | undefined,
					createdAt: new Date().toISOString()
				});
				results.push({ index: p.index, type: p.type, title, status: 'created', id });
				onProgress?.({ kind: 'created', index: p.index, id });
				line = `${green('ok  ')} ${dim(`${n}/${toSend.length}`)} ${id} ${title.slice(0, 60)}`;
			} catch (e) {
				const reason = (e as Error).message;
				results.push({ index: p.index, type: p.type, title, status: 'failed', reason });
				onProgress?.({ kind: 'failed', index: p.index, error: reason });
				line = `${red('fail')} ${dim(`${n}/${toSend.length}`)} ${title.slice(0, 60)}: ${reason}`;
			}
			if (onProgress) lines.push(line);
			else console.log(line);
		}
	};

	if (rich) {
		// A row per draft while it sends. The plain lines follow only when they did not all fit.
		const { withBatchProgress, WINDOW } = await import('../ui/batch-progress.js');
		const items = toSend.map((p) => ({ index: p.index, type: p.type, title: String(p.data.title) }));
		await withBatchProgress(items, supportsUnicode(), send);
		if (toSend.length > WINDOW) for (const line of lines) console.log(line);
	} else await send();

	results.sort((a, b) => a.index - b.index);
	const out = join(dirname(path), `${basename(path, extname(path))}.results.json`);
	writeFileSync(out, JSON.stringify(results, null, 2) + '\n');

	const created = results.filter((r) => r.status === 'created').length;
	const failed = results.filter((r) => r.status === 'failed').length;
	console.log(`\n${green(`${created} created`)}, ${yellow(`${results.length - created - failed} skipped`)}, ${red(`${failed} failed`)}`);
	console.log(dim(`Results: ${out}`));
	if (created) console.log(dim(`Submit the drafts at ${DRAFTS_URL}: Add New Activity, then Activity from Drafts.`));
	if (failed) process.exitCode = 1;
	else if (created) await celebrate(`${created} draft${created === 1 ? '' : 's'} created in Advocu`, rich);
};
