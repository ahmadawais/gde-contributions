import { dim, DRAFTS_URL } from '../lib/output.js';

export const remove = async () => {
	console.log("Advocu's API has no delete endpoint, for activities or drafts.");
	console.log(`Delete them with the bin icon at ${DRAFTS_URL}, under My activities.`);
	console.log(dim('To fix an activity instead, use: gdec update <id>'));
};
