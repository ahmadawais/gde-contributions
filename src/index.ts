import { Command, Option } from 'commander';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { banner } from './lib/banner.js';
import { DRAFT_TYPES } from './lib/schema.js';
import { red } from './lib/output.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf-8'));

/** Print API and validation errors in red instead of a stack trace. */
const run =
	<A extends unknown[]>(fn: (...args: A) => unknown) =>
	async (...args: A) => {
		try {
			await fn(...args);
		} catch (e) {
			console.error(red(`Error: ${(e as Error).message}`));
			if (process.env.DEBUG) console.error(e);
			process.exit(1);
		}
	};

/** Flags for every activity field. Each command reads only the ones its type has. */
const fieldOptions = (cmd: Command) =>
	cmd
		.option('-T, --title <title>', 'title')
		.option('-D, --description <text>', 'what it was about')
		.option('-d, --date <YYYY-MM-DD>', 'activity date (defaults to today when adding)')
		.option('-u, --url <url>', 'link to the content or event')
		.option('-g, --tags <tags>', 'comma separated tags, see: gdec tags')
		.option('-c, --content-type <type>', 'content-creation: Articles, Books, Code contribution, Demos, Newsletters, Podcasts, Videos; product-feedback-given: Early access program, Product feedback session')
		.option('-r, --readers <n>', 'content-creation: readers or viewers')
		.option('-a, --attendees <n>', 'talks, workshops, mentoring: total attendees')
		.option('-e, --event-format <format>', 'In-Person, Virtual or Hybrid')
		.option('-C, --country <country>', 'in-person or hybrid only')
		.option('-Y, --city <city>', 'in-person or hybrid only')
		.option('--city-state <state>', 'state or region of the city, in-person or hybrid only')
		.option('--city-place-id <id>', 'Google Place ID of the city, in-person or hybrid only')
		.option('-i, --in-person-attendees <n>', 'hybrid only: how many attended in person')
		.option('-s, --time-spent <minutes>', 'feedback and Googler interactions: minutes spent')
		.option('-p, --product-description <text>', 'product-feedback-given: what product')
		.option('-f, --format <format>', 'interaction-with-googlers: Survey, Video feedback, ... (see: gdec types)')
		.option('-I, --interaction-type <type>', 'interaction-with-googlers: GitHub, Stack Overflow, ... (see: gdec types)')
		.option('--additional-links <text>', 'interaction-with-googlers: extra links')
		.option('-w, --why-is-significant <text>', 'stories: why it matters')
		.option('-S, --significance-type <type>', 'stories: Social Impact, Technology / Open source, ...')
		.option('-m, --impact <n>', 'stories: impact number')
		.option('--additional-info <text>', 'additional information')
		.option('--private', 'make the activity private')
		.option('--public', 'make the activity public (update only)');

const program = new Command();

program
	.name('gdec')
	.description('Log your Google Developer Expert contributions to Advocu from the command line')
	.version(pkg.version, '-v, --version', 'output the version number')
	.helpOption('-h, --help', 'display help for command')
	.showHelpAfterError();

fieldOptions(
	program
		.command('add')
		.alias('a')
		.description('Create an activity draft (interactive by default)')
		.addOption(new Option('-t, --type <type>', 'activity type').choices([...DRAFT_TYPES]))
		.option('-j, --json <json>', 'the whole draft as JSON, flat or nested like the API')
		.option('--dry-run', 'validate and print the request without sending it')
		.option('--force', 'send even if this draft was already sent')
		.option('-x, --no-interactive', 'never prompt')
		.option('--no-animation', 'disable animations and the full-screen screens (or set GDEC_NO_ANIMATION=1)')
).action(
	run(async (opts) => {
		if (opts.public) opts.private = false;
		const { add } = await import('./commands/add.js');
		await add(opts);
	})
);

program
	.command('batch <file>')
	.alias('b')
	.description('Create many drafts from a JSON file: [{ "type": "public-speaking", "title": "...", ... }]')
	.option('--dry-run', 'validate everything and print what would be sent')
	.option('-y, --yes', 'send without asking')
	.option('--force', 'send entries that look already sent or submitted')
	.option('--no-remote-check', 'skip checking your submitted activities for duplicates')
	.option('-x, --no-interactive', 'never prompt')
	.option('--no-animation', 'disable animations and the progress view (or set GDEC_NO_ANIMATION=1)')
	.action(
		run(async (file, opts) => {
			const { batch } = await import('./commands/batch.js');
			await batch(file, opts);
		})
	);

