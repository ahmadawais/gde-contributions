import Conf from 'conf';
import open from 'open';
import * as clack from '@clack/prompts';
import chalk from 'chalk';

const config = new Conf({ projectName: 'gde-contributions' });

export const getToken = async (): Promise<string> => {
	let token = config.get('AdvocuAccessToken') as string | undefined;

	if (!token) {
		clack.intro(chalk.hex('#36BB09')('ONE TIME SETUP'));
		clack.log.info(
			'First time running this CLI. We need your Advocu access token to authenticate you.'
		);
		clack.log.step(
			`Get your token from: ${chalk.cyan('https://app.advocu.com/settings/integrations/personal-api')}`
		);
		clack.log.step('Under "API Token", generate your token and copy it');

		const shouldOpen = await clack.confirm({
			message: 'Open Advocu settings to get your token?'
		});

		if (clack.isCancel(shouldOpen)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		if (shouldOpen) {
			await open('https://app.advocu.com/settings/integrations/personal-api');
		}

		const tokenInput = await clack.password({
			message: `Enter your Advocu access token`
		});

		if (clack.isCancel(tokenInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		token = tokenInput as string;
		config.set('AdvocuAccessToken', token);
	}

	return token;
};
