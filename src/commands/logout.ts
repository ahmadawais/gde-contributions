import * as clack from '@clack/prompts';
import chalk from 'chalk';
import { banner } from '../lib/banner.js';
import { config, TOKEN_KEY } from '../lib/store.js';

export const logout = async () => {
	banner();
	clack.intro(chalk.hex('#EA4335')('LOGOUT FROM ADVOCU'));

	const existingToken = config.get(TOKEN_KEY) as string | undefined;

	if (!existingToken) {
		clack.log.warn('You are not logged in.');
		clack.outro('Nothing to do.');
		process.exit(0);
	}

	const shouldLogout = await clack.confirm({
		message: 'Are you sure you want to logout? This will remove your saved token.'
	});

	if (clack.isCancel(shouldLogout) || !shouldLogout) {
		clack.cancel('Logout cancelled.');
		process.exit(0);
	}

	config.delete(TOKEN_KEY);
	clack.outro(chalk.green('Successfully logged out!'));
};
