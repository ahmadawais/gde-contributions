import Conf from 'conf';
import open from 'open';
import * as clack from '@clack/prompts';
import chalk from 'chalk';
import { banner } from '../utils/banner.js';

const config = new Conf({ projectName: 'gde-contributions' });

export const configCmd = async () => {
	banner();
	clack.intro(chalk.hex('#FBBC04')('CONFIGURATION'));

	const configPath = config.path;

	clack.log.info(`Config file location: ${chalk.cyan(configPath)}`);

	const shouldOpen = await clack.confirm({
		message: 'Open config file in default editor?'
	});

	if (clack.isCancel(shouldOpen)) {
		clack.cancel('Operation cancelled.');
		process.exit(0);
	}

	if (shouldOpen) {
		await open(configPath);
		clack.outro(chalk.green('Config file opened!'));
	} else {
		clack.outro('Done.');
	}
};
