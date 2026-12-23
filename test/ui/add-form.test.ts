import { describe, expect, it, vi } from 'vitest';
import { createTestApp, widthOf } from 'tui';
import { addFormApp, fits, type FormOptions } from '../../src/ui/add-form.js';
import { expectBoxesAligned } from './boxes.js';

const talk = {
	title:
		'Building delightful command line tools with Gemini, TypeScript and a terminal UI that measures columns',
	description:
		'A talk about agents in the terminal.\nWide characters such as 漢字 and emoji 🎉 take two columns each.',
	eventFormat: 'Hybrid',
	country: 'United States',
	city: 'San Francisco',
	inPersonAttendees: 200,
	metrics: { attendees: 420 },
	activityUrl:
		'https://example.com/talks/building-delightful-command-line-tools-with-gemini-and-typescript',
	tags: ['AI - Gemini', 'Build with AI', 'Web - AI for Web Developers']
};

const open = (over: Partial<FormOptions> = {}, columns = 120, rows = 36) => {
	const onExit = vi.fn();
	const submit = vi.fn(async () => ({ id: 'draft-1' }));
	const options: FormOptions = {
		mode: 'draft',
		submit,
		onExit,
		depth: 'truecolor',
		now: '2026-12-23',
		...over
	};
	const { app, state } = addFormApp(options);
	const test = createTestApp({ columns, rows, ...app });
	test.advance(1000);
	return {
		test,
		state,
		onExit: (over.onExit ?? onExit) as ReturnType<typeof vi.fn>,
		submit: (over.submit ?? submit) as ReturnType<typeof vi.fn>
	};
};

const screen = (test: ReturnType<typeof createTestApp>) => test.screen().join('\n');
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('add form layout', () => {
	for (const columns of [56, 100, 140]) {
		for (const rows of [24, 40]) {
			it(`${columns}×${rows}: no line overflows and boxes line up`, () => {
				const { test } = open({ type: 'public-speaking', data: talk }, columns, rows);
				const lines = test.screen();
				expect(lines).toHaveLength(rows);
				for (const line of lines) expect(widthOf(line), line).toBeLessThanOrEqual(columns);
				expect(fits(lines, columns)).toBe(true);
				if (columns >= 100 || rows >= 40) {
					expect(screen(test)).toContain('● Preview');
					expect(expectBoxesAligned(lines)).toBeGreaterThanOrEqual(1);
				}
			});
		}
	}

	it('puts the preview beside the form from 100 columns, under it below that', () => {
		const wide = open({ type: 'content-creation', data: { title: 'Post' } }, 100, 36).test.screen();
		expect(wide[wide.findIndex((line) => line.includes('Title'))]).toContain('● Preview');
		const narrow = open(
			{ type: 'content-creation', data: { title: 'Post' } },
			90,
			50
		).test.screen();
		expect(narrow.findIndex((line) => line.includes('● Preview'))).toBeGreaterThan(
			narrow.findIndex((line) => line.includes('Private'))
		);
	});

	it('uses short labels under 60 columns', () => {
		const all = screen(open({ type: 'stories' }, 50, 40).test);
		expect(all).toContain('Why it');
		expect(all).not.toContain('Why it matters');
	});
});

