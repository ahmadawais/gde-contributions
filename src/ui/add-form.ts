/**
 * `gdec add` and `gdec update` in a terminal: one full-screen form on the alternate screen.
 *
 * Adding starts with a type picker. Updating starts with a field picker. Then every field shows
 * at once, generated from `FIELDS[type]`, with a live preview card beside it (or under it on
 * narrow terminals). Ctrl+S asks to confirm, then the form sends, shows the result, and gives
 * the terminal back.
 *
 *   tab / shift+tab (or ↑/↓)  move between fields     enter  next field (a new line in text areas)
 *   ←/→ or space              change a choice          enter on Tags  open the tag picker
 *   ctrl+s                    submit                   esc  back (or cancel)
 */
import {
	type AppOptions,
	asciiGlyphs,
	type ChangeDetails,
	controllable,
	definePrimitive,
	Dialog,
	drawBox,
	type Frame,
	type Key,
	matchesShortcut,
	mergeStyles,
	paint,
	type PrimitiveContext,
	type Rect,
	type RootProps,
	runApp,
	type StyleInput,
	text,
	Textarea,
	type Theme,
	truncate,
	widthOf,
	wrapTextRows
} from 'tui';
import type { Data, Mode } from '../lib/data.js';
import { DRAFT_TYPES, FIELDS, TYPE_LABELS, type DraftType, type Field } from '../lib/schema.js';
import { clampLines } from './fit.js';
import {
	checkForm,
	displayValue,
	editorOf,
	eventFormatOf,
	type FormValues,
	initialValues,
	isFilled,
	isShownFor,
	shortLabel,
	tagRows,
	tinyLabel,
	today,
	toggleTag,
	visibleFields
} from './form-fields.js';
import { LOGO_SMALL } from './logo-art.js';
import { drawLogo, LOGO_DONE, type LogoDepth, logoLook } from './logo.js';
import {
	badge,
	G,
	glyph,
	GOOGLE,
	type Hex,
	mix,
	spinColor,
	surface,
	theme,
	typeMeta
} from './palette.js';
import { terminalInput } from './stdin.js';

export const ACTIVITIES_URL = 'app.advocu.com/activities';

export interface SubmitOutcome {
	/** The new draft's id, or the updated activity's. */
	id: string;
}

export type FormExit =
	| {
			status: 'done';
			type: DraftType;
			data: Data;
			outcome: SubmitOutcome | null;
	  }
	| { status: 'cancelled' }
	| { status: 'error'; error: unknown };

export interface FormOptions {
	/** `draft` adds a draft; `update` changes a submitted activity. */
	mode: Mode;
	/** The type, when flags gave it (adding) or the activity has it (updating). */
	type?: DraftType;
	/** Prefill: flags and `--json` when adding, the activity's data when updating. */
	data?: Data;
	/** Updating: the activity being changed. */
	activity?: { id: string; title: string };
	/** Updating: the activity's current event format. */
	eventFormat?: string;
	/** Updating: fields to edit, skipping the field picker. */
	only?: string[];
	/** A warning for the confirm step, e.g. that this draft was already sent. */
	duplicate?: (type: DraftType, data: Data) => string | undefined;
	/** Validate and close without sending: the command prints the request. */
	dryRun?: boolean;
	/** Sends the draft or the update. Called after the confirm step. */
	submit: (type: DraftType, data: Data) => Promise<SubmitOutcome>;
	onExit: (exit: FormExit) => void;
	unicode?: boolean;
	depth?: LogoDepth;
	/** Today, as YYYY-MM-DD: the default date of a new draft. */
	now?: string;
}

type Phase = 'type' | 'fields' | 'editing' | 'confirm' | 'saving' | 'done';

// A horizontal choice, ‹ value ›, that ←/→ (or space) change.

interface ChoiceItem {
	value: string;
	label: string;
	color?: Hex;
}

interface ChoiceProps extends RootProps {
	items: readonly ChoiceItem[];
	value?: string;
	onValueChange?: (value: string, details: ChangeDetails) => void;
	unicode?: boolean;
	background?: StyleInput;
}

export const Choice = definePrimitive({
	name: 'choice',
	state: (context: PrimitiveContext<ChoiceProps>) => ({
		value: controllable(
			context,
			'value',
			(props) => props.value,
			context.props().value ?? context.props().items[0]?.value ?? '',
			(props, value, details) => props.onValueChange?.(value, details)
		)
	}),
	api: () => ({}),
	slots: (slot, Root) => {
		const Field = slot('field', {
			focusable: true,
			keys: (key, part) => {
				const items = part.props.items;
				if (items.length === 0) return false;
				const current = items.findIndex((item) => item.value === part.state.value.get());
				const char = key.name === 'char' && !key.ctrl && !key.alt ? key.text : '';
				let by = 0;
				if (key.name === 'left' || char === 'h') by = -1;
				else if (key.name === 'right' || char === 'l' || char === ' ') by = 1;
				if (by === 0) return false;
				const next =
					current < 0
						? items[by > 0 ? 0 : items.length - 1]
						: items[(current + by + items.length) % items.length];
				part.state.value.set(next.value, 'item-press', key);
				return true;
			},
			draw: (part) => {
				const { frame, rect } = part;
				const unicode = part.props.unicode !== false;
				const item = part.props.items.find(
					(candidate) => candidate.value === part.state.value.get()
				);
				const arrow = {
					fg: part.focused ? G.blue : G.border,
					bold: true
				};
				let x = text(frame, rect.x, rect.y, unicode ? '‹ ' : '< ', arrow);
				const label = truncate(
					item?.label ?? part.state.value.get() ?? '',
					Math.max(1, rect.columns - 4)
				);
				x = text(frame, x, rect.y, label, {
					fg: item?.color ?? G.red,
					bold: part.focused
				});
				text(frame, x, rect.y, unicode ? ' ›' : ' >', arrow);
			}
		});
		return { Root, Field };
	}
});

// The tags field: shows the picked tags; Enter or Space opens the picker.

interface TagsFieldProps extends RootProps {
	tags: readonly string[];
	placeholder: string;
	onOpen: () => void;
	ellipsis: string;
}

export const TagsField = definePrimitive({
	name: 'tags',
	state: (_context: PrimitiveContext<TagsFieldProps>) => ({}),
	api: () => ({}),
	slots: (slot, Root) => {
		const Field = slot('field', {
			focusable: true,
			keys: (key, part) => {
				if (key.name === 'enter' || (key.name === 'char' && key.text === ' ')) {
					part.props.onOpen();
					return true;
				}
				return false;
			},
			draw: (part) => {
				const { frame, rect } = part;
				const props = part.props;
				paint(frame, rect, surface.raised);
				if (!props.tags.length) {
					text(
						frame,
						rect.x,
						rect.y,
						truncate(props.placeholder, rect.columns),
						mergeStyles(surface.raised, { fg: G.muted })
					);
					return;
				}
				clampLines(
					props.tags.map((tag) => tag.trim()).join(', '),
					rect.columns,
					rect.rows,
					props.ellipsis
				).forEach((line, i) =>
					text(frame, rect.x, rect.y + i, line, mergeStyles(surface.raised, { fg: G.yellow }))
				);
			}
		});
		return { Root, Field };
	}
});

