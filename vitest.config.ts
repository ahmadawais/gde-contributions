import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		globals: true,
		environment: 'node',
		// Unicode and colour detection read TERM; pin it so results do not depend on the shell.
		env: { TERM: 'xterm-256color' }
	}
});