describe('add form flow', () => {
	it('starts with the type picker, then shows that type’s fields', () => {
		const { test, state } = open();
		expect(screen(test)).toContain('What did you do?');
		expect(screen(test)).toContain('Fields for content-creation');
		test.press('2');
		test.press('enter');
		expect(state.type).toBe('public-speaking');
		const all = screen(test);
		expect(all).toContain('New draft · Public speaking (talks)');
		expect(all).toContain('Attendees');
		expect(all).toContain('2026-12-23');
		expect(all).not.toContain('Country');
	});

	it('shows location fields once the format is In-Person, and in-person attendees for Hybrid', () => {
		const { test, state } = open({
			type: 'workshop',
			data: { title: 'Codelab' }
		});
		test.focus('eventFormat');
		test.press('right');
		expect(state.values.eventFormat).toBe('In-Person');
		expect(screen(test)).toContain('Country');
		expect(screen(test)).not.toContain('In person');
		test.press('right');
		test.press('right');
		expect(state.values.eventFormat).toBe('Hybrid');
		expect(screen(test)).toContain('In person');
	});

	it('picks tags from a grouped, filtered list', () => {
		const { test, state } = open({
			type: 'content-creation',
			data: { title: 'Post' }
		});
		test.focus('tags');
		test.press('enter');
		expect(screen(test)).toContain('type to filter');
		test.type('firestore');
		const all = screen(test);
		expect(all).toContain('Cloud - Cloud Firestore');
		expect(all).not.toContain('AI - Gemini');
		test.press('space');
		test.press('down');
		test.press('space');
		test.press('enter');
		expect(state.values.tags).toEqual(['Cloud - Cloud Firestore', 'Firebase - Firestore']);
		expect(screen(test)).toContain('#Cloud - Cloud Firestore');
	});

	it('shows problems under their fields on submit, and does not send', () => {
		const { test, submit } = open({
			type: 'public-speaking',
			data: { activityUrl: 'example.com' }
		});
		test.press('ctrl+s');
		const all = screen(test);
		expect(all).toContain('✖ A title is required');
		expect(all).toContain('✖ Must start with http:// or https://');
		expect(all).toContain('to fix before submitting');
		expect(submit).not.toHaveBeenCalled();
	});

	it('confirms, sends, and shows the draft id with where to submit it', async () => {
		const { test, submit, onExit } = open({
			type: 'public-speaking',
			data: talk
		});
		test.press('ctrl+s');
		expect(screen(test)).toContain('Create this draft in Advocu?');
		test.press('y');
		await flush();
		test.advance(100);
		expect(submit).toHaveBeenCalledTimes(1);
		const [type, data] = submit.mock.calls[0];
		expect(type).toBe('public-speaking');
		expect(data).toMatchObject({
			eventFormat: 'Hybrid',
			city: 'San Francisco',
			inPersonAttendees: 200,
			metrics: { attendees: 420 }
		});
		const all = screen(test);
		expect(all).toContain('Draft created in Advocu');
		expect(all).toContain('id draft-1');
		expect(all).toContain('app.advocu.com/activities');
		test.press('x');
		expect(onExit).toHaveBeenCalledWith(
			expect.objectContaining({ status: 'done', outcome: { id: 'draft-1' } })
		);
	});

	it('warns in the confirm step when the draft was already sent', () => {
		const { test } = open({
			type: 'stories',
			data: { title: 'Story' },
			duplicate: () => 'You already sent this draft on 2026-12-01 (id d0).'
		});
		test.press('ctrl+s');
		expect(screen(test)).toContain('You already sent this draft');
		expect(screen(test)).toContain('send again');
	});

	it('closes with the request on a dry run, without sending', () => {
		const { test, submit, onExit } = open({
			type: 'stories',
			data: { title: 'Story' },
			dryRun: true
		});
		test.press('ctrl+s');
		test.press('enter');
		expect(submit).not.toHaveBeenCalled();
		expect(onExit).toHaveBeenCalledWith({
			status: 'done',
			type: 'stories',
			data: { title: 'Story', private: false },
			outcome: null
		});
	});

	it('goes back to the type picker with esc, and cancels from there or with ctrl+c', () => {
		const { test, state, onExit } = open();
		test.press('enter');
		expect(state.phase).toBe('editing');
		test.press('escape');
		expect(state.phase).toBe('type');
		test.press('escape');
		expect(onExit).toHaveBeenCalledWith({ status: 'cancelled' });

		const other = open({ type: 'stories' });
		other.test.press('ctrl+c');
		expect(other.onExit).toHaveBeenCalledWith({ status: 'cancelled' });
	});

	it('keeps what was typed in shared fields when the type changes', () => {
		const { test, state } = open();
		test.press('enter');
		test.type('Shared title');
		test.press('escape');
		test.press('3');
		test.press('enter');
		expect(state.type).toBe('workshop');
		expect(state.values.title).toBe('Shared title');
	});

	it('scrolls a long form so the focused field stays in view', () => {
		const { test } = open({ type: 'public-speaking', data: talk }, 100, 18);
		for (let i = 0; i < 13; i++) test.press('tab');
		expect(screen(test)).toContain('› Private');
		expect(fits(test.screen(), 100)).toBe(true);
	});
});

describe('update form', () => {
	const activity = {
		title: 'Old talk',
		eventFormat: 'Virtual',
		metrics: { attendees: 10 },
		tags: ['AI - Agents']
	};

	it('picks fields first, then edits only those, and sends only them', async () => {
		const submit = vi.fn(async () => ({ id: 'act-1' }));
		const { test, state } = open({
			mode: 'update',
			type: 'public-speaking',
			data: activity,
			activity: { id: 'act-1', title: 'Old talk' },
			eventFormat: 'Virtual',
			submit
		});
		expect(screen(test)).toContain('Which fields do you want to change?');
		expect(screen(test)).toContain('Old talk');
		test.press('space'); // Title
		test.press('down');
		test.press('down');
		test.press('down');
		test.press('space'); // Attendees
		test.press('enter');
		expect(state.phase).toBe('editing');
		expect(screen(test)).not.toContain('Description   ');
		test.type(' (2026)');
		test.press('ctrl+s');
		expect(screen(test)).toContain('Update this activity in Advocu?');
		test.press('y');
		await flush();
		expect(submit).toHaveBeenCalledWith('public-speaking', {
			title: 'Old talk (2026)',
			metrics: { attendees: 10 }
		});
	});
});
