<h4 align="center">
    <a href="https://github.com/ahmadawais/gde-contributions">
        <img src="https://github.com/ahmadawais/gde-contributions/blob/main/image.png?raw=true" alt="gde-contributions" />
</a>
<br>
<br>

Log your Google Developer Expert (GDE) contributions to Advocu from the command line.

<br>

[![DOWNLOADS](https://img.shields.io/npm/dt/gde-contributions?style=for-the-badge&label=Downloads&colorA=191D20&colorB=4286F4)](https://www.npmjs.com/package/gde-contributions) [![Follow @MrAhmadAwais on X](https://img.shields.io/badge/FOLLOW%20@MrAhmadAwais%20%E2%86%92-gray.svg?style=for-the-badge&label=Downloads&colorA=191D20&colorB=F2B400)](https://x.com/MrAhmadAwais)

</h4>

<br>

# CLI: gde-contributions `gdec`

Covers every endpoint of the [Advocu Personal API](https://app.advocu.com/settings/integrations/personal-api).

- 📝 Create drafts of all 7 activity types, interactively or with flags
- 🏷️ Pick from the 86 current tags, with any case or spacing
- 📚 Batch create drafts from a JSON file, skipping ones already sent
- 🗃️ List and search your submitted activities, or print them as JSON
- ✏️ Update a submitted activity: pick fields, or pass flags
- 🔎 See every field, flag and allowed value with `gdec types`
- ⏱️ Stays under Advocu's 60 requests a minute and retries on 429

<br>

[![📟](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/install.png)][repo]

## Install

```sh
npm install -g gde-contributions
```

Then save your token from [Advocu settings, Personal API](https://app.advocu.com/settings/integrations/personal-api):

```sh
gdec login
```

For CI, set `ADVOCU_TOKEN` instead.

<br>

[![⚙️](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/usage.png)][repo]

## Usage

### Add a draft

Run `gdec` (or `gdec add`) and answer the prompts. Flags you pass are not asked again.

```sh
gdec add -x \
  --type public-speaking \
  --title "Building agents with Gemini" \
  --date 2026-10-01 \
  --event-format In-Person --country "United States" --city "Las Vegas" \
  --attendees 500 \
  --url https://example.com/talk \
  --tags "AI - Gemini, Build with AI"
```

- `-x` never prompts, for scripts.
- `--dry-run` validates and prints the request without sending it.
- `--json '{...}'` passes the whole draft at once.

Advocu's API only creates drafts. Submit them at [app.advocu.com/activities](https://app.advocu.com/activities) under My activities.

### Batch add

```json
[
  { "type": "content-creation", "title": "My article", "contentType": "Articles", "url": "https://example.com", "readers": 1200, "date": "2026-03-01", "tags": ["AI - Gemini"] },
  { "type": "workshop", "title": "Firebase workshop", "eventFormat": "Virtual", "attendees": 80, "date": "2026-04-12" }
]
```

```sh
gdec batch talks.json --dry-run   # check everything first
gdec batch talks.json             # asks once, then sends
```

- Entries can use the flag names (`url`, `readers`, `date`) or the API shape (`activityUrl`, `metrics.readers`, `activityDate`).
- Every entry is validated before anything is sent.
- Entries already sent from this machine, or already submitted, are skipped. `--force` sends them anyway.
- Results are saved next to the file as `talks.results.json`.

### List, show and update

```sh
gdec list                          # all submitted activities
gdec list --type public-speaking --from 2026-01-01
gdec list -q gemini --json
gdec show <id>
gdec update                        # pick an activity and fields
gdec update <id> --tags "AI - Gemini, Open Source" --attendees 650
```

GitHub repository and YouTube video activities are read only. Add them with the GitHub and YouTube buttons in Advocu.

### Reference

```sh
gdec types                         # fields, flags and values for every type
gdec types stories
gdec tags -q firebase
gdec drafts                        # drafts this CLI created
```

<br>

[![📃](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/options.png)][repo]

## Commands

| Command | Does |
| --- | --- |
| `add`, `a` | Create a draft |
| `batch <file>`, `b` | Create drafts from a JSON file |
| `list`, `ls` | List submitted activities |
| `show <id>` | Show one activity |
| `update [id]`, `u` | Update a submitted activity |
| `drafts` | Drafts this CLI created |
| `tags` | Valid tags |
| `types [type]` | Fields and allowed values |
| `remove`, `r` | How to delete (the API has no delete) |
| `login`, `logout`, `config` | Manage your token |

Run `gdec <command> --help` for every flag.

<br>

[![📝](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/log.png)](changelog.md)

## Changelog

[❯ Read the changelog here →](changelog.md)

<small>_Commits follow [Conventional Commits](https://www.conventionalcommits.org/). Up to 0.0.5 they used [Emoji-log](https://github.com/ahmadawais/Emoji-Log)._</small>

<br>

[![📃](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/license.png)][repo]

## License

- MIT © [Ahmad Awais](https://x.com/MrAhmadAwais).

<br>

[![🙌](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/connect.png)][repo]

## Connect

[![GitHub @AhmadAwais](https://img.shields.io/badge/GITHUB-gray.svg?colorB=191D20&style=for-the-badge)](https://github.com/ahmadawais) [![X @MrAhmadAwais](https://img.shields.io/badge/X-gray.svg?colorB=191D20&style=for-the-badge)](https://x.com/MrAhmadAwais) [![YouTube AhmadAwais](https://img.shields.io/badge/YOUTUBE-gray.svg?colorB=191D20&style=for-the-badge)](https://www.youtube.com/AhmadAwais) [![Blog: AhmadAwais.com](https://img.shields.io/badge/MY%20BLOG-gray.svg?colorB=191D20&style=for-the-badge)](https://AhmadAwais.com/) [![LinkedIn @MrAhmadAwais](https://img.shields.io/badge/LINKEDIN-gray.svg?colorB=191D20&style=for-the-badge)](https://www.linkedin.com/in/MrAhmadAwais/)

[repo]: https://github.com/AhmadAwais/gde-contributions
