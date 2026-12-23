/**
 * `gdec stats`: a year-in-review panel. The same rows are printed plainly, or drawn with tui and
 * revealed with bars that grow and numbers that count up.
 */
import chalk from 'chalk';
import { drawBox, easeOut, type Frame, text, truncate, widthOf } from 'tui';
import { compact, MONTHS, type Stats } from '../lib/stats.js';
import { LOGO_SMALL } from './logo-art.js';
import { drawLogo, LOGO_DONE, type LogoDepth, logoLook } from './logo.js';
import { badge, G, glyph, GOOGLE, type Hex, typeMeta } from './palette.js';
import type { Scene } from './play.js';

export interface Segment {
	text?: string;
	/** A number that counts up during the reveal. */
	count?: number;
	/** A bar that grows during the reveal. */
	bar?: { value: number; max: number; width: number };
	/** Monthly counts drawn as a sparkline. */
	spark?: number[];
	color?: Hex;
	bold?: boolean;
	/** Pad the segment to this many columns. */
	pad?: number;
}

export type Row = Segment[];

export const BAR_WIDTH = 20;
export const STATS_MS = 900;

const SPARK = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
const SPARK_ASCII = ['_', '.', '-', '=', '#'];

/** A sparkline as text, one character per value. */
export const sparkline = (values: number[], unicode: boolean): string => {
	const ticks = unicode ? SPARK : SPARK_ASCII;
	const peak = Math.max(0, ...values);
	return values
		.map((value) =>
			peak === 0 ? ticks[0] : ticks[Math.round((value / peak) * (ticks.length - 1))]
		)
		.join('');
};

const barText = (bar: NonNullable<Segment['bar']>, progress: number, unicode: boolean) => {
	const full =
		bar.max > 0
			? Math.max(bar.value > 0 ? 1 : 0, Math.round((bar.value / bar.max) * bar.width))
			: 0;
	return glyph(unicode).bar.repeat(Math.round(full * progress));
};

/** Columns before the bar on a type or year row: icon or indent, label, count. */
export const barOffset = (unicode: boolean) => (unicode ? 36 : 39);

const REACH_LABELS: [keyof Stats['year']['reach'], string][] = [
	['readers', 'readers'],
	['attendees', 'attendees'],
	['views', 'views'],
	['stars', 'stars'],
	['impact', 'impact']
];

/** The panel's rows (no border). Bars are `barWidth` long, so a narrow panel shrinks them. */
export const statsRows = (stats: Stats, unicode: boolean, barWidth = BAR_WIDTH): Row[] => {
	const g = glyph(unicode);
	const { year } = stats;
	const rows: Row[] = [];
	const label = (value: string, pad = 27): Segment => ({
		text: value,
		pad,
		color: G.fg
	});

	rows.push([
		{ count: year.total, color: G.bright, bold: true },
		{
			text: ` activit${year.total === 1 ? 'y' : 'ies'} in ${year.year}`,
			color: G.bright,
			bold: true
		},
		{
			text: ` ${g.dot} ${stats.total} all time ${g.dot} ${stats.private} private`,
			color: G.muted
		}
	]);
	rows.push([]);

	if (year.busiestMonth) {
		rows.push([
			{ text: 'Busiest month', pad: 16, color: G.muted },
			{
				text: `${year.busiestMonth.month} (${year.busiestMonth.count})`,
				color: G.green,
				bold: true
			}
		]);
	}
	if (year.reach.total > 0) {
		// The three biggest parts, so the row fits beside the mark.
		const parts = REACH_LABELS.filter(([key]) => year.reach[key] > 0)
			.sort((a, b) => year.reach[b[0]] - year.reach[a[0]])
			.slice(0, 3)
			.map(([key, name]) => `${compact(year.reach[key])} ${name}`)
			.join(` ${g.dot} `);
		rows.push([
			{ text: 'Total reach', pad: 16, color: G.muted },
			{ count: year.reach.total, color: G.yellow, bold: true }
		]);
		rows.push([
			{ text: '', pad: 16 },
			{ text: parts, color: G.muted }
		]);
	}
	if (year.latest) {
		const meta = typeMeta(year.latest.type);
		rows.push([
			{ text: 'Latest', pad: 16, color: G.muted },
			{ text: `${year.latest.date}  `, color: G.green },
			{ text: `${badge(year.latest.type, unicode)} `, color: meta.color },
			{ text: year.latest.title, color: G.bright, bold: true }
		]);
	}
	if (year.busiestMonth || year.latest || year.reach.total) rows.push([]);

	if (year.byType.length > 0) {
		rows.push([{ text: `By type in ${year.year}`, color: G.blue, bold: true }]);
		const peak = Math.max(...year.byType.map((t) => t.count));
		for (const { type, count } of year.byType) {
			const meta = typeMeta(type);
			rows.push([
				{ text: `  ${badge(type, unicode)} `, color: meta.color },
				label(type),
				{ count, pad: 4, color: G.bright, bold: true },
				{
					bar: { value: count, max: peak, width: barWidth },
					color: meta.color
				}
			]);
		}
		rows.push([]);
	}

	if (stats.byYear.length > 0) {
		rows.push([{ text: 'By year', color: G.blue, bold: true }]);
		const peak = Math.max(...stats.byYear.map((y) => y.count));
		stats.byYear.slice(0, 6).forEach(({ year: y, count }, i) => {
			rows.push([
				{ text: '  ', pad: 2 },
				label(String(y), unicode ? 30 : 33),
				{ count, pad: 4, color: G.bright, bold: true },
				{
					bar: { value: count, max: peak, width: barWidth },
					color: y === year.year ? G.yellow : [G.blue, G.red, G.green][i % 3]
				}
			]);
		});
		rows.push([]);
	}

	rows.push([
		{ text: `Per month in ${year.year}  `, color: G.blue, bold: true },
		{ spark: year.byMonth, color: G.green },
		{
			text: `  ${MONTHS[0]}${unicode ? '–' : '-'}${MONTHS[11]}`,
			color: G.muted
		}
	]);

	return rows;
};

