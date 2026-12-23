import { describe, expect, it } from 'vitest';
import { fromJson, fromOptions, matchValue, merge, prepare } from '../src/lib/data.js';
import { DRAFT_TAGS, ACTIVITY_TAGS } from '../src/lib/tags.js';
import { CONTENT_TYPES, DRAFT_TYPES, FIELDS } from '../src/lib/schema.js';

describe('tags', () => {
	it('has the 86 draft tags and 331 activity tags from the docs', () => {
		expect(DRAFT_TAGS).toHaveLength(86);
		expect(ACTIVITY_TAGS).toHaveLength(331);
	});
	it('keeps the trailing spaces Advocu uses', () => {
		expect(DRAFT_TAGS).toContain('Cloud - BigQuery ');
		expect(DRAFT_TAGS).toContain('Cloud - Conversational Data Analytics ');
	});
	it('matches tags ignoring case and spacing', () => {
		expect(matchValue('cloud - bigquery', DRAFT_TAGS)).toBe('Cloud - BigQuery ');
		expect(matchValue('ai  -  gemini', DRAFT_TAGS)).toBe('AI - Gemini');
		expect(matchValue('AI - LLM', DRAFT_TAGS)).toBeUndefined();
	});
});

describe('schema', () => {
	it('covers every draft type', () => {
		for (const t of DRAFT_TYPES) expect(FIELDS[t].length).toBeGreaterThan(5);
	});
	it('uses the current content types', () => {
		expect(CONTENT_TYPES).toContain('Code contribution');
		expect(CONTENT_TYPES).not.toContain('Console Projects');
	});
});

describe('fromOptions', () => {
	it('nests metrics and splits tags', () => {
		const d = fromOptions('content-creation', { title: 'Hello', readers: '1,200', tags: 'AI, Open Source' });
		expect(d).toEqual({ title: 'Hello', metrics: { readers: 1200 }, tags: ['AI', 'Open Source'] });
	});
	it('ignores flags the type does not have', () => {
		expect(fromOptions('stories', { title: 'Hey', date: '2026-01-01', readers: 5 })).toEqual({ title: 'Hey' });
	});
});

describe('fromJson', () => {
	it('reads flat and nested shapes', () => {
		const flat = fromJson('public-speaking', { type: 'public-speaking', title: 'Talk', attendees: 50, date: '2026-02-01', url: 'https://x.dev' });
		const nested = fromJson('public-speaking', { data: { title: 'Talk', metrics: { attendees: 50 }, activityDate: '2026-02-01', activityUrl: 'https://x.dev' } });
		expect(flat).toEqual(nested);
	});
	it('keeps unknown keys so validation reports them', () => {
		const d = fromJson('stories', { title: 'Story', nope: 1, metrics: { readers: 3 } });
		expect(prepare('stories', d, 'draft').errors).toEqual([
			'nope: not a stories field',
			'metrics.readers: not a stories metric'
		]);
	});
});

describe('prepare', () => {
	it('canonicalises enums and tags', () => {
		const { data, errors } = prepare(
			'content-creation',
			{ title: 'Post', contentType: 'code CONTRIBUTION', tags: ['ai - gemini', 'AI - Gemini'] },
			'draft'
		);
		expect(errors).toEqual([]);
		expect(data.contentType).toBe('Code contribution');
		expect(data.tags).toEqual(['AI - Gemini']);
	});
	it('enforces the documented limits', () => {
		const { errors } = prepare(
			'public-speaking',
			{
				title: 'ab',
				description: 'x'.repeat(2001),
				activityDate: '2026-13-45',
				activityUrl: 'example.com',
				metrics: { attendees: 0 },
				eventFormat: 'Virtual',
				city: 'Lahore',
				tags: ['AI - LLM']
			},
			'draft'
		);
		expect(errors).toEqual([
			'title: at least 3 characters',
			'description: at most 2000 characters (has 2001)',
			'activityDate: must be a date like 2026-01-31',
			'metrics.attendees: must be 1 or more',
			'city: only allowed when eventFormat is In-Person or Hybrid',
			'activityUrl: must start with http:// or https://',
			'tags: "AI - LLM" is not a valid tag (run: gdec tags)'
		]);
	});
	it('allows in-person attendees only for hybrid events', () => {
		expect(prepare('workshop', { title: 'Workshop', eventFormat: 'Hybrid', inPersonAttendees: 3 }, 'draft').errors).toEqual([]);
		expect(prepare('workshop', { title: 'Workshop', eventFormat: 'In-Person', inPersonAttendees: 3 }, 'draft').errors).toHaveLength(1);
	});
	it('checks updates against the current event format and accepts legacy tags', () => {
		expect(prepare('public-speaking', { city: 'Lahore' }, 'update', { eventFormat: 'Virtual' }).errors).toHaveLength(1);
		expect(prepare('public-speaking', { city: 'Lahore' }, 'update', { eventFormat: 'In-Person' }).errors).toEqual([]);
		expect(prepare('public-speaking', { tags: ['AI - LLM'] }, 'update').errors).toEqual([]);
	});
});

describe('merge', () => {
	it('merges metrics from both sides', () => {
		expect(merge({ title: 'a', metrics: { readers: 1 } }, { metrics: { readers: 2 }, tags: ['AI'] })).toEqual({
			title: 'a',
			metrics: { readers: 2 },
			tags: ['AI']
		});
	});
});

import { isSameActivity } from '../src/lib/store.js';

describe('isSameActivity', () => {
	it('matches on title, or URL and date together', () => {
		expect(isSameActivity({ title: 'Talk A' }, { title: ' talk a ' })).toBe(true);
		const talks = 'https://ahmadawais.com/talks/';
		expect(isSameActivity({ title: 'A', url: talks, date: '2026-01-12' }, { title: 'B', url: talks, date: '2019-12-08' })).toBe(false);
		expect(isSameActivity({ title: 'A', url: talks, date: '2026-01-12' }, { title: 'B', url: talks, date: '2026-01-12' })).toBe(true);
	});
});