program
	.command('list')
	.alias('ls')
	.description('List your submitted activities (full screen in a terminal)')
	.option('-t, --type <type>', 'only this activity type')
	.option('--from <date>', 'submitted on or after (2026-01-31 or ISO time)')
	.option('--to <date>', 'submitted before')
	.option('--updated-after <date>', 'updated after')
	.option('-q, --search <text>', 'filter by text in title, description, URL or id')
	.option('--page <n>', 'fetch one page only (starts at 0)')
	.option('--size <n>', 'page size, 1 to 100')
	.option('--archived', 'include archived activities')
	.option('--json', 'print raw JSON')
	.option('-x, --no-interactive', 'print a table instead of the full-screen browser')
	.option('--no-animation', 'disable animations and the full-screen browser (or set GDEC_NO_ANIMATION=1)')
	.action(
		run(async (opts) => {
			const { list } = await import('./commands/list.js');
			await list(opts);
		})
	);

program
	.command('stats')
	.alias('s')
	.description('Your year in review: activities by type and month, and their reach')
	.option('-y, --year <year>', 'year to review (YYYY, default: this year)')
	.option('--json', 'print the stats as JSON')
	.option('-x, --no-interactive', 'print the panel without animation')
	.option('--no-animation', 'disable animations (or set GDEC_NO_ANIMATION=1)')
	.action(
		run(async (opts) => {
			const { stats } = await import('./commands/stats.js');
			await stats(opts);
		})
	);

program
	.command('show <id>')
	.description('Show one activity with all its fields')
	.option('--json', 'print raw JSON')
	.action(
		run(async (id, opts) => {
			const { show } = await import('./commands/show.js');
			await show(id, opts);
		})
	);

fieldOptions(
	program
		.command('update [id]')
		.alias('u')
		.description('Update a submitted activity (pick fields interactively, or pass flags)')
		.option('-t, --type <type>', 'expected activity type, as a safety check')
		.option('-j, --json <json>', 'the changes as JSON, flat or nested like the API')
		.option('--dry-run', 'validate and print the request without sending it')
		.option('-y, --yes', 'skip the confirmation')
		.option('-x, --no-interactive', 'never prompt')
		.option('--no-animation', 'disable animations and the full-screen form (or set GDEC_NO_ANIMATION=1)')
).action(
	run(async (id, opts) => {
		if (opts.public) opts.private = false;
		const { update } = await import('./commands/update.js');
		await update(id, opts);
	})
);

program
	.command('drafts')
	.description("Drafts this CLI created (Advocu's API can't list drafts)")
	.option('--json', 'print raw JSON')
	.option('--clear', 'forget the local record')
	.action(
		run(async (opts) => {
			const { drafts } = await import('./commands/drafts.js');
			await drafts(opts);
		})
	);

program
	.command('tags')
	.description('Valid tags')
	.option('-q, --search <text>', 'filter tags')
	.option('--all', 'include legacy tags that only updates accept')
	.option('--json', 'print raw JSON')
	.action(
		run(async (opts) => {
			const { tags } = await import('./commands/tags.js');
			tags(opts);
		})
	);

program
	.command('types [type]')
	.description('Fields, flags and allowed values for each activity type')
	.option('--json', 'print raw JSON')
	.action(
		run(async (type, opts) => {
			const { types } = await import('./commands/types.js');
			types(type, opts);
		})
	);

program
	.command('remove')
	.alias('r')
	.description('How to delete an activity (the API has no delete)')
	.action(
		run(async () => {
			const { remove } = await import('./commands/remove.js');
			await remove();
		})
	);

program
	.command('login')
	.alias('l')
	.description('Save your Advocu access token')
	.action(
		run(async () => {
			const { login } = await import('./commands/login.js');
			await login();
		})
	);

program
	.command('logout')
	.description('Remove your saved token')
	.action(
		run(async () => {
			const { logout } = await import('./commands/logout.js');
			await logout();
		})
	);

program
	.command('config')
	.alias('c')
	.description('Show or open the config file')
	.action(
		run(async () => {
			const { configCmd } = await import('./commands/config.js');
			await configCmd();
		})
	);

// No arguments: open the interactive add flow in a terminal, help elsewhere.
if (process.argv.length === 2) {
	if (process.stdin.isTTY && process.stdout.isTTY) process.argv.push('add');
	else {
		banner();
		program.help();
	}
}

program.parseAsync();
