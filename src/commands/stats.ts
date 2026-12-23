import { computeStats } from '../lib/stats.js';
import { fail } from '../lib/output.js';
import { canAnimate, supportsUnicode } from '../ui/motion.js';
import { fetchActivities, fetchWithIntro } from './list.js';

export interface StatsOptions {
	year?: string;
	json?: boolean;
	interactive?: boolean;
	animation?: boolean;
}

/** `gdec stats`: a year in review of your submitted activities (GET only). */
export const stats = async (opts: StatsOptions) => {
	let year = new Date().getFullYear();
	if (opts.year !== undefined) {
		if (!/^\d{4}$/.test(opts.year)) fail(`--year must be a year like ${year}`);
		year = Number(opts.year);
	}

	if (opts.json) {
		console.log(JSON.stringify(computeStats(await fetchActivities({ json: true }), year), null, 2));
		return;
	}

	const interactive = opts.interactive !== false;
	const rich = interactive && canAnimate({ interactive, animation: opts.animation });
	const unicode = supportsUnicode();
	const { statsLines, statsScene, statsHeight } = await import('../ui/stats-view.js');

	if (rich) {
		const result = computeStats(await fetchWithIntro({}), year);
		// Animate the panel when it fits on screen; otherwise print it.
		if (statsHeight(result, unicode) < (process.stdout.rows ?? 24) - 1) {
			const { play } = await import('../ui/play.js');
			const { logoDepth } = await import('../ui/logo.js');
			await play(statsScene(result, unicode, logoDepth(process.env, unicode)));
			return;
		}
		console.log('');
		for (const line of statsLines(result, unicode)) console.log(line);
		return;
	}

	const result = computeStats(await fetchActivities({}), year);
	for (const line of statsLines(result, unicode)) console.log(line);
};
