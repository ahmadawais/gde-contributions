# CHANGELOG

All notable changes in this project's [released versions](../../releases) are documented in this file.

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

**CHANGELOG KEY**: `NEW`, `IMPROVE`, `FIX`, `DOC`, `RELEASE`, `TEST`, and `BREAKING`.

<small>

_Commits follow [Conventional Commits](https://www.conventionalcommits.org/). Up to 0.0.5 they used [Emoji-log](https://github.com/ahmadawais/Emoji-Log)._

</small>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [1.0.0](https://github.com/ahmadawais/gde-contributions/compare/0.1.0...1.0.0)

![‼️ BREAKING:](https://img.shields.io/badge/-BREAKING-gray.svg?colorB=ff6347)

- Full-Screen by Default - In a terminal, `gdec add`, `gdec update`, `gdec list` and `gdec batch` open full-screen screens instead of one prompt at a time. Pass `--no-animation` (or set `GDEC_NO_ANIMATION=1`) for the 0.1.0 prompts. Scripts are not affected: `-x`, `--json`, pipes and `CI` print exactly what 0.1.0 printed
- List Opens a Browser - `gdec list` in a terminal opens the list browser. Pass `-x` for the 0.1.0 table. Piped output is still the table
- Node.js 20+ - The CLI needs Node.js 20 or later (0.1.0 ran on 18)

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

- New Terminal UI - The interactive screens, prompts and spinners are rebuilt on a terminal UI that is bundled into `dist`, so it adds no runtime dependencies
- GDE Intro - An animated GDE wordmark beside code chevrons in the four Google colours, and a typed tagline. One second, skippable with any key, and activities load while it plays
- Add Form - `gdec add` in a terminal is one full-screen form built from each type's fields: a type picker, then every field at once with a live preview card, errors under each field, a confirm step that warns about drafts already sent, and a done screen with the draft id and where to submit it. Flags and `--json` prefill it, and `--dry-run` prints the request
- Location Fields - Country, city, state and place ID show only for In-Person or Hybrid events, and in-person attendees only for Hybrid ones
- Tag Picker - Tags are grouped by prefix, filter as you type, and any number can be picked
- List Browser - `gdec list` in a terminal opens a full-screen browser: `j`/`k` to move, `/` to filter, `tab` to switch type, `enter` for details, `o` to open the URL. With a per-month sparkline, counts per type, type badges, metrics and a private marker. The list filters apply to it too
- Update Form - `gdec update` in a terminal picks an activity in the list browser, then the fields to change, then edits them in the same form with their current values and a preview of the whole activity
- Year in Review - Added `gdec stats` (`--year`, `--json`, `-x`) with totals by type, the busiest month, total reach (readers, attendees, impact, views and stars), the latest activity, and counts per year and month, revealed with growing bars
- Batch Progress - `gdec batch` shows a row per draft with a spinner that turns into a check or a cross, a progress bar and an ETA, then confetti when every draft was created. Validation, duplicate skipping, the results file and the rate limit work as before
- No Animation - Added `--no-animation` and `GDEC_NO_ANIMATION=1` to `add`, `update`, `list`, `batch` and `stats`
- List Without the Browser - Added `-x` to `gdec list`

![👌 IMPROVE:](https://img.shields.io/badge/-IMPROVE-gray.svg?colorB=39AA54)

- Script-Safe - The rich UI only runs when stdin and stdout are a terminal in an interactive run, never with `--json`, `-x`, pipes, `CI`, `NO_COLOR` or `TERM=dumb`. Output in those modes is byte-for-byte what 0.1.0 printed
- Terminal Restore - The cursor and terminal are restored on Ctrl+C, errors and signals
- Fallbacks - Terminals without Unicode (or with `GDEC_ASCII=1`) get ASCII badges, terminals without 256 colours get the wordmark without the chevrons, and terminals under 60 columns get a compact layout with short labels
- Boxes That Fit - The form, the preview card, the list details and the stats panel measure text by display width, so wide characters and emoji never push a border out of line. A long form scrolls with the field you are on

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

- Screenshots - The readme shows the intro, the add form, its tag picker and done screen, the list browser, the stats panel and batch progress as they look in a terminal
- Coming from 0.1.0 - The readme explains what changed for interactive use and how to get the 0.1.0 prompts back

![✅ TEST:](https://img.shields.io/badge/-TEST-gray.svg?colorB=3dd3b3)

- 86 tests (was 18), covering when the rich UI runs (TTY, flags and env), every type's form fields and validation, location field visibility, the tag picker, the stats aggregation, and the form, list browser, batch progress, stats panel and intro at several terminal sizes. API calls stay mocked

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [0.1.0](https://github.com/ahmadawais/gde-contributions/compare/0.0.5...0.1.0)

![‼️ BREAKING:](https://img.shields.io/badge/-BREAKING-gray.svg?colorB=ff6347)

- Current Advocu Values - Content types, interaction formats, interaction types, significance types and tags now match the Personal API. Old values like `Console Projects` are rejected before sending
- Country Is Free Text - `--country` takes any country name, as the API does, instead of a fixed list

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

- Batch - `gdec batch <file>` creates drafts from a JSON file, validates every entry first, skips ones already sent or submitted, and saves a results file
- List - `gdec list` shows your submitted activities with filters for type, dates and text, or `--json`
- Show - `gdec show <id>` prints every field of an activity
- Update - `gdec update [id]` changes a submitted activity, by picking fields or with flags
- Drafts - `gdec drafts` lists the drafts this CLI created, since the API can't list drafts
- Tags - `gdec tags` lists the 86 draft tags, `--all` adds the legacy tags updates accept
- Types - `gdec types [type]` shows every field, flag and allowed value
- Every Field - Added `--tags`, `--additional-info`, `--additional-links`, `--city-state`, `--city-place-id`, `--private` and `--json`
- Dry Run - `--dry-run` on `add`, `batch` and `update` prints the request without sending it
- CI Token - `ADVOCU_TOKEN` works instead of `gdec login`

![👌 IMPROVE:](https://img.shields.io/badge/-IMPROVE-gray.svg?colorB=39AA54)

- Validation - Lengths, dates, URLs, numbers and in-person-only fields are checked as the API documents them, with every problem listed at once
- Forgiving Input - Tags and choices match regardless of case and spacing, including tags Advocu stores with a trailing space
- Rate Limit - Requests stay under 60 a minute and retry once Advocu lifts a 429
- Interactive Add - One prompt flow for every type, a grouped tag picker, and location questions only for in-person or hybrid events
- Login - `gdec login` checks the token with Advocu before saving it
- Default Command - Running `gdec` with no arguments opens `add`
- Errors - API errors print a readable message instead of a stack trace

![🐛 FIX:](https://img.shields.io/badge/-FIX-gray.svg?colorB=e60000)

- Stale Build - `prepublishOnly` runs the tests and the build, so the published CLI always matches the source

![✅ TEST:](https://img.shields.io/badge/-TEST-gray.svg?colorB=3dd3b3)

- Unit tests for validation, tags, duplicate detection and the API client

<br>

### RELEASE: 0.0.1

- Init
