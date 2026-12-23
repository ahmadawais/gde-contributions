import open from 'open';
import * as clack from '@clack/prompts';
import chalk from 'chalk';
import { config, TOKEN_KEY } from './store.js';

export const TOKEN_URL = 'https://app.advocu.com/settings/integrations/personal-api';

/** Token from env (for CI) or the saved config. */
export const readToken = (): string | undefined =>
	process.env.ADVOCU_TOKEN || process.env.GDE_TOKEN || (config.get(TOKEN_KEY) as string | undefined);

export const askToken = async (): Promise<string> => {
	clack.log.step(`Get your token from: ${chalk.cyan(TOKEN_URL)}`);
	clack.log.step('Under "API Token", generate your token and copy it.');

	const shouldOpen = await clack.confirm({ message: 'Open Advocu settings to get your token?' });
	if (clack.isCancel(shouldOpen)) {
		clack.cancel('Cancelled.');
		process.exit(0);
	}
	if (shouldOpen) await open(TOKEN_URL);

	const input = await clack.password({
		message: 'Paste your Advocu access token',
		validate: (v) => (!v || !v.trim() ? 'Token cannot be empty.' : undefined)
	});
	if (clack.isCancel(input)) {
		clack.cancel('Cancelled.');
		process.exit(0);
	}
	const token = String(input).trim();
	config.set(TOKEN_KEY, token);
	return token;
};

export const getToken = async (): Promise<string> => {
	const token = readToken();
	if (token) return token;

	if (!process.stdin.isTTY) {
		throw new Error('No Advocu token. Run `gdec login` or set ADVOCU_TOKEN.');
	}
	clack.intro(chalk.hex('#36BB09')('ONE TIME SETUP'));
	clack.log.info('We need your Advocu access token to talk to the API.');
	return askToken();
};