const segmentText = (segment: Segment, progress: number, unicode: boolean): string => {
	let value = segment.text ?? '';
	if (segment.count !== undefined)
		value = Math.round(segment.count * progress).toLocaleString('en-US');
	if (segment.bar) value = barText(segment.bar, progress, unicode);
	if (segment.spark) {
		const spark = sparkline(segment.spark, unicode);
		value = spark.slice(0, Math.ceil(spark.length * progress));
	}
	if (segment.pad) value = value + ' '.repeat(Math.max(0, segment.pad - widthOf(value)));
	return value;
};

/** The plain panel: what `gdec stats` prints without the rich UI. */
export const statsLines = (stats: Stats, unicode: boolean): string[] => {
	const g = glyph(unicode);
	return [
		`${chalk.hex(G.blue)('G')}${chalk.hex(G.red)('D')}${chalk.hex(G.yellow)('E')} ${chalk.bold(`${g.dot} Year in review ${stats.year.year}`)}`,
		'',
		...statsRows(stats, unicode).map((row) => {
			const line = row
				.map((segment) => {
					const value = segmentText(segment, 1, unicode);
					const styled = segment.color ? chalk.hex(segment.color)(value) : value;
					return segment.bold ? chalk.bold(styled) : styled;
				})
				.join('');
			return line ? `  ${line}` : '';
		})
	];
};

/** Rows the rich panel needs, border included. */
export const statsHeight = (stats: Stats, unicode: boolean) => statsRows(stats, unicode).length + 4;

/** The panel shows the small mark in its top-right corner when it is this wide. */
export const STATS_LOGO_WIDTH = 84;

/** Draw the panel at `time` ms into its reveal. */
export const drawStats = (
	frame: Frame,
	stats: Stats,
	time: number,
	unicode: boolean,
	depth: LogoDepth = 'plain'
) => {
	const g = glyph(unicode);
	const progress = easeOut(Math.min(1, time / STATS_MS));
	const logo =
		unicode &&
		depth !== 'plain' &&
		frame.rect.columns >= STATS_LOGO_WIDTH &&
		frame.rect.rows >= LOGO_SMALL.rows + 2;
	const width = Math.min(frame.rect.columns, logo ? STATS_LOGO_WIDTH : 76);
	const title = `GDE ${g.dot} ${stats.year.year} in review`;
	const inner = drawBox(
		frame.cells,
		{ x: 0, y: 0, columns: width, rows: frame.rect.rows },
		{
			border: unicode ? 'rounded' : 'ascii',
			title: `${unicode ? '●' : '*'} ${title}`,
			style: frame.styles.style({ fg: G.border }),
			titleStyle: frame.styles.style({ fg: G.bright, bold: true })
		}
	);
	// The title's dot walks through the four colours while the panel fills in.
	text(frame, 2, 0, unicode ? '●' : '*', {
		fg: time < STATS_MS ? GOOGLE[Math.floor(time / 120) % 4] : G.blue,
		bold: true
	});
	if (width >= 12) {
		text(frame, 4, 0, 'G', { fg: G.blue, bold: true });
		text(frame, 5, 0, 'D', { fg: G.red, bold: true });
		text(frame, 6, 0, 'E', { fg: G.yellow, bold: true });
	}

	// The mark sits in the top-right corner; rows beside it stop short of it.
	const logoX = inner.x + inner.columns - LOGO_SMALL.columns - 1;
	if (logo)
		drawLogo(
			frame,
			logoX,
			inner.y,
			LOGO_SMALL,
			time >= STATS_MS ? LOGO_DONE : logoLook(time, 0, STATS_MS * 0.8),
			depth
		);
	const barWidth = Math.max(3, Math.min(BAR_WIDTH, inner.columns - 4 - barOffset(unicode)));
	const rows = statsRows(stats, unicode, barWidth);
	// Rows arrive one after another; every row is complete when the reveal ends.
	const stagger = Math.min(0.5 / Math.max(1, rows.length), 0.04);
	const spread = stagger * rows.length;
	rows.forEach((row, i) => {
		const rowProgress = Math.max(0, Math.min(1, (progress - i * stagger) / (1 - spread)));
		if (rowProgress <= 0) return;
		let x = inner.x + 2;
		const y = inner.y + 1 + i;
		const end = logo && y < inner.y + LOGO_SMALL.rows ? logoX - 1 : inner.x + inner.columns - 1;
		for (const segment of row) {
			const value = truncate(segmentText(segment, rowProgress, unicode), Math.max(0, end - x));
			x = text(frame, x, y, value, {
				fg: segment.color,
				bold: segment.bold
			});
		}
	});
};

export const statsScene = (stats: Stats, unicode: boolean, depth: LogoDepth = 'plain'): Scene => ({
	rows: statsHeight(stats, unicode),
	duration: STATS_MS,
	draw: (frame, time) => drawStats(frame, stats, time, unicode, depth)
});
