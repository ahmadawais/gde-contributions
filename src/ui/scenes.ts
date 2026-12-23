/**
 * GDE animations: the intro (the < > mark and the GDE wordmark) and a confetti shower in the
 * four Google colours.
 *
 * Each scene is a pure function of (frame, time), so tests can draw any moment with tui's
 * `createTestApp`. The mark is computed terminal art (logo-art.ts); no image ships.
 */
import { easeOut, type Frame, text, widthOf } from 'tui';
import { LOGO_LARGE, LOGO_SMALL, type LogoArt } from './logo-art.js';
import { drawLogo, LOGO_DONE, type LogoDepth, logoLook } from './logo.js';
import { G, glyph, GOOGLE, type Hex, mix } from './palette.js';
import type { Scene } from './play.js';

/** The GDE wordmark, the same block letters as the static banner: G, D and E. */
export const WORDMARK = [
	'  ▄▄▄▄   ▄▄▄▄   ▄▄▄▄▄▄',
	' ██      ██  ██ ██    ',
	' ██  ▄▄▄ ██  ██ ██▄▄▄ ',
	' ██   ██ ██  ██ ██    ',
	'  ▀▀▀▀▀  ▀▀▀▀   ▀▀▀▀▀▀'
];
export const WORDMARK_WIDTH = Math.max(...WORDMARK.map((line) => [...line].length));

export const TITLE = 'Google Developer Experts';
export const TAGLINE = 'Contributions CLI';
export const BYLINE = 'by Ahmad Awais';

export const INTRO_MS = 1000;
export const SHOWER_MS = 1100;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/** Deterministic randomness so every run (and every test) draws the same confetti. */
export const seeded = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Wordmark colour at a column: G blue, D red, E yellow. */
const letterColor = (column: number): Hex => (column < 8 ? G.blue : column < 15 ? G.red : G.yellow);

/**
 * - `large`: the 28×13 mark with the wordmark beside it (72+ columns).
 * - `beside`: the 14×7 mark with the wordmark beside it (46–71 columns).
 * - `classic`: the wordmark alone (no 256-colour or truecolor support).
 * - `text`: one line (no Unicode, or very narrow).
 */
export type IntroKind = 'large' | 'beside' | 'classic' | 'text';

export interface IntroLayout {
	kind: IntroKind;
	rows: number;
	art: LogoArt | null;
	wordmark: { x: number; y: number } | null;
	/** The title row; the tagline goes under it, and the byline under that when `split`. */
	title: { x: number; y: number; split: boolean };
}

export const introLayout = (
	columns: number,
	unicode: boolean,
	depth: LogoDepth = 'plain'
): IntroLayout => {
	const art =
		depth === 'plain' || !unicode
			? null
			: columns >= 72
				? LOGO_LARGE
				: columns >= 46
					? LOGO_SMALL
					: null;
	if (art === LOGO_LARGE) {
		const x = 2 + art.columns + 5;
		return {
			kind: 'large',
			rows: art.rows,
			art,
			wordmark: { x, y: 2 },
			title: { x, y: 8, split: false }
		};
	}
	if (art) {
		const x = 2 + art.columns + 3;
		const split = columns < x + widthOf(`${TAGLINE} · ${BYLINE}`) + 1;
		return {
			kind: 'beside',
			rows: art.rows + (split ? 2 : 1),
			art,
			wordmark: { x, y: 0 },
			title: { x, y: 5, split }
		};
	}
	if (unicode && columns >= WORDMARK_WIDTH + 4) {
		const split = columns < 2 + widthOf(`${TAGLINE} · ${BYLINE}`) + 1;
		return {
			kind: 'classic',
			rows: split ? 10 : 9,
			art: null,
			wordmark: { x: 2, y: 1 },
			title: { x: 3, y: 7, split }
		};
	}
	return {
		kind: 'text',
		rows: 3,
		art: null,
		wordmark: null,
		title: { x: 2, y: 1, split: false }
	};
};

/** The wordmark sweeping in from the left, with a white shimmer band while it moves. */
const drawWordmark = (
	frame: Frame,
	x0: number,
	y0: number,
	time: number,
	start: number,
	done: boolean
) => {
	const reveal = done ? 1 : easeOut(clamp((time - start) / 420));
	const visible = Math.ceil(reveal * WORDMARK_WIDTH);
	const band = ((time - start - 100) / 520) * (WORDMARK_WIDTH + 8) - 4;
	WORDMARK.forEach((line, row) => {
		[...line].forEach((char, column) => {
			if (column >= visible || char === ' ' || x0 + column >= frame.rect.columns) return;
			const shine = !done && Math.abs(column - band) < 1.5;
			text(frame, x0 + column, y0 + row, char, {
				fg: shine ? ('#ffffff' as Hex) : letterColor(column)
			});
		});
	});
};

