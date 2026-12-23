/**
 * `gdec batch` in a terminal: a row per draft whose spinner turns into ✔ or ✖, an overall
 * progress bar and an ETA, drawn inline with tui while the requests run.
 */
import { drawMeter, type Frame, matchesShortcut, runApp, text, truncate, widthOf } from 'tui';
import { badge, G, glyph, spinColor, theme, typeMeta } from './palette.js';
import { terminalInput } from './stdin.js';

export type RowStatus = 'queued' | 'sending' | 'created' | 'failed';

export interface ProgressItem {
	/** 0-based position in the file, as the plan and results show it. */
	index: number;
	type: string;
	title: string;
}

export interface ProgressRow extends ProgressItem {
	status: RowStatus;
	id?: string;
	error?: string;
}

/** What the batch reports while it works. */
export type ProgressEvent =
	| { kind: 'sending'; index: number }
	| { kind: 'created'; index: number; id: string }
	| { kind: 'failed'; index: number; error: string };

/** Item rows shown at once. */
export const WINDOW = 8;

const finished = (status: RowStatus) => status === 'created' || status === 'failed';

/** The progress state, kept apart from drawing so tests can feed it events. */
export const createProgress = (items: ProgressItem[], clock: () => number = Date.now) => {
	const rows: ProgressRow[] = items.map((item) => ({
		...item,
		status: 'queued'
	}));
	const byIndex = new Map(rows.map((row) => [row.index, row]));
	let startedAt: number | null = null;
	let endedAt: number | null = null;
	let stopped = false;

	return {
		rows,
		apply(event: ProgressEvent) {
			if (startedAt === null) startedAt = clock();
			const row = byIndex.get(event.index);
			if (!row) return;
			if (event.kind === 'sending') row.status = 'sending';
			else if (event.kind === 'created') {
				row.status = 'created';
				row.id = event.id;
			} else {
				row.status = 'failed';
				row.error = event.error;
			}
		},
		finish() {
			endedAt = clock();
		},
		/** The run stopped early (for example on a bad token). */
		stop() {
			stopped = true;
			endedAt = clock();
		},
		get stopped() {
			return stopped;
		},
		done: () => rows.filter((row) => finished(row.status)).length,
		failed: () => rows.filter((row) => row.status === 'failed').length,
		/** Milliseconds since the first request, frozen once finished. */
		elapsed: () => (startedAt === null ? 0 : (endedAt ?? clock()) - startedAt),
		/** Estimated milliseconds left, or null before anything has finished. */
		eta() {
			const done = this.done();
			if (done === 0 || endedAt !== null) return null;
			return (this.elapsed() / done) * (rows.length - done);
		},
		get ended() {
			return endedAt !== null;
		},
		/** The rows in view: all of them when they fit, else a window that follows the work. */
		window(size = WINDOW): ProgressRow[] {
			if (rows.length <= size) return rows;
			const active = rows.findIndex((row) => !finished(row.status));
			const anchor = active === -1 ? rows.length - size : active - 2;
			const start = Math.max(0, Math.min(rows.length - size, anchor));
			return rows.slice(start, start + size);
		}
	};
};

