/**
 * What commands call for the fun parts. Each one checks `rich` (see `canAnimate`) and does
 * nothing extra when it is false, so plain runs print exactly what 0.1.0 printed.
 */
import { banner } from '../lib/banner.js';
import { logoDepth } from './logo.js';
import { supportsUnicode } from './motion.js';
import { play } from './play.js';
import { introScene, showerScene } from './scenes.js';

const columns = () => process.stdout.columns ?? 80;

/** The animated GDE intro, or the static banner. */
export const showIntro = async (rich: boolean) => {
	if (!rich) {
		banner();
		return;
	}
	const unicode = supportsUnicode();
	await play(introScene(columns(), unicode, logoDepth(process.env, unicode)));
};

/** Confetti in the four Google colours above a success message. */
export const celebrate = async (message: string, rich: boolean) => {
	if (!rich) return;
	await play(showerScene(message, supportsUnicode()));
};
