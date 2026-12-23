/**
 * Draws the GDE mark (see logo-art.ts) with half blocks, and animates it: each arm grows out
 * of its inner corner in turn (blue, red, yellow, green), then a shine passes across.
 */
import { colorDepthOf, type Frame, text } from 'tui';
import type { LogoArt } from './logo-art.js';
import { GOOGLE, mix } from './palette.js';

type Env = Record<string, string | undefined>;

/** How the mark can be drawn: in 24-bit colour, in the 256-colour palette, or not at all. */
export type LogoDepth = 'truecolor' | '256' | 'plain';

/**
 * Truecolor when COLORTERM says so, 256 colours when TERM does, otherwise (16 colours, no
 * colour, no Unicode) the mark is not drawn and the text wordmark stands alone.
 */
export const logoDepth = (env: Env = process.env, unicode = true): LogoDepth => {
	if (!unicode) return 'plain';
	const depth = colorDepthOf(env);
	return depth === 'truecolor' ? 'truecolor' : depth === '256' ? '256' : 'plain';
};

const CUBE = [0, 95, 135, 175, 215, 255];

/** The nearest xterm-256 palette index for a #rrggbb colour (6×6×6 cube or grey ramp). */
export const to256 = (hex: string): number => {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
	const near = (v: number) =>
		CUBE.reduce((best, level, i) => (Math.abs(level - v) < Math.abs(CUBE[best] - v) ? i : best), 0);
	const [ri, gi, bi] = [near(r), near(g), near(b)];
	const cube = 16 + 36 * ri + 6 * gi + bi;
	const cubeError = (CUBE[ri] - r) ** 2 + (CUBE[gi] - g) ** 2 + (CUBE[bi] - b) ** 2;
	const grey = Math.max(0, Math.min(23, Math.round(((r + g + b) / 3 - 8) / 10)));
	const level = 8 + grey * 10;
	const greyError = (level - r) ** 2 + (level - g) ** 2 + (level - b) ** 2;
	return greyError < cubeError ? 232 + grey : cube;
};

/** Where an animation is. */
export interface LogoLook {
	/** How much of each arm is drawn, 0 to 1, in blue, red, yellow, green order. */
	arms: [number, number, number, number];
	/** The shine's position from 0 (left) to 1 (right), or null for none. */
	shine: number | null;
}

export const LOGO_DONE: LogoLook = { arms: [1, 1, 1, 1], shine: null };

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The look at `time` ms into an animation that starts at `start` and runs for `span` ms. */
export const logoLook = (time: number, start = 0, span = 800): LogoLook => {
	const t = (time - start) / span;
	if (t >= 1) return LOGO_DONE;
	const arm = (i: number) => {
		const p = clamp((t - i * 0.12) / 0.4);
		return 1 - (1 - p) ** 3;
	};
	const shine = t >= 0.7 && t < 0.98 ? (t - 0.7) / 0.28 : null;
	return { arms: [arm(0), arm(1), arm(2), arm(3)], shine };
};

/** A pixel's colour at a look, or null when it is not drawn (yet). */
export const pixelColor = (art: LogoArt, x: number, y: number, look: LogoLook): string | null => {
	const kind = Number(art.pixels[y]?.[x] ?? 0);
	if (kind === 0) return null;
	if ((art.along[y]?.[x] ?? 0) > look.arms[kind - 1]) return null;
	let color: string = GOOGLE[kind - 1];
	if (look.shine !== null) {
		const across = (x / art.columns + y / art.pixels.length / 3) / 1.33;
		const glow = 1 - Math.abs(across - look.shine) * 9;
		if (glow > 0) color = mix(color, '#ffffff', Math.min(0.7, glow));
	}
	return color;
};

/**
 * Draw the mark with its top-left cell at (x, y): two pixels per cell with ▀/▄ and a foreground
 * and background colour each.
 */
export const drawLogo = (
	frame: Frame,
	x: number,
	y: number,
	art: LogoArt,
	look: LogoLook,
	depth: LogoDepth,
	/** The colour behind the mark, for half-filled cells on a painted surface. */
	bg?: `#${string}`
) => {
	if (depth === 'plain') return;
	const paint = (color: string) => (depth === '256' ? to256(color) : (color as `#${string}`));
	for (let row = 0; row < art.rows; row++) {
		for (let column = 0; column < art.columns; column++) {
			const cx = x + column;
			const cy = y + row;
			if (cx < 0 || cy < 0 || cx >= frame.rect.columns || cy >= frame.rect.rows) continue;
			const top = pixelColor(art, column, row * 2, look);
			const bottom = pixelColor(art, column, row * 2 + 1, look);
			if (top && bottom) text(frame, cx, cy, '▀', { fg: paint(top), bg: paint(bottom) });
			else if (top)
				text(frame, cx, cy, '▀', {
					fg: paint(top),
					...(bg ? { bg: paint(bg) } : {})
				});
			else if (bottom)
				text(frame, cx, cy, '▄', {
					fg: paint(bottom),
					...(bg ? { bg: paint(bg) } : {})
				});
		}
	}
};
