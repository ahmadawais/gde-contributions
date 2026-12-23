/**
 * Inline prompts and status lines for the rich UI, drawn below the cursor.
 *
 * Only rich runs (see `canAnimate`) use these. Plain runs keep 0.1.0's prompts and output.
 */
import chalk from 'chalk';
import { matchesShortcut, runApp, text as draw } from 'tui';
import * as prompt from 'tui/prompt';
import { G, GOOGLE, glyph, spinColor, theme } from './palette.js';
import { supportsUnicode } from './motion.js';
import { terminalInput } from './stdin.js';

const unicode = () => supportsUnicode();

/** A section heading: four dots in the Google colours, then the title. */
export const heading = (title: string) => {
	const dots = unicode() ? GOOGLE.map((color) => chalk.hex(color)('●')).join('') : '*';
	process.stdout.write(`\n${dots} ${chalk.bold(title)}\n\n`);
};

export const info = (message: string) => {
	process.stdout.write(`${chalk.hex(G.blue)(unicode() ? 'ℹ' : 'i')} ${message}\n`);
};

export const warn = (message: string) => {
	process.stdout.write(`${chalk.hex(G.yellow)(unicode() ? '▲' : '!')} ${message}\n`);
};

/** Ask a yes/no question. Null when cancelled. */
export const confirm = (message: string, initialValue = true) =>
	prompt.confirm({
		message,
		defaultValue: initialValue,
		theme,
		input: terminalInput()
	});

export interface Spinner {
	update(message: string): void;
	succeed(message: string): void;
	fail(message: string): void;
	stop(): void;
}

/** Work in progress on stderr: a spinner that walks through the four colours. */
export const spinner = (message: string): Spinner => {
	const g = glyph(unicode());
	let label = message;
	let ended = false;
	let result: { ok: boolean; message: string } | null = null;
	const app = runApp({
		rows: 1,
		fps: 12,
		theme,
		output: process.stderr,
		input: terminalInput(),
		view: (frame) => {
			if (result) {
				if (result.message) {
					const x = draw(
						frame,
						0,
						0,
						result.ok ? g.check : g.cross,
						result.ok ? frame.theme.success : frame.theme.destructive
					);
					draw(frame, x + 1, 0, result.message);
				}
				return;
			}
			const step = Math.floor(frame.time / 110) % g.spinner.length;
			const x = draw(frame, 0, 0, g.spinner[step], {
				fg: spinColor(frame.time),
				bold: true
			});
			draw(frame, x + 1, 0, label);
		},
		keys: (key) => {
			if (matchesShortcut(key, 'ctrl+c')) app.exit(130);
			return true;
		}
	});
	const end = (ok: boolean, ending: string) => {
		if (ended) return;
		ended = true;
		result = { ok, message: ending };
		app.redraw();
		app.stop();
	};
	return {
		update: (next) => {
			label = next;
			app.redraw();
		},
		succeed: (ending) => end(true, ending),
		fail: (ending) => end(false, ending),
		stop: () => end(true, '')
	};
};
