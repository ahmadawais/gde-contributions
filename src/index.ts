import { Command } from 'commander';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { banner } from './utils/banner.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageJson = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf-8'));

const program = new Command();

program
	.name('gde-contributions')
	.description('Log your GDE Contributions to Advocu with the ease of a command line CLI')
	.version(packageJson.version, '-v, --version', 'output the version number')
	.helpOption('-h, --help', 'display help for command');

program
	.command('add')
	.alias('a')
	.description('Add a new GDE contribution (interactive by default)')
	.option(
		'-t, --type <type>',
		'activity type (content-creation, public-speaking, workshop, mentoring, product-feedback-given, interaction-with-googlers, stories)'
	)
	.option('-T, --title <title>', 'contribution title')
	.option('-D, --description <description>', 'contribution description')
	.option('-d, --date <date>', 'contribution date (YYYY-MM-DD)', new Date().toISOString().split('T')[0])
	.option('-u, --url <url>', 'contribution URL')
	.option('-c, --content-type <contentType>', 'content type (for content-creation)')
	.option('-e, --event-format <eventFormat>', 'event format (Virtual, In-Person, Hybrid)')
	.option('-C, --country <country>', 'country (for in-person/hybrid events)')
	.option('-Y, --city <city>', 'city (for in-person/hybrid events)')
	.option('-i, --in-person-attendees <number>', 'in-person attendees', parseInt)
	.option('-a, --attendees <number>', 'total attendees', parseInt)
	.option('-r, --readers <number>', 'number of readers', parseInt)
	.option('-s, --time-spent <number>', 'time spent in minutes', parseInt)
	.option('-p, --product-description <description>', 'product description')
	.option('-f, --format <format>', 'interaction format')
	.option('-I, --interaction-type <type>', 'interaction type')
	.option('-w, --why-is-significant <text>', 'why is it significant')
	.option('-S, --significance-type <type>', 'significance type')
	.option('-m, --impact <number>', 'impact metric', parseInt)
	.option('-x, --no-interactive', 'disable interactive mode')
	.action(async (options) => {
		const { add } = await import('./commands/add.js');
		await add(options);
	});

program
	.command('remove')
	.alias('r')
	.description('Remove a contribution')
	.option('-i, --id <id>', 'contribution ID to remove')
	.option('-x, --no-interactive', 'disable interactive mode')
	.action(async (options) => {
		const { remove } = await import('./commands/remove.js');
		await remove(options);
	});

program
	.command('login')
	.alias('l')
	.description('Login to Advocu (set or update your access token)')
	.action(async () => {
		const { login } = await import('./commands/login.js');
		await login();
	});

program
	.command('logout')
	.description('Logout from Advocu (remove your saved token)')
	.action(async () => {
		const { logout } = await import('./commands/logout.js');
		await logout();
	});

program
	.command('config')
	.alias('c')
	.description('Open the config file')
	.action(async () => {
		const { configCmd } = await import('./commands/config.js');
		await configCmd();
	});

if (process.argv.length === 2) {
	banner();
	program.help();
}

program.parse();
