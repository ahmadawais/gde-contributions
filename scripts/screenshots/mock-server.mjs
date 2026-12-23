// A local stand-in for Advocu's GDE Personal API, seeded with fake activities.
// Usage: node scripts/screenshots/mock-server.mjs [port]   then GDEC_API_URL=http://127.0.0.1:<port> ADVOCU_TOKEN=fake gdec ...
import { createServer } from 'node:http';

const port = Number(process.argv[2] ?? 4848);

let n = 0;
let rng = 20261223;
const hex = (len) => Array.from({ length: len }, () => ((rng = (rng * 1103515245 + 12345) % 2147483648), (rng >> 16) % 16).toString(16)).join('');
const id = () => (n++, '6' + (0x75e3b0 + n * 977).toString(16).slice(0, 6) + hex(17));

const A = (type, date, data, extra = {}) => ({
	activityId: id(),
	type,
	data: { activityDate: date, ...data },
	submissionDate: `${date}T10:00:00Z`,
	updatedDate: `${date}T10:00:00Z`,
	...extra
});

const talk = (date, title, attendees, eventFormat, place = {}, tags = ['AI - Gemini']) =>
	A('public-speaking', date, {
		title,
		description: `${title}: a talk on building with Google's developer tools, with live demos.`,
		eventFormat,
		...place,
		metrics: { attendees },
		activityUrl: 'https://example.com/talks',
		tags
	});

