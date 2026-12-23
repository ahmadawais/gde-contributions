import { blue, dim } from '../lib/output.js';
import { ACTIVITY_TAGS, DRAFT_TAGS } from '../lib/tags.js';

export const tags = (opts: { search?: string; all?: boolean; json?: boolean }) => {
	let list: string[] = [...(opts.all ? ACTIVITY_TAGS : DRAFT_TAGS)];
	if (opts.search) {
		const s = opts.search.toLowerCase();
		list = list.filter((t) => t.toLowerCase().includes(s));
	}
	if (opts.json) {
		console.log(JSON.stringify(list, null, 2));
		return;
	}
	let group = '';
	for (const t of list) {
		const head = t.split(' - ')[0].trim();
		if (head !== group && t.includes(' - ')) console.log(blue(`\n${head}`));
		group = head;
		console.log(`  ${t.trim()}`);
	}
	console.log(
		dim(
			`\n${list.length} tags${opts.all ? ' (accepted by update, includes legacy tags)' : ' accepted for new drafts. --all shows the legacy tags update also accepts.'}`
		)
	);
	console.log(dim('Pass them with --tags "AI - Gemini,Open Source". Case and spacing do not matter.'));
};
