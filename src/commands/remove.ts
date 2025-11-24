import * as clack from '@clack/prompts';
import chalk from 'chalk';
import ora from 'ora';
import { banner } from '../utils/banner.js';
import type { RemoveOptions } from '../types.js';

export const remove = async (options: RemoveOptions) => {
	const isInteractive = options.interactive !== false;

	if (isInteractive) {
		banner();
		clack.intro(chalk.hex('#4285F4')('REMOVE GDE CONTRIBUTION'));
		clack.log.warn(
			'Note: The Advocu API does not currently support listing or deleting activity drafts via API.'
		);
		clack.log.info('Please visit https://advocu.com to manage your contributions.');
		clack.outro(chalk.yellow('Visit Advocu to remove contributions'));
	} else {
		console.log(
			chalk.yellow(
				'Note: The Advocu API does not currently support deleting activity drafts via API.'
			)
		);
		console.log(chalk.yellow('Please visit https://advocu.com to manage your contributions.'));
	}
};
