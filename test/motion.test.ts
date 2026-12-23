import { describe, expect, it } from 'vitest';
import { canAnimate, motionBlocker, supportsUnicode } from '../src/ui/motion.js';

const tty = { isTTY: true };
const ok = { env: { TERM: 'xterm-256color' }, stdout: tty, stdin: tty };

describe('when the rich UI runs', () => {
	it('runs in an interactive terminal', () => {
		expect(motionBlocker(ok)).toBeNull();
		expect(canAnimate(ok)).toBe(true);
	});

	it.each([
		[{ interactive: false }, 'non-interactive'],
		[{ json: true }, 'json'],
		[{ animation: false }, '--no-animation'],
		[{ env: { GDEC_NO_ANIMATION: '1' } }, 'GDEC_NO_ANIMATION'],
		[{ env: { CI: 'true' } }, 'CI'],
		[{ env: { NO_COLOR: '1' } }, 'NO_COLOR'],
		[{ env: { TERM: 'dumb' } }, 'TERM=dumb'],
		[{ stdout: { isTTY: false } }, 'stdout is not a TTY'],
		[{ stdin: { isTTY: false } }, 'stdin is not a TTY']
	])('never with %o', (over, reason) => {
		expect(motionBlocker({ ...ok, ...over })).toBe(reason);
	});

	it('treats 0 and false as off for env flags', () => {
		expect(canAnimate({ ...ok, env: { GDEC_NO_ANIMATION: '0', CI: 'false' } })).toBe(true);
	});

	it('falls back to ASCII with GDEC_ASCII or a Linux console', () => {
		expect(supportsUnicode({ TERM: 'xterm-256color' }, 'darwin')).toBe(true);
		expect(supportsUnicode({ GDEC_ASCII: '1' }, 'darwin')).toBe(false);
		expect(supportsUnicode({ TERM: 'linux' }, 'linux')).toBe(false);
	});
});