// The preview card.

const metricWords: Record<string, (n: string) => string> = {
	'metrics.attendees': (n) => `${n} attendees`,
	'metrics.readers': (n) => `${n} readers`,
	'metrics.timeSpent': (n) => `${n} min`,
	'metrics.impact': (n) => `impact ${n}`,
	inPersonAttendees: (n) => `${n} in person`
};

const formatNumber = (value: string) => {
	const n = Number(value.replace(/[,_\s]/g, ''));
	return Number.isFinite(n) && value.trim() ? n.toLocaleString('en-US') : value;
};

export interface PreviewInput {
	type: DraftType;
	fields: readonly Field[];
	values: FormValues;
	mode: Mode;
}

/** Draw the card inside `rect` (border included). Returns the rows it used. */
export const drawPreviewCard = (
	frame: Frame,
	rect: Rect,
	card: PreviewInput,
	unicode: boolean
): number => {
	if (rect.rows < 3 || rect.columns < 12) return 0;
	const g = glyph(unicode);
	const ellipsis = unicode ? '…' : '.';
	const meta = typeMeta(card.type);
	const v = (path: string) => displayValue({ path } as Field, card.values[path]);
	const box = drawBox(frame.cells, rect, {
		border: unicode ? 'rounded' : 'ascii',
		title: `${unicode ? '●' : '*'} Preview`,
		style: frame.styles.style({ fg: G.border }),
		titleStyle: frame.styles.style({ fg: G.blue, bold: true })
	});
	const inner = {
		x: box.x + 1,
		y: box.y,
		columns: box.columns - 2,
		rows: box.rows
	};
	if (inner.columns < 4 || inner.rows < 1) return rect.rows;
	let y = inner.y;
	const last = inner.y + inner.rows;
	const line = (value: string, style: StyleInput) => {
		if (y >= last) return;
		text(frame, inner.x, y++, truncate(value, inner.columns, ellipsis), style);
	};
	const shown = new Set(card.fields.map((field) => field.path));
	const has = (path: string) => shown.has(path) && isFilled(card.values[path]);

	// Type badge on the left, date on the right.
	const date = has('activityDate') ? v('activityDate').slice(0, 10) : '';
	const dateWidth = widthOf(date);
	text(
		frame,
		inner.x,
		y,
		truncate(
			`${badge(card.type, unicode)} ${card.type}`,
			Math.max(1, inner.columns - dateWidth - 1),
			ellipsis
		),
		{
			fg: meta.color,
			bold: true
		}
	);
	if (date && dateWidth < inner.columns - 4)
		text(frame, inner.x + inner.columns - dateWidth, y, date, {
			fg: G.green
		});
	y++;

	const title = has('title') ? v('title').trim() : '';
	for (const value of clampLines(title || 'Untitled', inner.columns, 3, ellipsis)) {
		line(value, { fg: title ? G.bright : G.muted, bold: true });
	}

	// Facts: choices, the place, and the numbers, joined with dots.
	const facts: string[] = [];
	for (const field of card.fields) {
		if (!has(field.path)) continue;
		if (field.kind === 'enum') facts.push(v(field.path));
		if (field.path === 'productDescription') facts.push(v(field.path));
	}
	const place = ['city', 'cityState', 'country'].filter(has).map(v).join(', ');
	if (place) facts.push(place);
	for (const [path, words] of Object.entries(metricWords))
		if (has(path)) facts.push(words(formatNumber(v(path))));
	if (card.values.private === true && shown.has('private'))
		facts.push(`${unicode ? '🔒 ' : ''}private`);
	for (const value of clampLines(facts.join(` ${g.dot} `) || ' ', inner.columns, 3, ellipsis)) {
		line(value, { fg: G.muted });
	}

	const url = has('activityUrl') ? v('activityUrl').trim() : '';
	const tags = has('tags')
		? (card.values.tags as string[]).map((tag) => `#${tag.trim()}`).join('  ')
		: '';
	const urlLines = url ? clampLines(url, inner.columns, 2, ellipsis) : [];
	const tagLines = tags ? clampLines(tags, inner.columns, 2, ellipsis) : [];
	const tail = urlLines.length + tagLines.length;

	// The description and the other long texts get the rows left over.
	const body = ['description', 'whyIsSignificant', 'additionalInfo', 'additionalLinks']
		.filter(has)
		.map((path) => v(path).trim())
		.join('\n\n');
	if (y < last - tail - 1) y++;
	const room = Math.max(0, last - y - tail - (tail > 0 ? 1 : 0));
	for (const value of clampLines(body || 'No description yet', inner.columns, room, ellipsis)) {
		line(value, { fg: body ? G.fg : G.muted });
	}
	if (room > 0 && tail > 0 && y < last - tail) y++;
	for (const value of urlLines) line(value, { fg: G.blueLight, underline: true });
	for (const value of tagLines) line(value, { fg: G.yellow });
	return rect.rows;
};

/** Rows a card wants at `columns` wide. */
export const previewHeight = (card: PreviewInput, columns: number) => {
	const inner = Math.max(4, columns - 4);
	const lines = (value: string, max: number) =>
		Math.min(max, clampLines(value || ' ', inner, max).length);
	const text = (path: string) => displayValue({ path } as Field, card.values[path]);
	const body = ['description', 'whyIsSignificant', 'additionalInfo', 'additionalLinks']
		.map(text)
		.filter(Boolean)
		.join('\n\n');
	const tags = ((card.values.tags as string[]) ?? []).map((tag) => `#${tag.trim()}`).join('  ');
	const facts = 2; // choices, place and numbers, as drawn they often wrap once
	return (
		2 +
		1 +
		lines(text('title'), 3) +
		facts +
		1 +
		lines(body, 8) +
		1 +
		lines(text('activityUrl'), 2) +
		lines(tags, 2)
	);
};

/** Rows each editor grows to before it shows "N lines". */
const maxRows = (field: Field): number =>
	field.path === 'description'
		? 4
		: field.kind === 'text'
			? 2
			: field.path === 'title' || field.kind === 'url'
				? 2
				: 1;

const PREVIEW_MIN = 8;

const formTheme: Theme = { ...theme, surface: { bg: G.raised, fg: G.bright } };

const on = (base: StyleInput, over: StyleInput) => mergeStyles(base, over);

