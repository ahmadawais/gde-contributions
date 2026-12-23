import { describe, expect, it } from 'vitest';
import { DRAFT_TYPES, FIELDS } from '../src/lib/schema.js';
import {
	checkForm,
	editorOf,
	formData,
	initialValues,
	shortLabel,
	tagGroups,
	tagRows,
	tinyLabel,
	toggleTag,
	visibleFields
} from '../src/ui/form-fields.js';

const paths = (fields: { path: string }[]) => fields.map((field) => field.path);
const LOCATION = ['country', 'city', 'cityState', 'cityPlaceId'];

describe('form fields come from the schema', () => {
	it('gives every field of every type an editor and a short label', () => {
		for (const type of DRAFT_TYPES) {
			for (const field of FIELDS[type]) {
				expect(['line', 'area', 'choice', 'tags']).toContain(editorOf(field));
				expect(shortLabel(field).length, `${type} ${field.path}`).toBeLessThanOrEqual(14);
				expect(tinyLabel(field).length).toBeLessThanOrEqual(7);
			}
		}
	});

	it('edits text as an area, choices and flags as a choice, tags with the picker', () => {
		const byPath = Object.fromEntries(
			FIELDS['public-speaking'].map((field) => [field.path, editorOf(field)])
		);
		expect(byPath).toMatchObject({
			title: 'line',
			description: 'area',
			eventFormat: 'choice',
			private: 'choice',
			tags: 'tags',
			'metrics.attendees': 'line'
		});
	});
});

describe('which fields show', () => {
	it('shows location fields only for In-Person or Hybrid events', () => {
		const none = paths(visibleFields('public-speaking', {}));
		for (const path of [...LOCATION, 'inPersonAttendees']) expect(none).not.toContain(path);
		expect(paths(visibleFields('public-speaking', { eventFormat: 'Virtual' }))).not.toContain(
			'city'
		);

		const inPerson = paths(visibleFields('workshop', { eventFormat: 'In-Person' }));
		for (const path of LOCATION) expect(inPerson).toContain(path);
		expect(inPerson).not.toContain('inPersonAttendees');
	});

	it('shows in-person attendees only for Hybrid events', () => {
		expect(paths(visibleFields('mentoring', { eventFormat: 'Hybrid' }))).toContain(
			'inPersonAttendees'
		);
		// Case and spacing do not matter, as with flags.
		expect(paths(visibleFields('mentoring', { eventFormat: 'hybrid' }))).toContain(
			'inPersonAttendees'
		);
	});

	it('keeps schema order', () => {
		const shown = paths(visibleFields('public-speaking', { eventFormat: 'Hybrid' }));
		expect(shown).toEqual(paths(FIELDS['public-speaking']));
	});

	it('updating shows only the picked fields, and the activity format decides location fields', () => {
		expect(
			paths(
				visibleFields('public-speaking', {}, { only: ['title', 'city'], eventFormat: 'In-Person' })
			)
		).toEqual(['title', 'city']);
		expect(
			paths(
				visibleFields('public-speaking', {}, { only: ['title', 'city'], eventFormat: 'Virtual' })
			)
		).toEqual(['title']);
		// Picking the format brings the location fields along when it allows them.
		const withFormat = paths(
			visibleFields('public-speaking', { eventFormat: 'Hybrid' }, { only: ['eventFormat'] })
		);
		expect(withFormat).toEqual(['eventFormat', ...LOCATION, 'inPersonAttendees']);
	});
});

