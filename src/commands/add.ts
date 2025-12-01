import * as clack from '@clack/prompts';
import chalk from 'chalk';
import ora from 'ora';
import { auth } from '../utils/auth.js';
import { getISODate } from '../utils/date.js';
import { banner } from '../utils/banner.js';
import { VALID_TAGS } from '../types/tags.js';
import { COUNTRIES } from '../types/countries.js';
import type {
	AddOptions,
	ActivityType,
	ContentType,
	EventFormat,
	ProductFeedbackContentType,
	InteractionFormat,
	InteractionType,
	SignificanceType
} from '../types.js';
import type { Country } from '../types/countries.js';

const ACTIVITY_TYPES: { value: ActivityType; label: string }[] = [
	{ value: 'content-creation', label: 'Content Creation (Articles, Videos, Podcasts)' },
	{ value: 'public-speaking', label: 'Public Speaking (Talks, Presentations)' },
	{ value: 'workshop', label: 'Workshop (Training Sessions)' },
	{ value: 'mentoring', label: 'Mentoring' },
	{ value: 'product-feedback-given', label: 'Product Feedback' },
	{ value: 'interaction-with-googlers', label: 'Interaction with Googlers' },
	{ value: 'stories', label: 'Stories (Success Stories, Case Studies)' }
];

const CONTENT_TYPES: ContentType[] = [
	'Articles',
	'Books',
	'Console Projects',
	'Demos',
	'Newsletters',
	'Podcasts',
	'Reusable GCP presentations',
	'Videos'
];

const EVENT_FORMATS: EventFormat[] = ['Virtual', 'In-Person', 'Hybrid'];

const PRODUCT_FEEDBACK_TYPES: ProductFeedbackContentType[] = ['Early access program', 'Product feedback session'];

const INTERACTION_FORMATS: InteractionFormat[] = [
	'Virtual',
	'In-Person',
	'Hybrid',
	'Email',
	'Phone',
	'Chat',
	'Video Call',
	'Other'
];

const INTERACTION_TYPES: InteractionType[] = [
	'Feedback',
	'Collaboration',
	'Consultation',
	'Mentoring',
	'Review',
	'Other'
];

const SIGNIFICANCE_TYPES: SignificanceType[] = [
	'Community Impact',
	'Technical Achievement',
	'Innovation',
	'Leadership',
	'Collaboration',
	'Other'
];

