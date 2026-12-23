import { defaultTheme, type StyleInput, type Theme } from 'tui';
import type { ActivityType } from '../lib/schema.js';

/** A #rrggbb colour, as tui styles take it. */
export type Hex = `#${string}`;

/** Google's four brand colours on a dark, neutral canvas. */
export const G = {
	canvas: '#0f1115',
	raised: '#171a21',
	overlay: '#22262f',
	border: '#343a46',
	fg: '#d7dbe2',
	bright: '#f5f7fa',
	muted: '#8b93a1',
	blue: '#4285F4',
	red: '#EA4335',
	yellow: '#FBBC04',
	green: '#34A853',
	blueLight: '#8ab4f8',
	accent: '#1a73e8',
	purple: '#a78bfa',
	teal: '#24c1e0'
} as const;

/** The four brand colours, in logo order. */
export const GOOGLE: Hex[] = [G.blue, G.red, G.yellow, G.green];

/** The tui theme the prompts and screens draw with. */
export const theme: Theme = {
	...defaultTheme,
	primary: { fg: G.blue, bold: true },
	success: { fg: G.green, bold: true },
	destructive: { fg: G.red, bold: true },
	muted: { fg: G.muted },
	highlight: { bg: G.accent, fg: '#ffffff' },
	selected: { fg: G.blue, bold: true },
	border: { fg: G.border },
	heading: { fg: G.bright, bold: true },
	link: { fg: G.blueLight, underline: true },
	code: { fg: G.yellow },
	match: { fg: G.yellow, bold: true }
};

/** Surfaces for full-screen views. */
export const surface: Record<'background' | 'raised' | 'overlay', StyleInput> = {
	background: { bg: G.canvas, fg: G.fg },
	raised: { bg: G.raised, fg: G.fg },
	overlay: { bg: G.overlay, fg: G.bright }
};

export interface TypeMeta {
	/** Emoji badge. */
	icon: string;
	/** Three-letter badge for terminals without Unicode. */
	ascii: string;
	/** Short human label. */
	label: string;
	color: Hex;
}

const TYPE_META: Record<ActivityType, TypeMeta> = {
	'content-creation': {
		icon: '📝',
		ascii: 'CNT',
		label: 'Content',
		color: G.blue
	},
	'public-speaking': {
		icon: '🎤',
		ascii: 'SPK',
		label: 'Speaking',
		color: G.red
	},
	workshop: { icon: '🧪', ascii: 'WRK', label: 'Workshop', color: G.yellow },
	mentoring: { icon: '🎓', ascii: 'MNT', label: 'Mentoring', color: G.green },
	'product-feedback-given': {
		icon: '💬',
		ascii: 'FDB',
		label: 'Feedback',
		color: G.purple
	},
	'interaction-with-googlers': {
		icon: '👋',
		ascii: 'GGL',
		label: 'Googlers',
		color: G.teal
	},
	stories: { icon: '📖', ascii: 'STR', label: 'Story', color: G.blueLight },
	'github-repository': {
		icon: '📦',
		ascii: 'GIT',
		label: 'GitHub',
		color: G.fg
	},
	'youtube-video': { icon: '📺', ascii: 'YT', label: 'YouTube', color: G.red }
};

export const typeMeta = (type: string): TypeMeta =>
	TYPE_META[type as ActivityType] ?? {
		icon: '•',
		ascii: '???',
		label: type || 'Unknown',
		color: G.muted
	};

/** A type's badge: its emoji, or its three letters in brackets without Unicode. */
export const badge = (type: string, unicode: boolean) => {
	const meta = typeMeta(type);
	return unicode ? meta.icon : `[${meta.ascii}]`;
};

/** Characters with ASCII fallbacks. */
export const glyph = (unicode: boolean) => ({
	dot: unicode ? '·' : '-',
	bullet: unicode ? '●' : '*',
	sparkles: unicode ? ['·', '•', '●', '◆', '✦', '✧', '⋆'] : ['.', '+', '*', 'o', '*', '+', '.'],
	check: unicode ? '✔' : 'v',
	cross: unicode ? '✖' : 'x',
	pointer: unicode ? '›' : '>',
	lock: unicode ? '🔒' : '[p]',
	bar: unicode ? '█' : '#',
	barEmpty: unicode ? '░' : '.',
	boxOn: unicode ? '◉' : '[x]',
	boxOff: unicode ? '○' : '[ ]',
	spinner: unicode ? ['◐', '◓', '◑', '◒'] : ['-', '\\', '|', '/']
});

/** The spinner colour at `time`: it walks through the four brand colours. */
export const spinColor = (time: number): Hex => GOOGLE[Math.floor(time / 220) % GOOGLE.length];

const rgb = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));

/** Mix two #rrggbb colours: 0 is `from`, 1 is `to`. */
export const mix = (from: string, to: string, amount: number): Hex => {
	const a = rgb(from);
	const b = rgb(to);
	const t = Math.min(1, Math.max(0, amount));
	return `#${a
		.map((v, i) =>
			Math.round(v + (b[i] - v) * t)
				.toString(16)
				.padStart(2, '0')
		)
		.join('')}`;
};