describe('values', () => {
	it('starts a new draft with today and matches flags to Advocu spelling', () => {
		const values = initialValues(
			'public-speaking',
			{
				title: 'T',
				eventFormat: 'in-person',
				tags: ['ai - gemini', 'Not a tag'],
				metrics: { attendees: 30 }
			},
			'draft',
			'2026-12-23'
		);
		expect(values.activityDate).toBe('2026-12-23');
		expect(values.eventFormat).toBe('In-Person');
		expect(values.tags).toEqual(['AI - Gemini', 'Not a tag']);
		expect(values['metrics.attendees']).toBe('30');
		expect(values.private).toBe(false);
	});

	it('does not invent a date when updating, or for types without one', () => {
		expect(initialValues('public-speaking', {}, 'update').activityDate).toBe('');
		expect(initialValues('stories', {}, 'draft').activityDate).toBeUndefined();
	});

	it('sends filled fields, numbers as numbers, and the private flag', () => {
		const fields = visibleFields('public-speaking', {
			eventFormat: 'Virtual'
		});
		const data = formData(
			fields,
			{
				title: 'Talk',
				'metrics.attendees': '1,200',
				eventFormat: 'Virtual',
				description: ' ',
				tags: [],
				private: false
			},
			'draft'
		);
		expect(data).toEqual({
			title: 'Talk',
			metrics: { attendees: 1200 },
			eventFormat: 'Virtual',
			private: false
		});
	});

	it('clears tags when an update empties them', () => {
		const fields = visibleFields('workshop', {}, { only: ['tags'] });
		expect(formData(fields, { tags: [] }, 'update')).toEqual({ tags: [] });
	});
});

describe('checkForm', () => {
	it('needs a title for a draft and puts each problem under its field', () => {
		const fields = visibleFields('public-speaking', {
			eventFormat: 'In-Person'
		});
		const check = checkForm(
			'public-speaking',
			fields,
			{
				title: '',
				activityUrl: 'example.com',
				activityDate: '2026-13-45',
				'metrics.attendees': 'many',
				eventFormat: 'In-Person',
				tags: ['Nope']
			},
			'draft'
		);
		expect(check.byField.title).toMatch(/title is required/);
		expect(check.byField.activityUrl).toMatch(/http/);
		expect(check.byField.activityDate).toMatch(/date/);
		expect(check.byField['metrics.attendees']).toMatch(/whole number/);
		expect(check.byField.tags).toMatch(/not a valid tag/);
		expect(check.other).toEqual([]);
	});

	it('passes a complete draft and normalises it', () => {
		const fields = visibleFields('content-creation', {});
		const check = checkForm(
			'content-creation',
			fields,
			{
				title: 'My article',
				contentType: 'articles',
				'metrics.readers': '900',
				tags: ['AI - Gemini'],
				private: false
			},
			'draft'
		);
		expect(check.all).toEqual([]);
		expect(check.data).toEqual({
			title: 'My article',
			contentType: 'Articles',
			metrics: { readers: 900 },
			tags: ['AI - Gemini'],
			private: false
		});
	});

	it('does not need a title when updating, and checks update tags against all activity tags', () => {
		const fields = visibleFields('workshop', {}, { only: ['tags'] });
		expect(checkForm('workshop', fields, { tags: ['AI - Agents'] }, 'update').all).toEqual([]);
		expect(
			checkForm('workshop', fields, { tags: ['AI - Agents'] }, 'draft').byField.tags
		).toBeDefined();
	});
});

describe('tag picker', () => {
	it('groups tags by prefix', () => {
		const groups = tagGroups('draft');
		const ai = groups.find((group) => group.name === 'AI')!;
		expect(ai.tags).toContain('AI - Gemini');
		expect(groups.reduce((sum, group) => sum + group.tags.length, 0)).toBe(86);
	});

	it('heads groups of more than one tag and filters by tag or group name', () => {
		const rows = tagRows('draft');
		expect(rows[0]).toEqual({ kind: 'group', name: 'AI', count: 18 });
		expect(rows.filter((row) => row.kind === 'tag')).toHaveLength(86);
		// A lone tag has no heading.
		const build = rows.findIndex((row) => row.kind === 'tag' && row.tag === 'Build with AI');
		expect(rows[build - 1].kind).toBe('tag');

		const firestore = tagRows('draft', 'firestore').filter((row) => row.kind === 'tag');
		expect(firestore.map((row) => row.kind === 'tag' && row.tag)).toEqual([
			'Cloud - Cloud Firestore',
			'Firebase - Firestore'
		]);
		expect(tagRows('draft', 'firebase').filter((row) => row.kind === 'tag').length).toBeGreaterThan(
			10
		);
		expect(tagRows('draft', 'zzz')).toEqual([]);
	});

	it('toggles a tag in the order picked', () => {
		expect(toggleTag(['A'], 'B')).toEqual(['A', 'B']);
		expect(toggleTag(['A', 'B'], 'A')).toEqual(['B']);
	});
});