/** "Google Developer Experts", then "Contributions CLI · by Ahmad Awais" typed out. */
const drawTitle = (
	frame: Frame,
	at: { x: number; y: number; split: boolean },
	time: number,
	start: number,
	done: boolean,
	unicode: boolean
) => {
	if (!done && time < start) return;
	// The title's words take the four colours' first letters.
	let x = at.x;
	TITLE.split(' ').forEach((word, i) => {
		x = text(frame, x, at.y, word[0], { fg: GOOGLE[i % 4], bold: true });
		x = text(frame, x, at.y, `${word.slice(1)} `, {
			fg: G.bright,
			bold: true
		});
	});
	const tail = at.split ? BYLINE : ` ${glyph(unicode).dot} ${BYLINE}`;
	const full = TAGLINE + tail;
	const typed = done ? full.length : Math.floor(clamp((time - start - 100) / 320) * full.length);
	if (typed <= 0) return;
	const head = full.slice(0, Math.min(typed, TAGLINE.length));
	const rest = typed > TAGLINE.length ? full.slice(TAGLINE.length, typed) : '';
	let end = text(frame, at.x, at.y + 1, head, { fg: G.fg });
	if (at.split && rest) end = text(frame, at.x, at.y + 2, rest, { fg: G.muted });
	else end = text(frame, end, at.y + 1, rest, { fg: G.muted });
	if (!done && typed < full.length) {
		text(frame, end, at.split && rest ? at.y + 2 : at.y + 1, unicode ? '▌' : '_', { fg: G.blue });
	}
};

/** Draw the intro at `time` ms. At INTRO_MS it draws the frame that stays on screen. */
export const drawIntro = (
	frame: Frame,
	time: number,
	unicode: boolean,
	depth: LogoDepth = 'plain'
) => {
	const layout = introLayout(frame.rect.columns, unicode, depth);
	const done = time >= INTRO_MS;

	if (layout.art) {
		drawLogo(frame, 2, 0, layout.art, done ? LOGO_DONE : logoLook(time, 0, 800), depth);
		drawWordmark(frame, layout.wordmark!.x, layout.wordmark!.y, time, 250, done);
		drawTitle(frame, layout.title, time, 500, done, unicode);
		return;
	}
	if (layout.kind === 'classic') {
		drawWordmark(frame, layout.wordmark!.x, layout.wordmark!.y, time, 0, done);
		drawTitle(frame, layout.title, time, 350, done, unicode);
		return;
	}

	// One line: GDE in three colours, then the tagline.
	const shown = done ? 3 : Math.ceil(clamp(time / 400) * 3);
	[...'GDE'.slice(0, shown)].forEach((char, i) =>
		text(frame, 2 + i, 1, char, { fg: GOOGLE[i], bold: true })
	);
	const line = `${TAGLINE} ${glyph(unicode).dot} ${BYLINE}`;
	const typed = done ? line.length : Math.floor(clamp((time - 300) / 500) * line.length);
	if (typed > 0)
		text(frame, 6, 1, line.slice(0, Math.max(0, Math.min(typed, frame.rect.columns - 7))), {
			fg: G.muted
		});
};

export const introScene = (
	columns: number,
	unicode: boolean,
	depth: LogoDepth = 'plain'
): Scene => ({
	rows: introLayout(columns, unicode, depth).rows,
	duration: INTRO_MS,
	interruptExits: true,
	draw: (frame, time) => drawIntro(frame, time, unicode, depth)
});

/** Confetti in the four colours falls, then settles into a row above the message. */
export const drawShower = (frame: Frame, time: number, message: string, unicode: boolean) => {
	const g = glyph(unicode);
	const done = time >= SHOWER_MS;
	const width = Math.min(frame.rect.columns, Math.max(30, widthOf(message) + 8));

	if (!done) {
		const random = seeded(7);
		for (let i = 0; i < 26; i++) {
			const x = Math.floor(random() * width);
			const delay = random() * 600;
			const speed = 70 + random() * 60;
			const y = Math.floor((time - delay) / speed);
			if (time < delay || y > 1) continue;
			text(frame, x, y, y === 0 ? g.dot : g.sparkles[i % 3 === 0 ? 4 : 2], { fg: GOOGLE[i % 4] });
		}
	}

	// The settled row fills in from the left: one dot per colour, repeating.
	const fill = done ? width : Math.floor(clamp((time - 300) / 700) * width);
	for (let x = 2; x < fill - 1; x += 2) {
		text(frame, x, 1, g.bullet, {
			fg: mix(GOOGLE[(x / 2) % 4], G.canvas, 0.1)
		});
	}

	if (done || time > 250) {
		const x = text(frame, 2, 2, `${g.check} `, { fg: G.green, bold: true });
		text(frame, x, 2, message, { fg: G.bright, bold: true });
	}
};

export const showerScene = (message: string, unicode: boolean): Scene => ({
	rows: 3,
	duration: SHOWER_MS,
	draw: (frame, time) => drawShower(frame, time, message, unicode)
});
