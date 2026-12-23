// Field definitions for every Advocu GDE activity type.
// Source: https://app.advocu.com/settings/integrations/personal-api

export const DRAFT_TYPES = [
	'content-creation',
	'public-speaking',
	'workshop',
	'mentoring',
	'product-feedback-given',
	'interaction-with-googlers',
	'stories'
] as const;

export const ACTIVITY_TYPES = [...DRAFT_TYPES, 'github-repository', 'youtube-video'] as const;

export type DraftType = (typeof DRAFT_TYPES)[number];
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const TYPE_LABELS: Record<ActivityType, string> = {
	'content-creation': 'Content creation (articles, videos, podcasts, code)',
	'public-speaking': 'Public speaking (talks)',
	workshop: 'Workshop',
	mentoring: 'Mentoring',
	'product-feedback-given': 'Product feedback',
	'interaction-with-googlers': 'Interaction with Googlers',
	stories: 'Stories',
	'github-repository': 'GitHub repository (read only)',
	'youtube-video': 'YouTube video (read only)'
};

export const CONTENT_TYPES = [
	'Articles',
	'Books',
	'Code contribution',
	'Demos',
	'Newsletters',
	'Podcasts',
	'Videos'
] as const;

export const EVENT_FORMATS = ['In-Person', 'Virtual', 'Hybrid'] as const;

export const PRODUCT_FEEDBACK_TYPES = ['Early access program', 'Product feedback session'] as const;

export const INTERACTION_FORMATS = [
	'Survey',
	'Video feedback',
	'In-person feedback sessions',
	'Online feedback sessions',
	'Feedback summits',
	'User study / focus group',
	'Feedback submissions',
	'Other'
] as const;

export const INTERACTION_TYPES = [
	'Product feedback (research studies, roadmap input, Customer Advisory Boards, EAP)',
	'File bugs / help out with finding bugs',
	'GitHub',
	'Stack Overflow',
	'Industry',
	'Other interactions with Google Product Teams'
] as const;

export const SIGNIFICANCE_TYPES = [
	'Diversity & Inclusion',
	'Helping Business',
	'Social Impact',
	'Feedback to Google',
	'Community Leading',
	'Technology / Open source'
] as const;

export type FieldKind = 'string' | 'text' | 'int' | 'bool' | 'enum' | 'tags' | 'date' | 'url';

export interface Field {
	/** Path in the request body, e.g. `title` or `metrics.readers`. */
	path: string;
	/** CLI option name in camelCase, as commander gives it. */
	option: string;
	kind: FieldKind;
	label: string;
	min?: number;
	max?: number;
	values?: readonly string[];
	/** Only sent when eventFormat is one of these. */
	whenEventFormat?: readonly string[];
}

const IN_PERSON = ['In-Person', 'Hybrid'] as const;

const f = {
	title: (label: string): Field => ({ path: 'title', option: 'title', kind: 'string', label, min: 3, max: 200 }),
	description: (label = 'What was it about?'): Field => ({
		path: 'description',
		option: 'description',
		kind: 'text',
		label,
		max: 2000
	}),
	date: (label: string): Field => ({ path: 'activityDate', option: 'date', kind: 'date', label }),
	url: (label: string): Field => ({ path: 'activityUrl', option: 'url', kind: 'url', label, max: 500 }),
	tags: (): Field => ({ path: 'tags', option: 'tags', kind: 'tags', label: 'Tags' }),
	additionalInfo: (): Field => ({
		path: 'additionalInfo',
		option: 'additionalInfo',
		kind: 'text',
		label: 'Additional information',
		max: 2000
	}),
	private: (): Field => ({
		path: 'private',
		option: 'private',
		kind: 'bool',
		label: 'Make this activity private?'
	}),
	metric: (name: string, option: string, label: string, min = 1): Field => ({
		path: `metrics.${name}`,
		option,
		kind: 'int',
		label,
		min
	})
};

