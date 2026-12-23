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