export type Progress = ReturnType<typeof createProgress>;

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** Draw the progress view: a header with the bar, then the item rows. */
export const drawProgress = (frame: Frame, progress: Progress, unicode: boolean) => {
	const g = glyph(unicode);
	const { columns } = frame.rect;
	const total = progress.rows.length;
	const done = progress.done();
	const failed = progress.failed();
	const spin = g.spinner[Math.floor(frame.time / 110) % g.spinner.length];

	let x: number;
	if (!progress.ended) {
		x = text(frame, 0, 0, spin, { fg: spinColor(frame.time), bold: true });
		x = text(frame, x + 1, 0, `Creating ${total} draft${total === 1 ? '' : 's'}`, { bold: true });
	} else if (progress.stopped) {
		x = text(frame, 0, 0, g.cross, theme.destructive);
		x = text(frame, x + 1, 0, 'Stopped', { bold: true });
	} else {
		const ok = failed === 0;
		x = text(frame, 0, 0, ok ? g.check : g.cross, ok ? theme.success : theme.destructive);
		x = text(
			frame,
			x + 1,
			0,
			`Created ${done - failed} of ${total} in ${seconds(progress.elapsed())}`,
			{ bold: true }
		);
	}
	const share = total === 0 ? 1 : done / total;
	const barWidth = Math.max(0, Math.min(24, columns - x - 26));
	if (barWidth >= 6) {
		drawMeter(frame, { x: x + 2, y: 0, columns: barWidth, rows: 1 }, share, {
			style: { fg: failed > 0 ? G.red : G.green },
			track: { fg: G.border }
		});
		x += barWidth + 2;
	}
	const eta = progress.eta();
	const numbers = `${Math.floor(share * 100)}% ${done}/${total}${eta !== null ? ` ${g.dot} ETA ${Math.ceil(eta / 1000)}s` : ''}`;
	text(frame, x + 1, 0, truncate(numbers, Math.max(0, columns - x - 1)), {
		fg: G.muted
	});

	progress.window().forEach((row, i) => {
		const y = 1 + i;
		const mark =
			row.status === 'queued'
				? { char: g.dot, style: { fg: G.muted } }
				: row.status === 'sending'
					? {
							char: spin,
							style: { fg: spinColor(frame.time), bold: true }
						}
					: row.status === 'failed'
						? { char: g.cross, style: { fg: G.red, bold: true } }
						: { char: g.check, style: { fg: G.green, bold: true } };
		let rx = text(frame, 2, y, mark.char, mark.style);
		rx = text(frame, rx + 1, y, `#${String(row.index).padEnd(3)}`, {
			fg: G.muted
		});
		// The type column narrows with the terminal; under 60 columns only the badge is left.
		const meta = typeMeta(row.type);
		rx = text(frame, rx + 1, y, badge(row.type, unicode), { fg: meta.color });
		if (columns >= 80) {
			const name = truncate(row.type, 25);
			rx = text(frame, rx + 1, y, name + ' '.repeat(Math.max(0, 25 - widthOf(name))), {
				fg: meta.color
			});
		}
		const detail = row.error ? ` ${row.error}` : row.id ? ` (${row.id})` : '';
		const room = Math.max(0, columns - rx - 2);
		const titleRoom = Math.max(4, room - Math.min(widthOf(detail), Math.floor(room / 2)));
		rx = text(frame, rx + 1, y, truncate(row.title, titleRoom), {
			fg: row.status === 'queued' ? G.muted : G.bright
		});
		if (detail)
			text(frame, rx, y, truncate(detail, Math.max(0, columns - rx)), {
				fg: row.error ? G.red : G.muted
			});
	});
};

/**
 * Run the batch with the progress view drawn below the cursor. The view's last frame stays on
 * screen. Returns what `run` returns, and rethrows what it throws after the terminal is restored.
 */
export const withBatchProgress = async <T>(
	items: ProgressItem[],
	unicode: boolean,
	run: (onProgress: (event: ProgressEvent) => void) => Promise<T>
): Promise<{ result: T; progress: Progress }> => {
	const progress = createProgress(items);
	let app: ReturnType<typeof runApp> | null = null;
	try {
		app = runApp({
			rows: 1 + Math.min(items.length, WINDOW),
			fps: 12,
			theme,
			output: process.stdout,
			input: terminalInput(),
			view: (frame) => drawProgress(frame, progress, unicode),
			keys: (key) => {
				if (matchesShortcut(key, 'ctrl+c')) app?.exit(130);
				return true;
			}
		});
	} catch {
		app = null;
	}

	const settle = () => {
		try {
			app?.redraw();
			app?.stop();
		} catch {
			// The work matters more than the view.
		}
	};

	try {
		const result = await run((event) => {
			progress.apply(event);
			app?.redraw();
		});
		progress.finish();
		settle();
		return { result, progress };
	} catch (error) {
		progress.stop();
		settle();
		throw error;
	}
};