const eventFields = (attendeesLabel: string): Field[] => [
	f.metric('attendees', 'attendees', attendeesLabel),
	{ path: 'eventFormat', option: 'eventFormat', kind: 'enum', label: 'Event format', values: EVENT_FORMATS },
	{ path: 'country', option: 'country', kind: 'string', label: 'Country', min: 1, max: 100, whenEventFormat: IN_PERSON },
	{ path: 'city', option: 'city', kind: 'string', label: 'City', min: 1, max: 100, whenEventFormat: IN_PERSON },
	{
		path: 'cityState',
		option: 'cityState',
		kind: 'string',
		label: 'State or region of the city',
		min: 1,
		max: 100,
		whenEventFormat: IN_PERSON
	},
	{
		path: 'cityPlaceId',
		option: 'cityPlaceId',
		kind: 'string',
		label: 'Google Place ID of the city',
		min: 1,
		max: 500,
		whenEventFormat: IN_PERSON
	},
	{
		path: 'inPersonAttendees',
		option: 'inPersonAttendees',
		kind: 'int',
		label: 'Out of all, how many attended in person?',
		min: 0,
		whenEventFormat: ['Hybrid']
	}
];

/** Fields per type, in the order the interactive prompts ask for them. */
export const FIELDS: Record<DraftType, Field[]> = {
	'content-creation': [
		f.title('What was the title?'),
		{ path: 'contentType', option: 'contentType', kind: 'enum', label: 'Content type', values: CONTENT_TYPES },
		f.description(),
		f.date('Date published'),
		f.url('Link to content'),
		f.metric('readers', 'readers', 'How many people read or watched it?'),
		f.tags(),
		f.additionalInfo(),
		f.private()
	],
	'public-speaking': [
		f.title('What was the title of your talk?'),
		f.description(),
		f.date('Date of your talk'),
		...eventFields('How many people attended in total?'),
		f.url('Event link or other relevant link'),
		f.tags(),
		f.additionalInfo(),
		f.private()
	],
	workshop: [
		f.title('What was the name of your workshop?'),
		f.description(),
		f.date('Date of your workshop'),
		...eventFields('How many people were trained?'),
		f.url('Event link or other relevant link'),
		f.tags(),
		f.additionalInfo(),
		f.private()
	],
	mentoring: [
		f.title('What was the name of your mentoring session?'),
		f.description(),
		f.date('Date of your mentoring session'),
		...eventFields('How many people were mentored in total?'),
		f.url('Event or program link'),
		f.tags(),
		f.additionalInfo(),
		f.private()
	],
	'product-feedback-given': [
		f.title('Title'),
		f.description('Description'),
		{
			path: 'contentType',
			option: 'contentType',
			kind: 'enum',
			label: 'Feedback type',
			values: PRODUCT_FEEDBACK_TYPES
		},
		{
			path: 'productDescription',
			option: 'productDescription',
			kind: 'string',
			label: 'What product was it about?',
			max: 500
		},
		f.date('Participation date'),
		f.metric('timeSpent', 'timeSpent', 'Time spent (minutes)'),
		f.tags(),
		f.additionalInfo(),
		f.private()
	],
	'interaction-with-googlers': [
		f.title('Title'),
		f.description('Description'),
		{ path: 'format', option: 'format', kind: 'enum', label: 'Format', values: INTERACTION_FORMATS },
		{
			path: 'interactionType',
			option: 'interactionType',
			kind: 'enum',
			label: 'Interaction type',
			values: INTERACTION_TYPES
		},
		f.date('Interaction date'),
		f.metric('timeSpent', 'timeSpent', 'Time spent (minutes)'),
		f.tags(),
		{
			path: 'additionalLinks',
			option: 'additionalLinks',
			kind: 'text',
			label: 'Additional links',
			max: 2000
		},
		f.additionalInfo(),
		f.private()
	],
	stories: [
		f.title('Title of the story'),
		f.description('Description'),
		{
			path: 'whyIsSignificant',
			option: 'whyIsSignificant',
			kind: 'text',
			label: 'Why is it significant?',
			max: 2000
		},
		{
			path: 'significanceType',
			option: 'significanceType',
			kind: 'enum',
			label: 'Significance type',
			values: SIGNIFICANCE_TYPES
		},
		f.url('Link'),
		f.metric('impact', 'impact', 'Impact (views, reads, attendees)'),
		f.tags(),
		f.additionalInfo(),
		f.private()
	]
};

export const isDraftType = (t: unknown): t is DraftType => DRAFT_TYPES.includes(t as DraftType);
export const isActivityType = (t: unknown): t is ActivityType =>
	ACTIVITY_TYPES.includes(t as ActivityType);

/** Every distinct field option across all types, for wiring CLI flags. */
export const ALL_OPTIONS = [...new Set(Object.values(FIELDS).flatMap((fs) => fs.map((x) => x.option)))];
