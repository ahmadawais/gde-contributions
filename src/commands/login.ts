import * as clack from '@clack/prompts';
import chalk from 'chalk';
import { createClient } from '../lib/api.js';
import { banner } from '../lib/banner.js';
import { guard } from '../lib/prompts.js';
import { config, TOKEN_KEY } from '../lib/store.js';
import { askToken } from '../lib/token.js';

export const login = async () => {
	banner();
	clack.intro(chalk.hex('#4285F4')('LOGIN TO ADVOCU'));

	if (config.get(TOKEN_KEY)) {
		const replace = guard(await clack.confirm({ message: 'You are already logged in. Replace your token?' }));
		if (!replace) {
			clack.outro('Kept your current token.');
			return;
		}
	}

	const token = await askToken();
	const spinner = clack.spinner();
	spinner.start('Checking the token with Advocu');
	try {
		const client = await createClient({ token });
		await client.listActivities({ size: 1 });
		spinner.stop('Token works.');
		clack.outro(chalk.green('Logged in.'));
	} catch (e) {
		spinner.stop('Advocu did not accept the token.');
		config.delete(TOKEN_KEY);
		throw e;
	}
};
