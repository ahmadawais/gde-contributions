import * as clack from '@clack/prompts';
import { blue, dim, DRAFTS_URL } from '../lib/output.js';
import { guard } from '../lib/prompts.js';
import { clearDrafts, getDrafts } from '../lib/store.js';

export const drafts = async (opts: { json?: boolean; clear?: boolean }) => {
	const list = getDrafts();
	if (opts.clear) {
		if (process.stdin.isTTY && !guard(await clack.confirm({ message: `Forget ${list.length} saved draft records? Drafts in Advocu stay.` })))
			return;
		clearDrafts();
		console.log('Cleared the local draft history.');
		return;
	}
	if (opts.json) {
		console.log(JSON.stringify(list, null, 2));
		return;
	}
	if (!list.length) {
		console.log(dim('No drafts sent from this CLI yet.'));
		return;
	}
	console.log(dim(`${'ID'.padEnd(24)} ${'TYPE'.padEnd(25)} ${'SENT'.padEnd(11)} TITLE`));
	for (const d of list) {
		console.log(`${dim(d.id.padEnd(24))} ${blue(d.type.padEnd(25))} ${d.createdAt.slice(0, 10).padEnd(11)} ${d.title ?? ''}`);
	}
	console.log(dim(`\n${list.length} drafts sent from this machine. Advocu's API can't list drafts, so this is the CLI's own record.`));
	console.log(dim(`Submit them at ${DRAFTS_URL}: Add New Activity, then Activity from Drafts.`));
};
