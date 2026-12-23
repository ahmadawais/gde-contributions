import { copyFileSync } from 'node:fs';
import { defineConfig } from 'tsup';

export default defineConfig({
	entry: ['src/index.ts'],
	format: ['esm'],
	dts: true,
	// The full-screen views (form, list browser, batch progress, stats) load in their own chunks.
	splitting: true,
	clean: true,
	sourcemap: true,
	minify: false,
	shims: true,
	target: 'node20',
	// tui is bundled (it is a devDependency): its runtime is plain JS that runs on Node.js 20+,
	// while the package itself declares node >=24 for its native compiler. Its Apache-2.0
	// license ships as dist/tui.LICENSE.
	noExternal: ['tui'],
	onSuccess: async () => {
		copyFileSync('node_modules/tui/LICENSE', 'dist/tui.LICENSE');
	},
	banner: {
		js: '#!/usr/bin/env node'
	}
});