/** The form as a tui app, so tests can drive it with `createTestApp`. */
export const addFormApp = (options: FormOptions) => {
	const unicode = options.unicode ?? true;
	const depth = options.depth ?? 'plain';
	const mode = options.mode;
	const g = glyph(unicode);
	const ellipsis = unicode ? '…' : '.';
	const now = options.now ?? today();
	const prefill = options.data ?? {};

	const state = {
		phase: (options.type
			? mode === 'update' && !options.only
				? 'fields'
				: 'editing'
			: 'type') as Phase,
		type: (options.type ?? null) as DraftType | null,
		typeIndex: Math.max(0, DRAFT_TYPES.indexOf(options.type ?? DRAFT_TYPES[0])),
		values: (options.type ? initialValues(options.type, prefill, mode, now) : {}) as FormValues,
		/** Updating: the fields picked to change. */
		picked: new Set<string>(options.only ?? []),
		pickIndex: 0,
		focus: '',
		submitted: false,
		toast: '',
		warning: '',
		scroll: 0,
		tags: { open: false, query: '', index: 0, offset: 0 },
		outcome: null as SubmitOutcome | null,
		sent: null as Data | null
	};
	const touched = new Set<string>();
	const cursorToEnd = new Set<string>();
	let redraw = () => {};
	let doneAt = -1;
	let exited = false;
	const typeFixed = Boolean(options.type);

	const exit = (result: FormExit) => {
		if (exited) return;
		exited = true;
		options.onExit(result);
	};

	const type = () => state.type as DraftType;
	const fields = (): Field[] =>
		state.type
			? visibleFields(type(), state.values, {
					only: mode === 'update' ? [...state.picked] : undefined,
					eventFormat: options.eventFormat
				})
			: [];
	const check = () =>
		checkForm(type(), fields(), state.values, mode, {
			eventFormat: options.eventFormat
		});
	const shown = (path: string, problems: Record<string, string>) =>
		state.submitted || touched.has(path) ? problems[path] : undefined;

	/** Switch to a type, keeping what was typed into fields the two types share. */
	const chooseType = (next: DraftType) => {
		const fresh = initialValues(next, prefill, mode, now);
		for (const field of FIELDS[next]) {
			const kept = state.values[field.path];
			if (kept === undefined) continue;
			if (
				field.kind === 'enum' &&
				typeof kept === 'string' &&
				kept &&
				!(field.values ?? []).includes(kept)
			)
				continue;
			fresh[field.path] = kept;
		}
		state.type = next;
		state.values = fresh;
		state.phase = 'editing';
		state.focus = FIELDS[next][0].path;
		state.scroll = 0;
		state.submitted = false;
		touched.clear();
	};

	const focusTo = (frame: Frame, path: string) => {
		state.focus = path;
		frame.focus(path);
	};

	const focusField = (frame: Frame, by: number) => {
		const list = fields();
		const index = list.findIndex((field) => field.path === state.focus);
		focusTo(frame, list[(index + by + list.length) % list.length].path);
	};

	const trySubmit = (frame: Frame) => {
		state.submitted = true;
		const { byField, other } = check();
		const first = fields().find((field) => byField[field.path]);
		if (first) {
			focusTo(frame, first.path);
			state.toast = `${Object.keys(byField).length} to fix before submitting`;
			return;
		}
		if (other.length) {
			state.toast = other[0];
			return;
		}
		if (mode === 'update' && !Object.keys(check().data).length) {
			state.toast = 'Nothing to change';
			return;
		}
		state.warning = options.duplicate?.(type(), check().data) ?? '';
		state.phase = 'confirm';
	};

	const save = () => {
		const data = check().data;
		state.sent = data;
		if (options.dryRun) {
			exit({ status: 'done', type: type(), data, outcome: null });
			return;
		}
		state.phase = 'saving';
		redraw();
		options
			.submit(type(), data)
			.then((outcome) => {
				state.outcome = outcome;
				state.phase = 'done';
				redraw();
			})
			.catch((error) => exit({ status: 'error', error }));
	};

	const setValue = (path: string, value: FormValues[string]) => {
		state.values[path] = value;
		state.toast = '';
	};

	// Drawing

	const fieldRows = (field: Field, columns: number) => {
		const editor = editorOf(field);
		if (editor === 'choice') return 1;
		const value = state.values[field.path];
		if (editor === 'tags') {
			const tags = (value as string[]) ?? [];
			return tags.length
				? Math.min(2, clampLines(tags.map((tag) => tag.trim()).join(', '), columns, 2).length)
				: 1;
		}
		const rows = wrapTextRows(String(value ?? ''), Math.max(1, columns)).length;
		return Math.max(field.path === 'description' ? 2 : 1, Math.min(maxRows(field), rows));
	};

	const placeholder = (field: Field) => {
		const optional = mode === 'draft' && field.path !== 'title' ? ' (optional)' : '';
		return `${field.label}${optional}`;
	};

	const drawTextField = (frame: Frame, field: Field, rect: Rect) => {
		const value = String(state.values[field.path] ?? '');
		const area = editorOf(field) === 'area';
		const focused = state.focus === field.path;
		paint(frame, rect, surface.raised);
		Textarea.Root(
			frame,
			{
				id: field.path,
				label: shortLabel(field),
				value,
				placeholder: placeholder(field),
				submitShortcut: area ? 'mod+enter' : 'enter',
				onValueChange: (next) => setValue(field.path, area ? next : next.replace(/\r?\n/g, ' ')),
				onSubmit: () => {
					focusField(frame, 1);
					frame.redraw();
				},
				// Focus callbacks are not change callbacks: redraw so the pointer and errors follow.
				onFocus: () => {
					state.focus = field.path;
					cursorToEnd.add(field.path);
					frame.redraw();
				},
				onBlur: () => {
					touched.add(field.path);
					frame.redraw();
				}
			},
			(root) => {
				if (cursorToEnd.delete(field.path)) root.state.cursor = root.state.value.get().length;
				Textarea.Field(root, rect);
			}
		);
		const total = value ? wrapTextRows(value, rect.columns).length : 0;
		if (!focused && value) {
			// Show the start of the value, not wherever the cursor left it.
			paint(frame, rect, surface.raised);
			clampLines(value, rect.columns, rect.rows, ellipsis).forEach((line, i) =>
				text(frame, rect.x, rect.y + i, line, on(surface.raised, { fg: G.bright }))
			);
		}
		return total > rect.rows ? total : 0;
	};

	const choiceItems = (field: Field): ChoiceItem[] => {
		if (field.kind === 'bool') {
			return [
				{ value: 'false', label: 'No', color: G.fg },
				{
					value: 'true',
					label: `${unicode ? '🔒 ' : ''}Yes, hide it on my profile`,
					color: G.purple
				}
			];
		}
		const none = {
			value: '',
			label: mode === 'draft' ? 'none' : 'keep as is',
			color: G.muted
		};
		return [
			none,
			...(field.values ?? []).map((value) => ({
				value,
				label: value,
				color: G.bright
			}))
		];
	};

	const drawChoice = (frame: Frame, field: Field, rect: Rect) => {
		const raw = state.values[field.path];
		const value = typeof raw === 'boolean' ? String(raw) : String(raw ?? '');
		Choice.Root(
			frame,
			{
				id: field.path,
				label: shortLabel(field),
				items: choiceItems(field),
				value,
				unicode,
				onValueChange: (next) =>
					setValue(field.path, field.kind === 'bool' ? next === 'true' : next),
				onFocus: () => {
					state.focus = field.path;
					frame.redraw();
				},
				onBlur: () => {
					touched.add(field.path);
					frame.redraw();
				}
			},
			(root) => Choice.Field(root, rect)
		);
	};

	const drawTags = (frame: Frame, field: Field, rect: Rect) => {
		TagsField.Root(
			frame,
			{
				id: field.path,
				label: shortLabel(field),
				tags: (state.values[field.path] as string[]) ?? [],
				placeholder: `${unicode ? '⏎' : 'enter'} to pick tags${mode === 'draft' ? ' (optional)' : ''}`,
				ellipsis,
				onOpen: () => {
					state.tags = { open: true, query: '', index: 0, offset: 0 };
					frame.redraw();
				},
				onFocus: () => {
					state.focus = field.path;
					frame.redraw();
				},
				onBlur: () => {
					touched.add(field.path);
					frame.redraw();
				}
			},
			(root) => TagsField.Field(root, rect)
		);
	};

	/** A field as text only. */
	const drawStatic = (frame: Frame, field: Field, rect: Rect) => {
		const editor = editorOf(field);
		const value = state.values[field.path];
		if (editor === 'choice') {
			const raw = typeof value === 'boolean' ? String(value) : String(value ?? '');
			const item = choiceItems(field).find((candidate) => candidate.value === raw);
			text(
				frame,
				rect.x,
				rect.y,
				truncate(
					`${unicode ? '‹' : '<'} ${item?.label ?? raw} ${unicode ? '›' : '>'}`,
					rect.columns,
					ellipsis
				),
				{
					fg: item?.color ?? G.fg
				}
			);
			return;
		}
		paint(frame, rect, surface.raised);
		const shown = displayValue(field, value);
		const lines = clampLines(shown || placeholder(field), rect.columns, rect.rows, ellipsis);
		const fg = !shown ? G.muted : editor === 'tags' ? G.yellow : G.bright;
		lines.forEach((line, i) => text(frame, rect.x, rect.y + i, line, on(surface.raised, { fg })));
	};

	const drawLabel = (
		frame: Frame,
		field: Field,
		x: number,
		y: number,
		width: number,
		hidden: number
	) => {
		const focused = state.focus === field.path;
		const label = width < 12 ? tinyLabel(field) : shortLabel(field);
		text(frame, x, y, focused ? g.pointer : ' ', { fg: G.blue, bold: true });
		text(frame, x + 2, y, truncate(label, width - 3), {
			fg: focused ? G.blue : G.muted,
			bold: focused
		});
		if (hidden > 0)
			text(frame, x + 2, y + 1, truncate(`${hidden} lines`, width - 3), {
				fg: G.yellow
			});
	};

	/** The fields, scrolled so the focused one is in view. Returns the rows used. */
	const drawForm = (frame: Frame, rect: Rect, compact: boolean): number => {
		const list = fields();
		if (!list.some((field) => field.path === state.focus)) state.focus = list[0]?.path ?? '';
		const labelWidth = compact ? 10 : 16;
		const fieldX = rect.x + labelWidth;
		const fieldWidth = Math.max(4, rect.columns - labelWidth);
		const { byField } = check();
		const heights = list.map((field) => fieldRows(field, fieldWidth));
		const errors = list.map((field) => (shown(field.path, byField) ? 1 : 0));
		const needed = heights.reduce((sum, rows, i) => sum + rows + errors[i], 0);
		const gap = needed + list.length - 1 <= rect.rows ? 1 : 0;

		// Where each field's block starts, then the scroll that keeps the focused one in view.
		const tops: number[] = [];
		let total = 0;
		list.forEach((_, i) => {
			tops.push(total);
			total += heights[i] + errors[i] + gap;
		});
		total -= gap;
		const at = Math.max(
			0,
			list.findIndex((field) => field.path === state.focus)
		);
		const blockEnd = tops[at] + heights[at] + errors[at];
		if (tops[at] < state.scroll) state.scroll = tops[at];
		if (blockEnd > state.scroll + rect.rows) state.scroll = blockEnd - rect.rows;
		state.scroll = Math.max(0, Math.min(state.scroll, Math.max(0, total - rect.rows)));

		// While saving or done, fields are drawn but take no keys, so any key reaches the app.
		const live = state.phase === 'editing' || state.phase === 'confirm';
		list.forEach((field, i) => {
			const y = rect.y + tops[i] - state.scroll;
			const fieldRect = {
				x: fieldX,
				y,
				columns: fieldWidth,
				rows: heights[i]
			};
			const editor = editorOf(field);
			let hidden = 0;
			if (!live) drawStatic(frame, field, fieldRect);
			else if (editor === 'choice') drawChoice(frame, field, fieldRect);
			else if (editor === 'tags') drawTags(frame, field, fieldRect);
			else hidden = drawTextField(frame, field, fieldRect);
			drawLabel(frame, field, rect.x, y, labelWidth, hidden);
			const problem = shown(field.path, byField);
			if (problem) {
				text(
					frame,
					fieldX,
					y + heights[i],
					truncate(`${g.cross} ${problem}`, fieldWidth, ellipsis),
					{ fg: G.red }
				);
			}
		});

		// Fields scrolled out of view are still drawn (so Tab reaches them): cover them.
		const width = rect.columns + 1;
		paint(frame, { x: rect.x, y: 0, columns: width, rows: rect.y }, surface.background);
		const bottom = rect.y + rect.rows;
		paint(
			frame,
			{
				x: rect.x,
				y: bottom,
				columns: width,
				rows: Math.max(0, frame.rect.rows - bottom)
			},
			surface.background
		);
		if (state.scroll > 0) {
			text(frame, rect.x + rect.columns - 8, rect.y, `${unicode ? '▴' : '^'} more`, {
				fg: G.muted
			});
		}
		if (total - state.scroll > rect.rows) {
			text(frame, rect.x + rect.columns - 8, bottom - 1, `${unicode ? '▾' : 'v'} more`, {
				fg: G.muted
			});
		}
		return Math.min(rect.rows, total);
	};

	const dots = (frame: Frame, x: number, y: number, style: StyleInput = {}) => {
		if (!unicode) return text(frame, x, y, '*', on(style, { fg: G.blue, bold: true }));
		GOOGLE.forEach((color, i) => text(frame, x + i, y, '●', on(style, { fg: color })));
		return x + 4;
	};

	const headerTitle = () =>
		mode === 'update'
			? 'Update activity'
			: state.type
				? `New draft ${g.dot} ${TYPE_LABELS[type()]}`
				: 'New draft';

	const headerStatus = () => {
		if (mode === 'update') {
			const count = state.picked.size;
			return `${options.activity?.id ?? ''} ${g.dot} ${count} field${count === 1 ? '' : 's'} to change`;
		}
		return `creates a draft ${g.dot} you submit it at ${ACTIVITIES_URL}`;
	};

	const drawHeader = (frame: Frame, tall: boolean): number => {
		const { columns } = frame.rect;
		if (tall) {
			drawLogo(
				frame,
				2,
				0,
				LOGO_SMALL,
				frame.time < 900 ? logoLook(frame.time, 0, 800) : LOGO_DONE,
				depth,
				G.canvas
			);
			if (frame.time < 900) frame.animate();
			const x = 2 + LOGO_SMALL.columns + 3;
			text(frame, x, 1, 'Google Developer Experts', { fg: G.muted });
			text(frame, x, 2, truncate(headerTitle(), columns - x - 1, ellipsis), {
				fg: G.bright,
				bold: true
			});
			if (mode === 'update' && options.activity)
				text(frame, x, 3, truncate(options.activity.title, columns - x - 1, ellipsis), {
					fg: G.blueLight
				});
			text(frame, x, 5, truncate(headerStatus(), columns - x - 1, ellipsis), { fg: G.muted });
			return LOGO_SMALL.rows + 1;
		}
		paint(frame, { x: 0, y: 0, columns, rows: 1 }, surface.raised);
		let x = dots(frame, 1, 0, surface.raised) + 1;
		x = text(
			frame,
			x,
			0,
			truncate(headerTitle(), Math.max(4, columns - x - 2), ellipsis),
			on(surface.raised, { fg: G.bright, bold: true })
		);
		const room = columns - x - 3;
		if (room > 14) {
			const right = truncate(
				mode === 'update' ? (options.activity?.title ?? '') : 'GDE',
				room,
				ellipsis
			);
			text(frame, columns - widthOf(right) - 1, 0, right, on(surface.raised, { fg: G.muted }));
		}
		return 2;
	};

	const drawFooter = (frame: Frame) => {
		const { columns, rows } = frame.rect;
		paint(frame, { x: 0, y: rows - 1, columns, rows: 1 }, surface.raised);
		const d = ` ${g.dot} `;
		const field = fields().find((candidate) => candidate.path === state.focus);
		const editor = field ? editorOf(field) : 'line';
		const back =
			state.phase === 'editing' && (!typeFixed || (mode === 'update' && !options.only))
				? 'esc back'
				: 'esc cancel';
		const arrows = unicode ? '↑↓' : 'up/down';
		let keys: string;
		if (state.phase === 'type') keys = [`${arrows} move`, 'enter choose', 'esc cancel'].join(d);
		else if (state.phase === 'fields')
			keys = [`${arrows} move`, 'space pick', 'a all', 'enter edit', 'esc cancel'].join(d);
		else if (state.phase === 'done') keys = 'any key to close';
		else if (state.phase === 'confirm') keys = ['y/enter yes', 'n/esc back'].join(d);
		else if (state.phase === 'saving') keys = '';
		else if (state.tags.open)
			keys = ['type to filter', `${arrows} move`, 'space pick', 'enter done', 'esc close'].join(d);
		else if (editor === 'area')
			keys = ['enter new line', 'tab next field', 'ctrl+s submit', back].join(d);
		else if (editor === 'choice')
			keys = [`${unicode ? '←/→' : 'left/right'} change`, 'tab next', 'ctrl+s submit', back].join(
				d
			);
		else if (editor === 'tags')
			keys = ['enter pick tags', 'tab next', 'ctrl+s submit', back].join(d);
		else keys = ['enter next', 'tab/shift+tab move', 'ctrl+s submit', back].join(d);

		let right = '';
		let color: Hex = G.muted;
		if (state.phase === 'editing' || state.phase === 'confirm') {
			const count = Object.keys(check().byField).length;
			right = state.toast || (count === 0 ? 'ready to submit' : `${count} to fix`);
			color = state.toast ? G.yellow : count === 0 ? G.green : G.muted;
		} else if (state.phase === 'fields') {
			right = state.toast || `${state.picked.size} picked`;
			color = state.toast ? G.yellow : G.muted;
		}
		const rightWidth = widthOf(right);
		text(
			frame,
			1,
			rows - 1,
			truncate(keys, Math.max(0, columns - rightWidth - 4), ellipsis),
			on(surface.raised, { fg: G.muted })
		);
		if (right && rightWidth + 2 < columns) {
			text(frame, columns - rightWidth - 1, rows - 1, right, on(surface.raised, { fg: color }));
		}
	};

	/** Step one when adding: the seven types, with the fields of the one under the cursor. */
	const drawTypeStep = (frame: Frame, rect: Rect) => {
		let y = rect.y;
		text(frame, rect.x + 2, y++, 'What did you do?', {
			fg: G.bright,
			bold: true
		});
		text(
			frame,
			rect.x + 2,
			y++,
			truncate(
				'Pick an activity type. Advocu keeps it as a draft until you submit it.',
				rect.columns - 2,
				ellipsis
			),
			{
				fg: G.muted
			}
		);
		y++;
		const listWidth = Math.min(rect.columns, 66);
		DRAFT_TYPES.forEach((value, i) => {
			if (y >= rect.y + rect.rows) return;
			const selected = i === state.typeIndex;
			const meta = typeMeta(value);
			const base = selected ? { bg: G.overlay, fg: G.bright } : surface.background;
			if (selected) paint(frame, { x: rect.x, y, columns: listWidth, rows: 1 }, base);
			let x = text(
				frame,
				rect.x,
				y,
				selected ? ` ${g.pointer} ` : '   ',
				on(base, { fg: G.blue, bold: true })
			);
			x = text(frame, x, y, `${i + 1} `, on(base, { fg: G.muted }));
			x = text(frame, x, y, `${badge(value, unicode)} `, on(base, { fg: meta.color }));
			text(
				frame,
				x,
				y,
				truncate(TYPE_LABELS[value], listWidth - (x - rect.x) - 1, ellipsis),
				on(base, {
					fg: selected ? G.bright : meta.color,
					bold: selected
				})
			);
			y += 1;
		});
		// The highlighted type's fields, beside the list or under it.
		const value = DRAFT_TYPES[state.typeIndex];
		const names = FIELDS[value]
			.filter((field) => !field.whenEventFormat || field.path === 'country')
			.map((field) => (field.path === 'country' ? 'Location' : shortLabel(field)));
		const beside = rect.columns >= listWidth + 30;
		const x = beside ? rect.x + listWidth + 4 : rect.x + 3;
		let fy = beside ? rect.y + 3 : y + 1;
		if (fy >= rect.y + rect.rows) return;
		text(frame, x, fy++, `Fields for ${value}`, {
			fg: typeMeta(value).color,
			bold: true
		});
		const width = rect.x + rect.columns - x;
		for (const line of clampLines(
			names.join(` ${g.dot} `),
			Math.max(8, width),
			Math.max(0, rect.y + rect.rows - fy),
			ellipsis
		)) {
			text(frame, x, fy++, line, { fg: G.fg });
		}
	};

	/** Step one when updating: tick the fields to change, with their current values. */
	const drawFieldsStep = (frame: Frame, rect: Rect) => {
		let y = rect.y;
		text(frame, rect.x + 2, y++, 'Which fields do you want to change?', {
			fg: G.bright,
			bold: true
		});
		y++;
		const list = FIELDS[type()].filter((field) =>
			isShownFor(field, eventFormatOf(state.values, options.eventFormat))
		);
		const labelWidth = 18;
		const room = rect.y + rect.rows - y;
		const offset = Math.max(0, Math.min(state.pickIndex - room + 1, list.length - room));
		list.slice(offset, offset + room).forEach((field, n) => {
			const i = n + offset;
			const selected = i === state.pickIndex;
			const on2 = state.picked.has(field.path);
			const base = selected ? { bg: G.overlay, fg: G.bright } : surface.background;
			if (selected) paint(frame, { x: rect.x, y, columns: rect.columns, rows: 1 }, base);
			let x = text(
				frame,
				rect.x,
				y,
				selected ? ` ${g.pointer} ` : '   ',
				on(base, { fg: G.blue, bold: true })
			);
			x = text(
				frame,
				x,
				y,
				`${on2 ? g.boxOn : g.boxOff} `,
				on(base, { fg: on2 ? G.green : G.muted })
			);
			text(
				frame,
				x,
				y,
				truncate(shortLabel(field), labelWidth - 1),
				on(base, { fg: on2 ? G.bright : G.fg, bold: on2 })
			);
			const current = displayValue(field, state.values[field.path]).replace(/\s+/g, ' ');
			text(
				frame,
				x + labelWidth,
				y,
				truncate(
					current || 'empty',
					Math.max(1, rect.x + rect.columns - x - labelWidth - 1),
					ellipsis
				),
				on(base, { fg: current ? G.muted : G.border })
			);
			y++;
		});
	};

	const centered = (frame: Frame, width: number, height: number): Rect => ({
		x: Math.max(0, Math.floor((frame.rect.columns - width) / 2)),
		y: Math.max(0, Math.floor((frame.rect.rows - height) / 2)),
		columns: Math.min(width, frame.rect.columns),
		rows: Math.min(height, frame.rect.rows)
	});

	const drawConfirm = (frame: Frame) => {
		const warning = state.warning;
		const rect = centered(frame, Math.min(70, frame.rect.columns - 4), warning ? 10 : 8);
		Dialog.Root(
			frame,
			{
				id: 'confirm',
				label: 'Submit',
				title: mode === 'update' ? 'Update' : options.dryRun ? 'Dry run' : 'Create draft',
				open: state.phase === 'confirm',
				onOpenChange: (open) => {
					if (!open && state.phase === 'confirm') state.phase = 'editing';
				},
				keys: (key: Key) => {
					const char = key.name === 'char' ? key.text.toLowerCase() : '';
					if (char === 'y' || key.name === 'enter') {
						save();
						return true;
					}
					if (char === 'n') {
						state.phase = 'editing';
						return true;
					}
					return false;
				}
			},
			(root) =>
				Dialog.Content(root, rect, () => {
					const inner = {
						x: rect.x + 2,
						y: rect.y + 1,
						columns: rect.columns - 4
					};
					const style = (over: StyleInput) => on(surface.overlay, over);
					const meta = typeMeta(type());
					const question =
						mode === 'update'
							? 'Update this activity in Advocu?'
							: options.dryRun
								? 'Print the request without sending it?'
								: 'Create this draft in Advocu?';
					let y = inner.y + 1;
					text(
						frame,
						inner.x,
						y++,
						truncate(question, inner.columns, ellipsis),
						style({ fg: G.bright, bold: true })
					);
					const title =
						displayValue({ path: 'title' } as Field, state.values.title) ||
						options.activity?.title ||
						'';
					const summary =
						mode === 'update'
							? `${Object.keys(check().data).join(', ')}`
							: `${badge(type(), unicode)} ${type()} ${g.dot} ${title}`;
					text(
						frame,
						inner.x,
						y++,
						truncate(summary, inner.columns, ellipsis),
						style({ fg: meta.color })
					);
					if (warning) {
						y++;
						for (const line of clampLines(
							`${unicode ? '▲' : '!'} ${warning}`,
							inner.columns,
							2,
							ellipsis
						))
							text(frame, inner.x, y++, line, style({ fg: G.yellow }));
					}
					text(
						frame,
						inner.x,
						rect.y + rect.rows - 3,
						truncate(
							`y/enter ${warning ? 'send again' : 'yes'} ${g.dot} n/esc back`,
							inner.columns,
							ellipsis
						),
						style({ fg: G.muted })
					);
				})
		);
	};

	/** The tag picker: grouped by prefix, filtered as you type, any number picked. */
	const drawTagPicker = (frame: Frame) => {
		const picker = state.tags;
		const width = Math.min(76, frame.rect.columns - 2);
		const height = Math.min(26, frame.rect.rows - 2);
		const rect = centered(frame, width, height);
		const rows = tagRows(mode, picker.query);
		const picked = (state.values.tags as string[]) ?? [];
		const firstTag = (from: number, by: number) => {
			for (let i = from; i >= 0 && i < rows.length; i += by) if (rows[i].kind === 'tag') return i;
			return -1;
		};
		if (rows[picker.index]?.kind !== 'tag') {
			const next = firstTag(picker.index, 1);
			picker.index = next >= 0 ? next : Math.max(0, firstTag(rows.length - 1, -1));
		}
		const close = () => {
			picker.open = false;
			touched.add('tags');
		};
		Dialog.Root(
			frame,
			{
				id: 'tag-picker',
				label: 'Tags',
				title: 'Tags',
				open: picker.open,
				onOpenChange: (open) => {
					if (!open) close();
				},
				keys: (key: Key) => {
					const char = key.name === 'char' && !key.ctrl && !key.alt ? key.text : '';
					const move = (by: number) => {
						let i = picker.index;
						for (let step = 0; step < Math.abs(by); step++) {
							const next = firstTag(i + Math.sign(by), Math.sign(by));
							if (next < 0) break;
							i = next;
						}
						picker.index = i;
					};
					if (key.name === 'down') move(1);
					else if (key.name === 'up') move(-1);
					else if (key.name === 'pagedown') move(10);
					else if (key.name === 'pageup') move(-10);
					else if (char === ' ') {
						const row = rows[picker.index];
						if (row?.kind === 'tag') setValue('tags', toggleTag(picked, row.tag));
					} else if (key.name === 'enter') close();
					else if (key.name === 'escape') {
						if (picker.query) picker.query = '';
						else close();
					} else if (key.name === 'backspace') picker.query = picker.query.slice(0, -1);
					else if (matchesShortcut(key, 'ctrl+u')) picker.query = '';
					else if (char || key.name === 'paste') {
						picker.query += key.text.replace(/[\r\n]/g, '');
						picker.index = 0;
						picker.offset = 0;
					} else return false;
					return true;
				}
			},
			(root) =>
				Dialog.Content(root, rect, () => {
					const inner = {
						x: rect.x + 2,
						y: rect.y + 1,
						columns: rect.columns - 4,
						rows: rect.rows - 2
					};
					const style = (over: StyleInput) => on(surface.overlay, over);
					const count = `${picked.length} picked`;
					let x = text(frame, inner.x, inner.y, '/ ', style({ fg: G.blue, bold: true }));
					if (picker.query)
						x = text(
							frame,
							x,
							inner.y,
							truncate(picker.query, inner.columns - 14),
							style({ fg: G.yellow, bold: true })
						);
					else text(frame, x, inner.y, 'type to filter', style({ fg: G.muted }));
					if (picker.query) text(frame, x, inner.y, unicode ? '▌' : '_', style({ fg: G.blue }));
					text(
						frame,
						inner.x + inner.columns - widthOf(count),
						inner.y,
						count,
						style({ fg: picked.length ? G.green : G.muted })
					);

					const listTop = inner.y + 2;
					const room = Math.max(1, inner.rows - 4);
					if (picker.index < picker.offset) picker.offset = picker.index;
					if (picker.index >= picker.offset + room) picker.offset = picker.index - room + 1;
					picker.offset = Math.max(0, Math.min(picker.offset, Math.max(0, rows.length - room)));
					if (!rows.length)
						text(
							frame,
							inner.x,
							listTop,
							`No tag matches "${picker.query}"`,
							style({ fg: G.muted })
						);
					rows.slice(picker.offset, picker.offset + room).forEach((row, n) => {
						const y = listTop + n;
						const i = picker.offset + n;
						if (row.kind === 'group') {
							text(
								frame,
								inner.x,
								y,
								truncate(row.name, inner.columns),
								style({ fg: GOOGLE[i % 4], bold: true })
							);
							return;
						}
						const selected = i === picker.index;
						const isOn = picked.includes(row.tag);
						const base = selected
							? on(surface.overlay, {
									bg: G.accent,
									fg: '#ffffff'
								})
							: surface.overlay;
						if (selected)
							paint(
								frame,
								{
									x: inner.x,
									y,
									columns: inner.columns,
									rows: 1
								},
								base
							);
						let tx = text(
							frame,
							inner.x + 1,
							y,
							`${isOn ? g.boxOn : g.boxOff} `,
							on(base, { fg: isOn ? G.green : G.muted })
						);
						tx = text(
							frame,
							tx,
							y,
							truncate(row.tag.trim(), inner.x + inner.columns - tx),
							on(base, {
								fg: isOn ? G.bright : G.fg,
								bold: isOn
							})
						);
					});
					const help = `space pick ${g.dot} enter done ${g.dot} esc ${picker.query ? 'clear' : 'close'}`;
					text(
						frame,
						inner.x,
						inner.y + inner.rows - 1,
						truncate(help, inner.columns),
						style({ fg: G.muted })
					);
				})
		);
	};

	const drawOverlay = (
		frame: Frame,
		lines: { value: string; style: StyleInput }[],
		art: boolean,
		since: number
	) => {
		const width = Math.min(
			frame.rect.columns - 2,
			Math.max(44, ...lines.map((line) => widthOf(line.value) + 6))
		);
		const withArt =
			art && depth !== 'plain' && unicode && frame.rect.rows >= LOGO_SMALL.rows + lines.length + 6;
		const height = lines.length + 4 + (withArt ? LOGO_SMALL.rows + 1 : 0);
		const rect = centered(frame, width, height);
		paint(frame, rect, surface.overlay);
		const inner = drawBox(frame.cells, rect, {
			border: unicode ? 'rounded' : 'ascii',
			style: frame.styles.style(on(surface.overlay, { fg: G.border }))
		});
		let y = inner.y + 1;
		if (withArt) {
			const sx = inner.x + Math.floor((inner.columns - LOGO_SMALL.columns) / 2);
			drawLogo(
				frame,
				sx,
				y,
				LOGO_SMALL,
				since < 700 ? logoLook(since, 0, 600) : LOGO_DONE,
				depth,
				G.overlay
			);
			// Confetti in the four colours bursts out of the mark.
			if (since < 900) {
				const p = since / 900;
				for (let i = 0; i < 16; i++) {
					const angle = (i / 16) * Math.PI * 2;
					const r = 7 + p * Math.min(18, inner.columns / 2 - 8);
					const px = Math.round(sx + LOGO_SMALL.columns / 2 + Math.cos(angle) * r * 1.2);
					const py = Math.round(y + LOGO_SMALL.rows / 2 + Math.sin(angle) * r * 0.4);
					if (
						px <= inner.x ||
						px >= inner.x + inner.columns - 1 ||
						py < inner.y ||
						py >= inner.y + inner.rows
					)
						continue;
					text(
						frame,
						px,
						py,
						g.sparkles[(i + Math.floor(since / 120)) % g.sparkles.length],
						on(surface.overlay, {
							fg: mix(GOOGLE[i % 4], G.overlay, p * 0.7)
						})
					);
				}
			}
			y += LOGO_SMALL.rows + 1;
		}
		for (const line of lines) {
			const value = truncate(line.value, inner.columns - 2, ellipsis);
			text(
				frame,
				inner.x + Math.max(1, Math.floor((inner.columns - widthOf(value)) / 2)),
				y++,
				value,
				on(surface.overlay, line.style)
			);
		}
	};

	const view = (frame: Frame) => {
		redraw = () => frame.redraw();
		const { columns, rows } = frame.rect;
		paint(frame, frame.rect, surface.background);
		const compact = columns < 60;
		const sideBySide = columns >= 100;
		const tall = sideBySide && rows >= 34 && depth !== 'plain' && unicode;
		const bottom = rows - 1;

		if (state.phase === 'type' || state.phase === 'fields') {
			const top = drawHeader(frame, tall);
			const page = {
				x: compact ? 0 : 1,
				y: top,
				columns: columns - (compact ? 0 : 2),
				rows: Math.max(1, bottom - top - 1)
			};
			if (state.phase === 'type') drawTypeStep(frame, page);
			else drawFieldsStep(frame, page);
			drawFooter(frame);
			return;
		}

		// The form's rows: the header goes on top afterwards, over any field scrolled above.
		const top = tall ? LOGO_SMALL.rows + 1 : 2;
		const page = {
			x: compact ? 0 : 1,
			y: top,
			columns: columns - (compact ? 0 : 2),
			rows: Math.max(1, bottom - top - 1)
		};
		// Updating previews the whole activity with the edits in it, not only the picked fields.
		const previewFields =
			mode === 'update'
				? visibleFields(type(), state.values, {
						eventFormat: options.eventFormat
					})
				: fields();
		const card: PreviewInput = {
			type: type(),
			fields: previewFields,
			values: state.values,
			mode
		};

		if (sideBySide) {
			const formWidth = Math.floor(page.columns * 0.58);
			drawForm(frame, { ...page, columns: formWidth }, compact);
			const preview = {
				x: page.x + formWidth + 2,
				y: page.y,
				columns: page.columns - formWidth - 2,
				rows: 0
			};
			preview.rows = Math.min(page.rows, previewHeight(card, preview.columns));
			drawPreviewCard(frame, preview, card, unicode);
		} else {
			const used = drawForm(
				frame,
				{ ...page, rows: Math.max(1, page.rows - PREVIEW_MIN) },
				compact
			);
			const rest = page.rows - used - 1;
			const preview = {
				x: page.x,
				y: page.y + used + 1,
				columns: page.columns,
				rows: 0
			};
			preview.rows = Math.min(rest, previewHeight(card, preview.columns));
			if (preview.rows >= 5) drawPreviewCard(frame, preview, card, unicode);
			else if (rest > 0) {
				text(
					frame,
					page.x + 2,
					page.y + used + 1,
					truncate(
						`${unicode ? '▾' : 'v'} make the terminal taller to see the preview`,
						page.columns - 2,
						ellipsis
					),
					{
						fg: G.muted
					}
				);
			}
		}
		drawHeader(frame, tall);
		drawFooter(frame);
		drawConfirm(frame);
		drawTagPicker(frame);
		// The field's cursor would blink on top of the saving and done overlays.
		if (state.phase === 'saving' || state.phase === 'done') frame.cursor = null;

		if (state.phase === 'saving') {
			const spin = g.spinner[Math.floor(frame.time / 110) % g.spinner.length];
			const verb = mode === 'update' ? 'Updating the activity' : 'Creating your draft';
			drawOverlay(
				frame,
				[
					{
						value: `${spin} ${verb}${ellipsis}`,
						style: { fg: spinColor(frame.time), bold: true }
					}
				],
				false,
				0
			);
			frame.animate();
		}
		if (state.phase === 'done' && state.outcome) {
			if (doneAt < 0) doneAt = frame.time;
			const since = frame.time - doneAt;
			const lines =
				mode === 'update'
					? [
							{
								value: `${g.check} Activity updated`,
								style: { fg: G.green, bold: true }
							},
							{ value: state.outcome.id, style: { fg: G.muted } }
						]
					: [
							{
								value: `${g.check} Draft created in Advocu`,
								style: { fg: G.green, bold: true }
							},
							{
								value: `id ${state.outcome.id}`,
								style: { fg: G.muted }
							},
							{ value: '', style: {} },
							{
								value: `Submit it at ${ACTIVITIES_URL}`,
								style: { fg: G.bright }
							},
							{
								value: 'Add New Activity, then Activity from Drafts',
								style: { fg: G.muted }
							}
						];
			drawOverlay(frame, lines, true, since);
			if (since > 4000)
				exit({
					status: 'done',
					type: type(),
					data: state.sent ?? {},
					outcome: state.outcome
				});
			else frame.animate();
		}
	};

	const keys = (key: Key, frame: Frame): boolean => {
		if (state.phase === 'done') {
			if (state.outcome)
				exit({
					status: 'done',
					type: type(),
					data: state.sent ?? {},
					outcome: state.outcome
				});
			return true;
		}
		if (matchesShortcut(key, 'ctrl+c')) {
			exit({ status: 'cancelled' });
			return true;
		}
		if (state.phase === 'saving') return true;
		const char = key.name === 'char' && !key.ctrl && !key.alt ? key.text : '';

		if (state.phase === 'type') {
			if (key.name === 'escape') exit({ status: 'cancelled' });
			else if (key.name === 'up' || char === 'k')
				state.typeIndex = (state.typeIndex + DRAFT_TYPES.length - 1) % DRAFT_TYPES.length;
			else if (key.name === 'down' || char === 'j' || key.name === 'tab')
				state.typeIndex = (state.typeIndex + 1) % DRAFT_TYPES.length;
			else if (/^[1-7]$/.test(char)) state.typeIndex = Number(char) - 1;
			else if (key.name === 'enter') chooseType(DRAFT_TYPES[state.typeIndex]);
			else return false;
			return true;
		}

		if (state.phase === 'fields') {
			const list = FIELDS[type()].filter((field) =>
				isShownFor(field, eventFormatOf(state.values, options.eventFormat))
			);
			if (key.name === 'escape') exit({ status: 'cancelled' });
			else if (key.name === 'up' || char === 'k')
				state.pickIndex = (state.pickIndex + list.length - 1) % list.length;
			else if (key.name === 'down' || char === 'j')
				state.pickIndex = (state.pickIndex + 1) % list.length;
			else if (char === ' ') {
				const path = list[state.pickIndex].path;
				if (state.picked.has(path)) state.picked.delete(path);
				else state.picked.add(path);
				state.toast = '';
			} else if (char === 'a') {
				if (state.picked.size === list.length) state.picked.clear();
				else list.forEach((field) => state.picked.add(field.path));
			} else if (key.name === 'enter') {
				if (!state.picked.size) state.picked.add(list[state.pickIndex].path);
				state.phase = 'editing';
				state.focus = fields()[0]?.path ?? '';
				state.scroll = 0;
			} else return false;
			return true;
		}

		if (state.phase !== 'editing') return false;
		if (key.name === 'escape') {
			if (!typeFixed) state.phase = 'type';
			else if (mode === 'update' && !options.only) state.phase = 'fields';
			else exit({ status: 'cancelled' });
			return true;
		}
		if (matchesShortcut(key, 'ctrl+s')) {
			trySubmit(frame);
			return true;
		}
		if (key.name === 'down') {
			focusField(frame, 1);
			return true;
		}
		if (key.name === 'up') {
			focusField(frame, -1);
			return true;
		}
		if (key.name === 'enter') {
			// Enter on a choice goes to the next field.
			focusField(frame, 1);
			return true;
		}
		return false;
	};

	if (state.phase === 'editing') state.focus = fields()[0]?.path ?? '';

	const app: AppOptions = {
		view,
		keys,
		theme: formTheme,
		...(unicode ? {} : { glyphs: asciiGlyphs })
	};
	return { app, state };
};

/** Run the form full screen until it is done, cancelled, or fails. Gives the terminal back first. */
export const runForm = (options: Omit<FormOptions, 'onExit'>): Promise<FormExit> =>
	new Promise((resolve) => {
		let running: ReturnType<typeof runApp> | null = null;
		let result: FormExit | null = null;
		const { app } = addFormApp({
			...options,
			onExit: (exit) => {
				result = exit;
				running?.stop();
			}
		});
		running = runApp({
			...app,
			output: process.stdout,
			input: terminalInput()
		});
		// Stopped some other way (e.g. the terminal went away): treat it as cancelled.
		running.done().then(() => resolve(result ?? { status: 'cancelled' }));
	});

/** True when no line is wider than `columns`. */
export const fits = (lines: string[], columns: number) =>
	lines.every((line) => widthOf(line) <= columns);
