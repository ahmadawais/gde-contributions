import { blue, dim, fail, printData } from '../lib/output.js';
import { fetchActivities } from './list.js';

export const findActivity = async (id: string) => {
	const all = await fetchActivities({ archived: true, json: true });
	return all.find((a) => a.activityId === id);
};

export const show = async (id: string, opts: { json?: boolean }) => {
	const a = await findActivity(id);
	if (!a) return fail(`No activity with id ${id}. Drafts are not visible to the API until you submit them.`);
	if (opts.json) {
		console.log(JSON.stringify(a, null, 2));
		return;
	}
	console.log(blue(`${a.type}  ${a.activityId}`));
	console.log(dim(`submitted ${a.submissionDate}  updated ${a.updatedDate}${a.archiveDate ? `  archived ${a.archiveDate}` : ''}`));
	printData(a.data);
};
