import Conf from 'conf';
import open from 'open';
import * as clack from '@clack/prompts';
import chalk from 'chalk';
import { banner } from '../utils/banner.js';

const config = new Conf({ projectName: 'gde-contributions' });

export const login = async () => {
	banner();
	clack.intro(chalk.hex('#4285F4')('LOGIN TO ADVOCU'));

	const existingToken = config.get('AdvocuAccessToken') as string | undefined;

	if (existingToken) {
		const shouldReplace = await clack.confirm({
			message: 'You are already logged in. Do you want to replace your token?'
		});

		if (clack.isCancel(shouldReplace) || !shouldReplace) {
			clack.cancel('Login cancelled.');
			process.exit(0);
		}
	}

	clack.log.info('We need your Advocu access token to authenticate you.');
	clack.log.step(
		`Get your token from: ${chalk.cyan('https://app.advocu.com/settings/integrations/personal-api')}`
	);
	clack.log.step('Under "API Token", generate your token and copy it');

	const shouldOpen = await clack.confirm({
		message: 'Open Advocu settings to get your token?'
	});

	if (clack.isCancel(shouldOpen)) {
		clack.cancel('Login cancelled.');
		process.exit(0);
	}

	if (shouldOpen) {
		await open('https://app.advocu.com/settings/integrations/personal-api');
	}

	const tokenInput = await clack.password({
		message: 'Enter your Advocu access token'
	});

	if (clack.isCancel(tokenInput)) {
		clack.cancel('Login cancelled.');
		process.exit(0);
	}

	const token = tokenInput as string;

	if (!token || token.trim().length === 0) {
		clack.log.error('Token cannot be empty.');
		process.exit(1);
	}

	config.set('AdvocuAccessToken', token);
	clack.outro(chalk.green('Successfully logged in!'));
};