const seed = [
	talk('2026-12-05', 'Agents in the terminal with Gemini and ADK', 420, 'In-Person', { country: 'United States', city: 'San Francisco' }, ['AI - Gemini', 'AI - Agent Development Kit (ADK)']),
	talk('2026-11-14', 'DevFest keynote: shipping AI features on the web', 900, 'Hybrid', { country: 'Pakistan', city: 'Lahore', inPersonAttendees: 600 }, ['DevFest', 'Web - AI for Web Developers']),
	talk('2026-10-22', 'Firebase App Hosting from zero to prod', 310, 'In-Person', { country: 'Germany', city: 'Berlin' }, ['Firebase - App Hosting']),
	talk('2026-09-18', 'Building CLIs that talk to Gemini', 1200, 'Virtual', {}, ['AI - Gemini', 'Build with AI']),
	talk('2026-07-09', 'Google I/O Extended: what is new in AI Studio', 260, 'In-Person', { country: 'United Kingdom', city: 'London' }, ['Google I/O Extended', 'AI - AI Studio']),
	talk('2026-05-21', 'Gemma on device: small models, big wins', 540, 'Hybrid', { country: 'Japan', city: 'Tokyo', inPersonAttendees: 300 }, ['AI - Gemma']),
	talk('2026-03-12', 'Panel: the future of developer tools', 750, 'Virtual', {}, ['Build with AI']),
	talk('2025-11-20', 'Cloud Run for side projects', 180, 'In-Person', { country: 'Canada', city: 'Toronto' }, ['Cloud - Cloud Run']),
	talk('2025-06-02', 'Web performance in the age of AI', 330, 'Virtual', {}, ['Web - Performance']),
	talk('2024-10-08', 'Angular signals in practice', 220, 'In-Person', { country: 'Spain', city: 'Madrid' }, ['Angular']),

	...[
		['2026-12-12', 'How I built a terminal UI for Gemini', 'Articles', 18400, ['AI - Gemini']],
		['2026-11-28', 'Gemini CLI tips for daily coding', 'Videos', 42000, ['AI - Gemini', 'Build with AI']],
		['2026-11-03', 'Genkit flows, explained with diagrams', 'Articles', 9600, ['AI - Genkit']],
		['2026-10-10', 'Shipping a Chrome extension with Gemini Nano', 'Videos', 27500, ['Web - Browser Extensions']],
		['2026-09-02', 'Firestore data modelling cheat sheet', 'Articles', 12100, ['Firebase - Firestore']],
		['2026-08-19', 'Podcast: open models and the GDE program', 'Podcasts', 8800, ['AI - Gemma']],
		['2026-07-27', 'Cloud Run jobs for cron work', 'Articles', 5400, ['Cloud - Cloud Run']],
		['2026-06-14', 'Demo: multimodal search with Gemini', 'Demos', 3100, ['AI - Gemini']],
		['2026-06-01', 'Weekly AI newsletter #120', 'Newsletters', 21000, ['AI']],
		['2026-04-23', 'Prompt patterns for structured output', 'Articles', 15800, ['AI - AI Studio']],
		['2026-03-30', 'Contributed MCP support to an open source CLI', 'Code contribution', 2300, ['Open Source']],
		['2026-02-11', 'Keras 3 in ten minutes', 'Videos', 31000, ['AI - Keras']],
		['2026-01-19', 'Flutter and Gemini: a chat app in an hour', 'Videos', 19800, ['Dart / Flutter']],
		['2025-12-02', 'BigQuery for app developers', 'Articles', 7300, ['Cloud - BigQuery ']],
		['2025-09-14', 'Firebase Auth deep dive', 'Videos', 14000, ['Firebase - Authentication']],
		['2025-04-05', 'A book chapter on web APIs', 'Books', 1500, ['Web']],
		['2024-08-21', 'Kotlin coroutines on Android', 'Articles', 6400, ['Android']]
	].map(([date, title, contentType, readers, tags]) =>
		A('content-creation', date, {
			title,
			description: `${title}. Written for developers who want to try it this week.`,
			contentType,
			activityUrl: `https://example.com/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
			metrics: { readers },
			tags
		})
	),

	...[
		['2026-10-04', 'Gemini API workshop for students', 80, 'In-Person', { country: 'Pakistan', city: 'Karachi' }],
		['2026-08-08', 'Build with AI: hands-on agents', 120, 'Virtual', {}],
		['2026-04-16', 'Firebase Genkit codelab', 60, 'Hybrid', { country: 'India', city: 'Bengaluru', inPersonAttendees: 35 }],
		['2025-10-11', 'Angular workshop at DevFest', 45, 'In-Person', { country: 'Italy', city: 'Milan' }]
	].map(([date, title, attendees, eventFormat, place]) =>
		A('workshop', date, {
			title,
			description: `${title}, with exercises and a take-home repo.`,
			eventFormat,
			...place,
			metrics: { attendees },
			activityUrl: 'https://example.com/workshops',
			tags: ['Build with AI']
		})
	),

	...[
		['2026-09-25', 'Mentoring Google for Startups founders', 12],
		['2026-05-08', 'Office hours for Women Techmakers', 25],
		['2026-02-20', 'Mentoring a Solution Challenge team', 6],
		['2025-07-17', 'Hackathon mentoring at a university', 30]
	].map(([date, title, attendees]) =>
		A('mentoring', date, {
			title,
			description: `${title}: reviews, architecture advice and demos.`,
			eventFormat: 'Virtual',
			metrics: { attendees },
			tags: ['AI - Gemini']
		})
	),

	...[
		['2026-11-06', 'Early access feedback on a Gemini model', 'Early access program', 'Gemini API', 240],
		['2026-06-26', 'Feedback session on AI Studio', 'Product feedback session', 'AI Studio', 90],
		['2026-02-02', 'Firebase console usability study', 'Product feedback session', 'Firebase console', 60]
	].map(([date, title, contentType, productDescription, timeSpent]) =>
		A('product-feedback-given', date, {
			title,
			description: `${title}, with written notes for the product team.`,
			contentType,
			productDescription,
			metrics: { timeSpent },
			tags: ['AI']
		})
	),

	...[
		['2026-10-29', 'Filed and triaged bugs in a Google SDK', 'Feedback submissions', 'File bugs / help out with finding bugs', 120],
		['2026-07-15', 'Answered Firebase questions on Stack Overflow', 'Other', 'Stack Overflow', 300],
		['2026-03-04', 'Roadmap input call with the Cloud Run team', 'Online feedback sessions', 'Other interactions with Google Product Teams', 60]
	].map(([date, title, format, interactionType, timeSpent]) =>
		A('interaction-with-googlers', date, {
			title,
			description: `${title}.`,
			format,
			interactionType,
			metrics: { timeSpent },
			tags: ['Google Cloud']
		})
	),

	...[
		['2026-12-01', 'A student landed a job after our Gemini workshop', 'Social Impact', 1],
		['2026-08-30', 'Our open source CLI reached 10k users', 'Technology / Open source', 10000],
		['2025-12-15', 'Started a local GDG chapter', 'Community Leading', 400]
	].map(([date, title, significanceType, impact]) =>
		A('stories', date, {
			title,
			description: `${title}.`,
			whyIsSignificant: 'It shows how community work turns into real outcomes.',
			significanceType,
			metrics: { impact },
			activityUrl: 'https://example.com/story'
		})
	),

	A('github-repository', '2026-09-10', { repositoryData: { owner: 'example', repository: 'gemini-terminal' }, metrics: { stars: 2400 } }),
	A('github-repository', '2026-04-02', { repositoryData: { owner: 'example', repository: 'genkit-recipes' }, metrics: { stars: 880 } }),
	A('youtube-video', '2026-10-17', { title: 'Live: building an agent with ADK', activityUrl: 'https://www.youtube.com/watch?v=example1', metrics: { views: 36000 } }),
	A('youtube-video', '2026-05-29', { title: 'Gemini in five minutes', activityUrl: 'https://www.youtube.com/watch?v=example2', metrics: { views: 58000 } }),
	A('content-creation', '2026-01-08', { title: 'Private notes from a GDE summit', description: 'Notes', contentType: 'Articles', metrics: { readers: 40 }, private: true }),
	A('public-speaking', '2024-05-14', { title: 'Old talk, archived', eventFormat: 'Virtual', metrics: { attendees: 50 } }, { archiveDate: '2025-01-01T00:00:00Z' })
];

// The API lists by submission date, oldest first.
const activities = seed.sort((a, b) => a.submissionDate.localeCompare(b.submissionDate));
const log = (...a) => process.env.MOCK_QUIET || console.error('[mock]', ...a);

createServer((req, res) => {
	const url = new URL(req.url, `http://127.0.0.1:${port}`);
	const send = (status, body) => {
		res.writeHead(status, { 'Content-Type': 'application/json' });
		res.end(JSON.stringify(body));
	};
	let raw = '';
	req.on('data', (c) => (raw += c));
	req.on('end', () => {
		log(req.method, url.pathname + url.search, raw.slice(0, 120));
		if (!/^Bearer .+/.test(req.headers.authorization ?? '')) return send(401, { message: 'no token' });
		if (req.method === 'GET' && url.pathname === '/activities') {
			const page = Number(url.searchParams.get('page') ?? 0);
			const size = Number(url.searchParams.get('size') ?? 10);
			const from = url.searchParams.get('from');
			const to = url.searchParams.get('to');
			const list = activities.filter((a) => (!from || a.submissionDate >= from) && (!to || a.submissionDate < to));
			return setTimeout(() => send(200, { content: list.slice(page * size, page * size + size) }), Number(process.env.MOCK_GET_DELAY ?? 0));
		}
		const draft = url.pathname.match(/^\/activity-drafts\/([a-z-]+)$/);
		if (req.method === 'POST' && draft) {
			const body = JSON.parse(raw || '{}');
			if (String(body.title ?? '').includes('[fail]')) return send(400, { message: 'activityUrl: rejected by Advocu' });
			return setTimeout(() => send(201, { id: id() }), 250);
		}
		const patch = url.pathname.match(/^\/activities\/([^/]+)$/);
		if (req.method === 'PATCH' && patch) {
			const a = activities.find((x) => x.activityId === decodeURIComponent(patch[1]));
			if (!a) return send(404, { message: 'activity not found' });
			return send(200, { ...a, data: { ...a.data, ...JSON.parse(raw).data } });
		}
		send(404, { message: 'not found' });
	});
}).listen(port, '127.0.0.1', () => log(`listening on ${port}, ${activities.length} activities`));