export const add = async (options: AddOptions) => {
	const isInteractive = options.interactive !== false;

	if (isInteractive) {
		banner();
		clack.intro(chalk.hex('#4285F4')('ADD GDE CONTRIBUTION'));
		clack.log.info('Submit your Google Developer Expert activity to Advocu.');
	}

	let type = options.type as ActivityType;

	if (isInteractive && !type) {
		const typeInput = await clack.select({
			message: 'Select activity type',
			options: ACTIVITY_TYPES
		});

		if (clack.isCancel(typeInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		type = typeInput as ActivityType;
	}

	if (!type) {
		console.error(chalk.red('Error: Activity type is required'));
		process.exit(1);
	}

	const client = await auth();
	let activityData: unknown;

	switch (type) {
		case 'content-creation':
			activityData = await collectContentCreationData(options, isInteractive);
			break;
		case 'public-speaking':
			activityData = await collectPublicSpeakingData(options, isInteractive);
			break;
		case 'workshop':
			activityData = await collectWorkshopData(options, isInteractive);
			break;
		case 'mentoring':
			activityData = await collectMentoringData(options, isInteractive);
			break;
		case 'product-feedback-given':
			activityData = await collectProductFeedbackData(options, isInteractive);
			break;
		case 'interaction-with-googlers':
			activityData = await collectGooglerInteractionData(options, isInteractive);
			break;
		case 'stories':
			activityData = await collectStoryData(options, isInteractive);
			break;
		default:
			console.error(chalk.red('Error: Invalid activity type'));
			process.exit(1);
	}

	if (isInteractive) {
		const shouldSubmit = await clack.confirm({
			message: 'Submit this contribution?'
		});

		if (clack.isCancel(shouldSubmit) || !shouldSubmit) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}
	}

	const spinner = ora('Submitting contribution...').start();
	try {
		const result = await client.request<{ id?: string }>(type, activityData);
		spinner.succeed('Contribution submitted!');

		if (isInteractive) {
			clack.log.step(
				`Go to ${chalk.cyan('https://app.advocu.com/activities')} to submit your draft`
			);
			clack.log.step('Click "Add New Activity" → "Activity from Drafts" → Submit');
			clack.outro(chalk.green('✓ Draft created successfully!'));
		} else {
			console.log(chalk.green('✓ Draft created successfully!'));
			console.log(
				`Go to https://app.advocu.com/activities and click "Add New Activity" → "Activity from Drafts" → Submit`
			);
		}
	} catch (error) {
		spinner.fail('Failed to submit contribution');
		console.error(chalk.red(error instanceof Error ? error.message : String(error)));
		process.exit(1);
	}
};

async function collectContentCreationData(
	options: AddOptions,
	isInteractive: boolean
): Promise<unknown> {
	let title = options.title;
	let description = options.description;
	let date = options.date || getISODate();
	let url = options.url;
	let contentType = options.contentType as ContentType;
	let readers = options.readers;
	let tags = options.tags;
	let additionalInfo = options.additionalInfo;
	let isPrivate = options.private;

	if (isInteractive) {
		const titleInput = await clack.text({
			message: 'What was the title?',
			validate: (value) => {
				if (!value || value.length < 3) return 'Title must be at least 3 characters';
				if (value.length > 200) return 'Title must be less than 200 characters';
			}
		});

		if (clack.isCancel(titleInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		title = titleInput as string;

		const descriptionInput = await clack.text({
			message: 'What was it about?',
			validate: (value) => {
				if (!value) return 'Description is required';
				if (value.length > 2000) return 'Description must be less than 2000 characters';
			}
		});

		if (clack.isCancel(descriptionInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		description = descriptionInput as string;

		const dateInput = await clack.text({
			message: 'Date published (YYYY-MM-DD)',
			initialValue: date,
			validate: (value) => {
				if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
					return 'Date must be in YYYY-MM-DD format';
				}
			}
		});

		if (clack.isCancel(dateInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		date = dateInput as string;

		const contentTypeInput = await clack.select({
			message: 'Content type',
			options: CONTENT_TYPES.map((t) => ({ value: t, label: t }))
		});

		if (clack.isCancel(contentTypeInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		contentType = contentTypeInput as ContentType;

		const urlInput = await clack.text({
			message: 'Link to content',
			validate: (value) => {
				if (!value) return 'URL is required';
				if (!value.startsWith('http')) return 'URL must start with http:// or https://';
				if (value.length > 500) return 'URL must be less than 500 characters';
			}
		});

		if (clack.isCancel(urlInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		url = urlInput as string;

		const readersInput = await clack.text({
			message: 'How many people read your content?',
			validate: (value) => {
				const num = Number(value);
				if (isNaN(num) || num < 1) return 'Must be a number greater than 0';
			}
		});

		if (clack.isCancel(readersInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		readers = Number(readersInput);

		const shouldAddTags = await clack.confirm({
			message: 'Add tags? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(shouldAddTags) && shouldAddTags) {
			const selectedTags: string[] = [];
			let addingTags = true;

			while (addingTags) {
				const tagInput = await clack.select({
					message: `Select a tag (${selectedTags.length} selected)`,
					options: [
						{ value: '__done__', label: '✓ Done selecting tags' },
						...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
							value: t,
							label: t
						}))
					]
				});

				if (clack.isCancel(tagInput) || tagInput === '__done__') {
					addingTags = false;
				} else {
					selectedTags.push(tagInput as string);
				}
			}

			if (selectedTags.length > 0) {
				tags = selectedTags;
			}
		}

		const additionalInfoInput = await clack.text({
			message: 'Additional information (optional)',
			validate: (value) => {
				if (value && value.length > 2000)
					return 'Additional information must be less than 2000 characters';
			}
		});

		if (!clack.isCancel(additionalInfoInput) && additionalInfoInput) {
			additionalInfo = additionalInfoInput as string;
		}

		const privateInput = await clack.confirm({
			message: 'Do you want to make this activity private? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(privateInput)) {
			isPrivate = privateInput as boolean;
		}
	}

	if (!title || !description || !contentType || !url || !readers) {
		console.error(
			chalk.red('Error: title, description, contentType, url, and readers are required')
		);
		process.exit(1);
	}

	const data: Record<string, unknown> = {
		title,
		description,
		activityDate: date,
		contentType,
		activityUrl: url,
		metrics: {
			readers
		}
	};

	if (tags && tags.length > 0) data.tags = tags;
	if (additionalInfo) data.additionalInfo = additionalInfo;
	if (isPrivate !== undefined) data.private = isPrivate;

	return data;
}

async function collectPublicSpeakingData(
	options: AddOptions,
	isInteractive: boolean
): Promise<unknown> {
	let title = options.title;
	let description = options.description;
	let date = options.date || getISODate();
	let url = options.url;
	let eventFormat = options.eventFormat;
	let attendees = options.attendees;
	let country = options.country;
	let city = options.city;
	let inPersonAttendees = options.inPersonAttendees;
	let tags = options.tags;
	let additionalInfo = options.additionalInfo;
	let isPrivate = options.private;

	if (isInteractive) {
		const titleInput = await clack.text({
			message: 'What was the title of your talk?',
			validate: (value) => {
				if (!value || value.length < 3) return 'Title must be at least 3 characters';
				if (value.length > 200) return 'Title must be less than 200 characters';
			}
		});

		if (clack.isCancel(titleInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		title = titleInput as string;

		const descriptionInput = await clack.text({
			message: 'What was it about?',
			validate: (value) => {
				if (!value) return 'Description is required';
				if (value.length > 2000) return 'Description must be less than 2000 characters';
			}
		});

		if (clack.isCancel(descriptionInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		description = descriptionInput as string;

		const dateInput = await clack.text({
			message: 'Date of your talk (YYYY-MM-DD)',
			initialValue: date,
			validate: (value) => {
				if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
					return 'Date must be in YYYY-MM-DD format';
				}
			}
		});

		if (clack.isCancel(dateInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		date = dateInput as string;

		const eventFormatInput = await clack.select({
			message: 'Select event format',
			options: EVENT_FORMATS.map((f) => ({ value: f, label: f }))
		});

		if (clack.isCancel(eventFormatInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		eventFormat = eventFormatInput as EventFormat;

		const attendeesInput = await clack.text({
			message: 'How many people attended your session in total?',
			validate: (value) => {
				const num = Number(value);
				if (isNaN(num) || num < 1) return 'Must be a number greater than 0';
			}
		});

		if (clack.isCancel(attendeesInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		attendees = Number(attendeesInput);

		if (eventFormat === 'In-Person' || eventFormat === 'Hybrid') {
			const countryInput = await clack.select({
				message: 'Select country',
				options: COUNTRIES.map((c) => ({ value: c, label: c }))
			});

			if (clack.isCancel(countryInput)) {
				clack.cancel('Operation cancelled.');
				process.exit(0);
			}

			country = countryInput as Country;

			const cityInput = await clack.text({
				message: 'City',
				validate: (value) => {
					if (!value) return 'City is required for in-person events';
				}
			});

			if (clack.isCancel(cityInput)) {
				clack.cancel('Operation cancelled.');
				process.exit(0);
			}

			city = cityInput as string;

			const inPersonInput = await clack.text({
				message: 'In-person attendees (optional)',
				validate: (value) => {
					if (!value) return;
					const num = Number(value);
					if (isNaN(num) || num < 0) return 'Must be a number greater than or equal to 0';
				}
			});

			if (!clack.isCancel(inPersonInput) && inPersonInput) {
				inPersonAttendees = Number(inPersonInput);
			}
		}

		const urlInput = await clack.text({
			message: 'Event link or relevant URL',
			validate: (value) => {
				if (!value) return 'URL is required';
				if (!value.startsWith('http')) return 'URL must start with http:// or https://';
				if (value.length > 500) return 'URL must be less than 500 characters';
			}
		});

		if (clack.isCancel(urlInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		url = urlInput as string;

		const shouldAddTags = await clack.confirm({
			message: 'Add tags? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(shouldAddTags) && shouldAddTags) {
			const selectedTags: string[] = [];
			let addingTags = true;

			while (addingTags) {
				const tagInput = await clack.select({
					message: `Select a tag (${selectedTags.length} selected)`,
					options: [
						{ value: '__done__', label: '✓ Done selecting tags' },
						...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
							value: t,
							label: t
						}))
					]
				});

				if (clack.isCancel(tagInput) || tagInput === '__done__') {
					addingTags = false;
				} else {
					selectedTags.push(tagInput as string);
				}
			}

			if (selectedTags.length > 0) {
				tags = selectedTags;
			}
		}

		const additionalInfoInput = await clack.text({
			message: 'Additional information (optional)',
			validate: (value) => {
				if (value && value.length > 2000)
					return 'Additional information must be less than 2000 characters';
			}
		});

		if (!clack.isCancel(additionalInfoInput) && additionalInfoInput) {
			additionalInfo = additionalInfoInput as string;
		}

		const privateInput = await clack.confirm({
			message: 'Do you want to make this activity private? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(privateInput)) {
			isPrivate = privateInput as boolean;
		}
	}

	if (!title || !description || !eventFormat || !attendees || !url) {
		console.error(
			chalk.red('Error: title, description, eventFormat, attendees, and url are required')
		);
		process.exit(1);
	}

	const data: Record<string, unknown> = {
		title,
		description,
		activityDate: date,
		eventFormat,
		activityUrl: url,
		metrics: {
			attendees
		}
	};

	if (country) data.country = country;
	if (city) data.city = city;
	if (inPersonAttendees !== undefined) data.inPersonAttendees = inPersonAttendees;
	if (tags && tags.length > 0) data.tags = tags;
	if (additionalInfo) data.additionalInfo = additionalInfo;
	if (isPrivate !== undefined) data.private = isPrivate;

	return data;
}

async function collectWorkshopData(
	options: AddOptions,
	isInteractive: boolean
): Promise<unknown> {
	let title = options.title;
	let description = options.description;
	let date = options.date || getISODate();
	let url = options.url;
	let eventFormat = options.eventFormat;
	let attendees = options.attendees;
	let country = options.country;
	let city = options.city;
	let inPersonAttendees = options.inPersonAttendees;
	let tags = options.tags;
	let additionalInfo = options.additionalInfo;
	let isPrivate = options.private;

	if (isInteractive) {
		const titleInput = await clack.text({
			message: 'What was the name of your workshop session?',
			validate: (value) => {
				if (!value || value.length < 3) return 'Title must be at least 3 characters';
				if (value.length > 200) return 'Title must be less than 200 characters';
			}
		});

		if (clack.isCancel(titleInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		title = titleInput as string;

		const descriptionInput = await clack.text({
			message: 'What was it about?',
			validate: (value) => {
				if (!value) return 'Description is required';
				if (value.length > 2000) return 'Description must be less than 2000 characters';
			}
		});

		if (clack.isCancel(descriptionInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		description = descriptionInput as string;

		const dateInput = await clack.text({
			message: 'Date of your workshop (YYYY-MM-DD)',
			initialValue: date,
			validate: (value) => {
				if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
					return 'Date must be in YYYY-MM-DD format';
				}
			}
		});

		if (clack.isCancel(dateInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		date = dateInput as string;

		const eventFormatInput = await clack.select({
			message: 'Select event format',
			options: EVENT_FORMATS.map((f) => ({ value: f, label: f }))
		});

		if (clack.isCancel(eventFormatInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		eventFormat = eventFormatInput as EventFormat;

		const attendeesInput = await clack.text({
			message: 'How many people have been trained?',
			validate: (value) => {
				const num = Number(value);
				if (isNaN(num) || num < 1) return 'Must be a number greater than 0';
			}
		});

		if (clack.isCancel(attendeesInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		attendees = Number(attendeesInput);

		if (eventFormat === 'In-Person' || eventFormat === 'Hybrid') {
			const countryInput = await clack.select({
				message: 'Select country',
				options: COUNTRIES.map((c) => ({ value: c, label: c }))
			});

			if (clack.isCancel(countryInput)) {
				clack.cancel('Operation cancelled.');
				process.exit(0);
			}

			country = countryInput as Country;

			const cityInput = await clack.text({
				message: 'City',
				validate: (value) => {
					if (!value) return 'City is required for in-person events';
				}
			});

			if (clack.isCancel(cityInput)) {
				clack.cancel('Operation cancelled.');
				process.exit(0);
			}

			city = cityInput as string;

			const inPersonInput = await clack.text({
				message: 'In-person attendees (optional)',
				validate: (value) => {
					if (!value) return;
					const num = Number(value);
					if (isNaN(num) || num < 0) return 'Must be a number greater than or equal to 0';
				}
			});

			if (!clack.isCancel(inPersonInput) && inPersonInput) {
				inPersonAttendees = Number(inPersonInput);
			}
		}

		const urlInput = await clack.text({
			message: 'Workshop/event link',
			validate: (value) => {
				if (!value) return 'URL is required';
				if (!value.startsWith('http')) return 'URL must start with http:// or https://';
				if (value.length > 500) return 'URL must be less than 500 characters';
			}
		});

		if (clack.isCancel(urlInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		url = urlInput as string;

		const shouldAddTags = await clack.confirm({
			message: 'Add tags? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(shouldAddTags) && shouldAddTags) {
			const selectedTags: string[] = [];
			let addingTags = true;

			while (addingTags) {
				const tagInput = await clack.select({
					message: `Select a tag (${selectedTags.length} selected)`,
					options: [
						{ value: '__done__', label: '✓ Done selecting tags' },
						...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
							value: t,
							label: t
						}))
					]
				});

				if (clack.isCancel(tagInput) || tagInput === '__done__') {
					addingTags = false;
				} else {
					selectedTags.push(tagInput as string);
				}
			}

			if (selectedTags.length > 0) {
				tags = selectedTags;
			}
		}

		const additionalInfoInput = await clack.text({
			message: 'Additional information (optional)',
			validate: (value) => {
				if (value && value.length > 2000)
					return 'Additional information must be less than 2000 characters';
			}
		});

		if (!clack.isCancel(additionalInfoInput) && additionalInfoInput) {
			additionalInfo = additionalInfoInput as string;
		}

		const privateInput = await clack.confirm({
			message: 'Do you want to make this activity private? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(privateInput)) {
			isPrivate = privateInput as boolean;
		}
	}

	if (!title || !description || !eventFormat || !attendees || !url) {
		console.error(
			chalk.red('Error: title, description, eventFormat, attendees, and url are required')
		);
		process.exit(1);
	}

	const data: Record<string, unknown> = {
		title,
		description,
		activityDate: date,
		eventFormat,
		activityUrl: url,
		metrics: {
			attendees
		}
	};

	if (country) data.country = country;
	if (city) data.city = city;
	if (inPersonAttendees !== undefined) data.inPersonAttendees = inPersonAttendees;
	if (tags && tags.length > 0) data.tags = tags;
	if (additionalInfo) data.additionalInfo = additionalInfo;
	if (isPrivate !== undefined) data.private = isPrivate;

	return data;
}

async function collectMentoringData(
	options: AddOptions,
	isInteractive: boolean
): Promise<unknown> {
	let title = options.title;
	let description = options.description;
	let date = options.date || getISODate();
	let url = options.url;
	let eventFormat = options.eventFormat;
	let attendees = options.attendees;
	let country = options.country;
	let city = options.city;
	let inPersonAttendees = options.inPersonAttendees;
	let tags = options.tags;
	let additionalInfo = options.additionalInfo;
	let isPrivate = options.private;

	if (isInteractive) {
		const titleInput = await clack.text({
			message: 'What was the name of your mentoring session?',
			validate: (value) => {
				if (!value || value.length < 3) return 'Title must be at least 3 characters';
				if (value.length > 200) return 'Title must be less than 200 characters';
			}
		});

		if (clack.isCancel(titleInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		title = titleInput as string;

		const descriptionInput = await clack.text({
			message: 'What was it about?',
			validate: (value) => {
				if (!value) return 'Description is required';
				if (value.length > 2000) return 'Description must be less than 2000 characters';
			}
		});

		if (clack.isCancel(descriptionInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		description = descriptionInput as string;

		const dateInput = await clack.text({
			message: 'Date of your mentoring session (YYYY-MM-DD)',
			initialValue: date,
			validate: (value) => {
				if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
					return 'Date must be in YYYY-MM-DD format';
				}
			}
		});

		if (clack.isCancel(dateInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		date = dateInput as string;

		const eventFormatInput = await clack.select({
			message: 'Select event format',
			options: EVENT_FORMATS.map((f) => ({ value: f, label: f }))
		});

		if (clack.isCancel(eventFormatInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		eventFormat = eventFormatInput as EventFormat;

		const attendeesInput = await clack.text({
			message: 'How many people have been mentored in total?',
			validate: (value) => {
				const num = Number(value);
				if (isNaN(num) || num < 1) return 'Must be a number greater than 0';
			}
		});

		if (clack.isCancel(attendeesInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		attendees = Number(attendeesInput);

		if (eventFormat === 'In-Person' || eventFormat === 'Hybrid') {
			const countryInput = await clack.select({
				message: 'Select country',
				options: COUNTRIES.map((c) => ({ value: c, label: c }))
			});

			if (clack.isCancel(countryInput)) {
				clack.cancel('Operation cancelled.');
				process.exit(0);
			}

			country = countryInput as Country;

			const cityInput = await clack.text({
				message: 'City',
				validate: (value) => {
					if (!value) return 'City is required for in-person events';
				}
			});

			if (clack.isCancel(cityInput)) {
				clack.cancel('Operation cancelled.');
				process.exit(0);
			}

			city = cityInput as string;

			const inPersonInput = await clack.text({
				message: 'In-person attendees (optional)',
				validate: (value) => {
					if (!value) return;
					const num = Number(value);
					if (isNaN(num) || num < 0) return 'Must be a number greater than or equal to 0';
				}
			});

			if (!clack.isCancel(inPersonInput) && inPersonInput) {
				inPersonAttendees = Number(inPersonInput);
			}
		}

		const urlInput = await clack.text({
			message: 'Event or relevant link',
			validate: (value) => {
				if (!value) return 'URL is required';
				if (!value.startsWith('http')) return 'URL must start with http:// or https://';
				if (value.length > 500) return 'URL must be less than 500 characters';
			}
		});

		if (clack.isCancel(urlInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		url = urlInput as string;

		const shouldAddTags = await clack.confirm({
			message: 'Add tags? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(shouldAddTags) && shouldAddTags) {
			const selectedTags: string[] = [];
			let addingTags = true;

			while (addingTags) {
				const tagInput = await clack.select({
					message: `Select a tag (${selectedTags.length} selected)`,
					options: [
						{ value: '__done__', label: '✓ Done selecting tags' },
						...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
							value: t,
							label: t
						}))
					]
				});

				if (clack.isCancel(tagInput) || tagInput === '__done__') {
					addingTags = false;
				} else {
					selectedTags.push(tagInput as string);
				}
			}

			if (selectedTags.length > 0) {
				tags = selectedTags;
			}
		}

		const additionalInfoInput = await clack.text({
			message: 'Additional information (optional)',
			validate: (value) => {
				if (value && value.length > 2000)
					return 'Additional information must be less than 2000 characters';
			}
		});

		if (!clack.isCancel(additionalInfoInput) && additionalInfoInput) {
			additionalInfo = additionalInfoInput as string;
		}

		const privateInput = await clack.confirm({
			message: 'Do you want to make this activity private? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(privateInput)) {
			isPrivate = privateInput as boolean;
		}
	}

	if (!title || !description || !eventFormat || !attendees || !url) {
		console.error(
			chalk.red('Error: title, description, eventFormat, attendees, and url are required')
		);
		process.exit(1);
	}

	const data: Record<string, unknown> = {
		title,
		description,
		activityDate: date,
		eventFormat,
		activityUrl: url,
		metrics: {
			attendees
		}
	};

	if (country) data.country = country;
	if (city) data.city = city;
	if (inPersonAttendees !== undefined) data.inPersonAttendees = inPersonAttendees;
	if (tags && tags.length > 0) data.tags = tags;
	if (additionalInfo) data.additionalInfo = additionalInfo;
	if (isPrivate !== undefined) data.private = isPrivate;

	return data;
}

async function collectProductFeedbackData(
	options: AddOptions,
	isInteractive: boolean
): Promise<unknown> {
	let title = options.title;
	let description = options.description;
	let date = options.date || getISODate();
	let contentType = options.contentType as ProductFeedbackContentType;
	let productDescription = options.productDescription;
	let timeSpent = options.timeSpent;
	let tags = options.tags;
	let additionalInfo = options.additionalInfo;
	let isPrivate = options.private;

	if (isInteractive) {
		const titleInput = await clack.text({
			message: 'Title',
			validate: (value) => {
				if (!value || value.length < 3) return 'Title must be at least 3 characters';
				if (value.length > 200) return 'Title must be less than 200 characters';
			}
		});

		if (clack.isCancel(titleInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		title = titleInput as string;

		const descriptionInput = await clack.text({
			message: 'Description',
			validate: (value) => {
				if (!value) return 'Description is required';
				if (value.length > 2000) return 'Description must be less than 2000 characters';
			}
		});

		if (clack.isCancel(descriptionInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		description = descriptionInput as string;

		const dateInput = await clack.text({
			message: 'Participation Date (YYYY-MM-DD)',
			initialValue: date,
			validate: (value) => {
				if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
					return 'Date must be in YYYY-MM-DD format';
				}
			}
		});

		if (clack.isCancel(dateInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		date = dateInput as string;

		const contentTypeInput = await clack.select({
			message: 'Content type',
			options: PRODUCT_FEEDBACK_TYPES.map((t) => ({ value: t, label: t }))
		});

		if (clack.isCancel(contentTypeInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		contentType = contentTypeInput as ProductFeedbackContentType;

		const productDescInput = await clack.text({
			message: 'What product was it about?',
			validate: (value) => {
				if (!value) return 'Product description is required';
				if (value.length > 500) return 'Product description must be less than 500 characters';
			}
		});

		if (clack.isCancel(productDescInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		productDescription = productDescInput as string;

		const timeSpentInput = await clack.text({
			message: 'Time spent (in minutes)',
			validate: (value) => {
				const num = Number(value);
				if (isNaN(num) || num < 1) return 'Must be a number greater than 0';
			}
		});

		if (clack.isCancel(timeSpentInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		timeSpent = Number(timeSpentInput);

		const shouldAddTags = await clack.confirm({
			message: 'Add tags? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(shouldAddTags) && shouldAddTags) {
			const selectedTags: string[] = [];
			let addingTags = true;

			while (addingTags) {
				const tagInput = await clack.select({
					message: `Select a tag (${selectedTags.length} selected)`,
					options: [
						{ value: '__done__', label: '✓ Done selecting tags' },
						...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
							value: t,
							label: t
						}))
					]
				});

				if (clack.isCancel(tagInput) || tagInput === '__done__') {
					addingTags = false;
				} else {
					selectedTags.push(tagInput as string);
				}
			}

			if (selectedTags.length > 0) {
				tags = selectedTags;
			}
		}

		const additionalInfoInput = await clack.text({
			message: 'Additional information (optional)',
			validate: (value) => {
				if (value && value.length > 2000)
					return 'Additional information must be less than 2000 characters';
			}
		});

		if (!clack.isCancel(additionalInfoInput) && additionalInfoInput) {
			additionalInfo = additionalInfoInput as string;
		}

		const privateInput = await clack.confirm({
			message: 'Do you want to make this activity private? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(privateInput)) {
			isPrivate = privateInput as boolean;
		}
	}

	if (!title || !description || !contentType || !productDescription || !timeSpent) {
		console.error(
			chalk.red(
				'Error: title, description, contentType, productDescription, and timeSpent are required'
			)
		);
		process.exit(1);
	}

	const data: Record<string, unknown> = {
		title,
		description,
		activityDate: date,
		contentType,
		productDescription,
		metrics: {
			timeSpent
		}
	};

	if (tags && tags.length > 0) data.tags = tags;
	if (additionalInfo) data.additionalInfo = additionalInfo;
	if (isPrivate !== undefined) data.private = isPrivate;

	return data;
}

async function collectGooglerInteractionData(
	options: AddOptions,
	isInteractive: boolean
): Promise<unknown> {
	let title = options.title;
	let description = options.description;
	let date = options.date || getISODate();
	let format = options.format;
	let interactionType = options.interactionType;
	let timeSpent = options.timeSpent;
	let tags = options.tags;
	let additionalInfo = options.additionalInfo;
	let additionalLinks = options.additionalLinks;
	let isPrivate = options.private;

	if (isInteractive) {
		const titleInput = await clack.text({
			message: 'Title',
			validate: (value) => {
				if (!value || value.length < 3) return 'Title must be at least 3 characters';
				if (value.length > 200) return 'Title must be less than 200 characters';
			}
		});

		if (clack.isCancel(titleInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		title = titleInput as string;

		const descriptionInput = await clack.text({
			message: 'Description',
			validate: (value) => {
				if (!value) return 'Description is required';
				if (value.length > 2000) return 'Description must be less than 2000 characters';
			}
		});

		if (clack.isCancel(descriptionInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		description = descriptionInput as string;

		const dateInput = await clack.text({
			message: 'Interaction Date (YYYY-MM-DD)',
			initialValue: date,
			validate: (value) => {
				if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
					return 'Date must be in YYYY-MM-DD format';
				}
			}
		});

		if (clack.isCancel(dateInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		date = dateInput as string;

		const formatInput = await clack.select({
			message: 'Format',
			options: INTERACTION_FORMATS.map((f) => ({ value: f, label: f }))
		});

		if (clack.isCancel(formatInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		format = formatInput as InteractionFormat;

		const interactionTypeInput = await clack.select({
			message: 'Interaction Type',
			options: INTERACTION_TYPES.map((t) => ({ value: t, label: t }))
		});

		if (clack.isCancel(interactionTypeInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		interactionType = interactionTypeInput as InteractionType;

		const timeSpentInput = await clack.text({
			message: 'Time spent (in minutes)',
			validate: (value) => {
				const num = Number(value);
				if (isNaN(num) || num < 1) return 'Must be a number greater than 0';
			}
		});

		if (clack.isCancel(timeSpentInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		timeSpent = Number(timeSpentInput);

		const shouldAddTags = await clack.confirm({
			message: 'Add tags? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(shouldAddTags) && shouldAddTags) {
			const selectedTags: string[] = [];
			let addingTags = true;

			while (addingTags) {
				const tagInput = await clack.select({
					message: `Select a tag (${selectedTags.length} selected)`,
					options: [
						{ value: '__done__', label: '✓ Done selecting tags' },
						...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
							value: t,
							label: t
						}))
					]
				});

				if (clack.isCancel(tagInput) || tagInput === '__done__') {
					addingTags = false;
				} else {
					selectedTags.push(tagInput as string);
				}
			}

			if (selectedTags.length > 0) {
				tags = selectedTags;
			}
		}

		const additionalInfoInput = await clack.text({
			message: 'Additional information (optional)',
			validate: (value) => {
				if (value && value.length > 2000)
					return 'Additional information must be less than 2000 characters';
			}
		});

		if (!clack.isCancel(additionalInfoInput) && additionalInfoInput) {
			additionalInfo = additionalInfoInput as string;
		}

		const additionalLinksInput = await clack.text({
			message: 'Additional links (optional)',
			validate: (value) => {
				if (value && value.length > 2000)
					return 'Additional links must be less than 2000 characters';
			}
		});

		if (!clack.isCancel(additionalLinksInput) && additionalLinksInput) {
			additionalLinks = additionalLinksInput as string;
		}

		const privateInput = await clack.confirm({
			message: 'Do you want to make this activity private? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(privateInput)) {
			isPrivate = privateInput as boolean;
		}
	}

	if (!title || !description || !format || !interactionType || !timeSpent) {
		console.error(
			chalk.red('Error: title, description, format, interactionType, and timeSpent are required')
		);
		process.exit(1);
	}

	const data: Record<string, unknown> = {
		title,
		description,
		activityDate: date,
		format,
		interactionType,
		metrics: {
			timeSpent
		}
	};

	if (tags && tags.length > 0) data.tags = tags;
	if (additionalInfo) data.additionalInfo = additionalInfo;
	if (additionalLinks) data.additionalLinks = additionalLinks;
	if (isPrivate !== undefined) data.private = isPrivate;

	return data;
}

async function collectStoryData(options: AddOptions, isInteractive: boolean): Promise<unknown> {
	let title = options.title;
	let description = options.description;
	let date = options.date || getISODate();
	let url = options.url;
	let whyIsSignificant = options.whyIsSignificant;
	let significanceType = options.significanceType;
	let impact = options.impact;
	let tags = options.tags;
	let additionalInfo = options.additionalInfo;
	let isPrivate = options.private;

	if (isInteractive) {
		const titleInput = await clack.text({
			message: 'Title of the story',
			validate: (value) => {
				if (!value || value.length < 3) return 'Title must be at least 3 characters';
				if (value.length > 200) return 'Title must be less than 200 characters';
			}
		});

		if (clack.isCancel(titleInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		title = titleInput as string;

		const descriptionInput = await clack.text({
			message: 'Description',
			validate: (value) => {
				if (!value) return 'Description is required';
				if (value.length > 2000) return 'Description must be less than 2000 characters';
			}
		});

		if (clack.isCancel(descriptionInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		description = descriptionInput as string;

		const dateInput = await clack.text({
			message: 'Activity Date (YYYY-MM-DD)',
			initialValue: date,
			validate: (value) => {
				if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
					return 'Date must be in YYYY-MM-DD format';
				}
			}
		});

		if (clack.isCancel(dateInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		date = dateInput as string;

		const whySignificantInput = await clack.text({
			message: 'Why is it significant?',
			validate: (value) => {
				if (!value) return 'Significance description is required';
				if (value.length > 2000) return 'Significance must be less than 2000 characters';
			}
		});

		if (clack.isCancel(whySignificantInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		whyIsSignificant = whySignificantInput as string;

		const significanceTypeInput = await clack.select({
			message: 'Significance type',
			options: SIGNIFICANCE_TYPES.map((t) => ({ value: t, label: t }))
		});

		if (clack.isCancel(significanceTypeInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		significanceType = significanceTypeInput as SignificanceType;

		const urlInput = await clack.text({
			message: 'Link',
			validate: (value) => {
				if (!value) return 'URL is required';
				if (!value.startsWith('http')) return 'URL must start with http:// or https://';
				if (value.length > 500) return 'URL must be less than 500 characters';
			}
		});

		if (clack.isCancel(urlInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		url = urlInput as string;

		const impactInput = await clack.text({
			message: 'Impact (views, reads, attendees, etc.)',
			validate: (value) => {
				const num = Number(value);
				if (isNaN(num) || num < 1) return 'Must be a number greater than 0';
			}
		});

		if (clack.isCancel(impactInput)) {
			clack.cancel('Operation cancelled.');
			process.exit(0);
		}

		impact = Number(impactInput);

		const shouldAddTags = await clack.confirm({
			message: 'Add tags? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(shouldAddTags) && shouldAddTags) {
			const selectedTags: string[] = [];
			let addingTags = true;

			while (addingTags) {
				const tagInput = await clack.select({
					message: `Select a tag (${selectedTags.length} selected)`,
					options: [
						{ value: '__done__', label: '✓ Done selecting tags' },
						...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
							value: t,
							label: t
						}))
					]
				});

				if (clack.isCancel(tagInput) || tagInput === '__done__') {
					addingTags = false;
				} else {
					selectedTags.push(tagInput as string);
				}
			}

			if (selectedTags.length > 0) {
				tags = selectedTags;
			}
		}

		const additionalInfoInput = await clack.text({
			message: 'Additional information (optional)',
			validate: (value) => {
				if (value && value.length > 2000)
					return 'Additional information must be less than 2000 characters';
			}
		});

		if (!clack.isCancel(additionalInfoInput) && additionalInfoInput) {
			additionalInfo = additionalInfoInput as string;
		}

		const privateInput = await clack.confirm({
			message: 'Do you want to make this activity private? (optional)',
			initialValue: false
		});

		if (!clack.isCancel(privateInput)) {
			isPrivate = privateInput as boolean;
		}
	}

	if (!title || !description || !whyIsSignificant || !significanceType || !url || !impact) {
		console.error(
			chalk.red(
				'Error: title, description, whyIsSignificant, significanceType, url, and impact are required'
			)
		);
		process.exit(1);
	}

	const data: Record<string, unknown> = {
		title,
		description,
		activityDate: date,
		whyIsSignificant,
		significanceType,
		activityUrl: url,
		metrics: {
			impact
		}
	};

	if (tags && tags.length > 0) data.tags = tags;
	if (additionalInfo) data.additionalInfo = additionalInfo;
	if (isPrivate !== undefined) data.private = isPrivate;

	return data;
}
