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

- 📝 Add a draft of any of the 7 activity types in one full-screen form
- 🏷️ Pick from the 86 current tags, grouped and filtered as you type
- 📚 Batch create drafts from a JSON file, skipping ones already sent
- 🗃️ Browse your submitted activities full screen, or print them as JSON
- ✏️ Update a submitted activity: pick fields, or pass flags
- 📊 See your year in review and your reach with `gdec stats`
- 🔎 See every field, flag and allowed value with `gdec types`
- ⏱️ Stays under Advocu's 60 requests a minute and retries on 429

<br>

[![📟](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/install.png)][repo]

## Install

```sh
# Recommended.
npx gde-contributions

# OR an alternative global install.
npm install -g gde-contributions
gdec # run global alias
```

Needs Node.js 20 or later. Then save your token from [Advocu settings, Personal API](https://app.advocu.com/settings/integrations/personal-api):

```sh
gdec login
```

For CI, set `ADVOCU_TOKEN` instead.

<br>

[![⚙️](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/usage.png)][repo]

## Usage

The CLI has an **interactive** mode (the default in a terminal) and a **non-interactive** mode for scripts.

> **Note:** Advocu's API only creates drafts. Submit them at [app.advocu.com/activities](https://app.advocu.com/activities): Add New Activity, then Activity from Drafts.

### Add a Draft

#### 💬 Interactive Mode (Default)

Run `gdec` (or `gdec add`). In a terminal it opens a full-screen form. First pick what you did:

```sh
gdec
# OR
gdec add
# OR
gdec a
```

![gdec add: pick the activity type](https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/assets/screenshots/add-type.png)

Then every field of that type shows at once, with a live preview of the draft beside it. Flags fill the form in, so `gdec add -t public-speaking -T "My talk"` opens with those set.

![gdec add: a full-screen form with a live preview](https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/assets/screenshots/add.png)

Location fields show only for In-Person or Hybrid events, and in-person attendees only for Hybrid ones. On Tags, press `enter` to pick tags: they are grouped by prefix, filter as you type, and `space` picks any number of them.

![gdec add: the tag picker, filtered to web tags](https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/assets/screenshots/add-tags.png)

**Form keys:** `tab`/`shift+tab` or `↑`/`↓` move between fields, `enter` goes to the next field (in text areas it starts a new line), `←`/`→` or `space` change a choice, `ctrl+s` submits, `esc` goes back to the type picker (or cancels when `-t` gave the type), `ctrl+c` cancels.

Problems show under each field once you leave it, and `ctrl+s` jumps to the first one. Then you confirm (with a warning if you already sent this draft), and the draft id shows with where to submit it.

![gdec add: the draft is created](https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/assets/screenshots/add-done.png)

The preview sits beside the form from 100 columns and under it on narrower terminals. A long form scrolls with the field you are on. Under 60 columns the labels get shorter.

Without the full-screen UI (`--no-animation`, `CI`, a pipe, and so on) `gdec add` asks the same questions one at a time, as 0.1.0 did.

#### 🤖 Non-Interactive Mode (Automation)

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

### Batch Add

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

![gdec batch: a row per draft, a progress bar and an ETA](https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/assets/screenshots/batch.png)

- Entries can use the flag names (`url`, `readers`, `date`) or the API shape (`activityUrl`, `metrics.readers`, `activityDate`).
- Every entry is validated before anything is sent.
- Entries already sent from this machine, or already submitted, are skipped. `--force` sends them anyway.
- Results are saved next to the file as `talks.results.json`.

### List Activities

#### 💬 Interactive Mode (Default)

Browse your submitted activities full screen:

```sh
gdec list
# OR
gdec ls
```

![gdec list: a full-screen browser with counts per type and a sparkline](https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/assets/screenshots/list.png)

Press `enter` for every field of an activity, and `o` to open its URL:

![gdec list: the details of one activity](https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/assets/screenshots/list-details.png)

**List keys:** `↑`/`↓` or `j`/`k` move, `/` filters (by title, type, date, tag, city or id), `tab`/`shift+tab` or `←`/`→` switch type, `enter` shows details, `o` opens the URL in your browser, `q` or `esc` quits.

#### 🤖 Non-Interactive Mode (Automation)

```sh
gdec list -x                       # a table, as 0.1.0 printed it
gdec list --type public-speaking --from 2026-01-01
gdec list -q gemini --json
gdec show <id>
```

The filters (`--type`, `--from`, `--to`, `--updated-after`, `-q`, `--archived`) work in the browser too.

### Update an Activity

```sh
gdec update                        # pick an activity, pick fields, edit them
gdec update <id> --tags "AI - Gemini, Open Source" --attendees 650
```

In a terminal, `gdec update` opens the list browser to pick an activity (`enter` picks it, `i` shows its details), then the fields to change, then the same form as `gdec add` with their current values. GitHub repository and YouTube video activities are read only. Add them with the GitHub and YouTube buttons in Advocu.

### Year in Review

```sh
gdec stats              # this year, animated in a terminal
gdec stats --year 2025  # another year
gdec stats -x           # plain text
gdec stats --json       # JSON, for scripting
```

![gdec stats: your year in review](https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/assets/screenshots/stats.png)

It shows how many activities you logged by type and by month, your busiest month, your latest activity, and your total reach: the readers, attendees, impact, views and stars of the year's activities, added up. Archived activities are left out.

### Reference

```sh
gdec types                         # fields, flags and values for every type
gdec types stories
gdec tags -q firebase
gdec drafts                        # drafts this CLI created
```

### ✨ Animations and the Terminal UI

In a terminal you get:

- **Intro**: the GDE wordmark sweeps in next to a pair of code chevrons that draw themselves in the four Google colours, and the tagline types itself out. It takes one second, any key skips it, and commands fetch your activities while it plays.
- **`gdec add`** and **`gdec update`**: a full-screen form with a live preview card, a tag picker, inline validation and a confirm step.
- **`gdec list`**: a full-screen browser with a per-month sparkline, counts per type, type badges, metrics and a 🔒 for private activities.
- **`gdec batch`**: a row per draft (a spinner that turns into ✔ or ✖), a progress bar and an ETA.
- **`gdec stats`**: a year-in-review panel whose bars grow and numbers count up.

![The GDE intro while activities load](https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/assets/screenshots/intro.png)

**When it is off.** Animations and the full-screen screens only run when both stdin and stdout are a terminal and the run is interactive. They never run with:

- `--json`, `-x`/`--no-interactive`, or output piped to a file or another program
- `--no-animation`, or `GDEC_NO_ANIMATION=1`
- `CI` set, `NO_COLOR` set, or `TERM=dumb`

In those cases the output is exactly what 0.1.0 printed, so scripts keep working. The cursor and terminal are restored on Ctrl+C or an error. Set `GDEC_ASCII=1` to draw without Unicode (terminals without it get this automatically), and narrow terminals (under 60 columns) get a compact layout.

#### 🕰️ Coming from 0.1.0

- In a terminal, `gdec add`, `gdec update`, `gdec list` and `gdec batch` open full-screen screens instead of one prompt at a time. Pass `--no-animation` (or set `GDEC_NO_ANIMATION=1`) to get the 0.1.0 prompts back.
- `gdec list` in a terminal opens the browser. Pass `-x` for the 0.1.0 table. Piped output (`gdec list | grep ...`) is still the table.
- Scripts are not affected: with `-x`, `--json`, a pipe, or `CI`, every command prints what it printed in 0.1.0.
- Node.js 20 or later is required (0.1.0 ran on 18).

<br>

[![📃](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/options.png)][repo]

## Commands

| Command | Does |
| --- | --- |
| `add`, `a` | Create a draft (full screen in a terminal) |
| `batch <file>`, `b` | Create drafts from a JSON file |
| `list`, `ls` | List submitted activities (full screen in a terminal) |
| `show <id>` | Show one activity |
| `update [id]`, `u` | Update a submitted activity |
| `stats`, `s` | Your year in review |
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

- Thanks to the Google Developer Experts team and Advocu for the Personal API.
- MIT © [Ahmad Awais](https://x.com/MrAhmadAwais).

<br>

[![🙌](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/connect.png)][repo]

## Connect

[![GitHub @AhmadAwais](https://img.shields.io/badge/GITHUB-gray.svg?colorB=191D20&style=for-the-badge)](https://github.com/ahmadawais) [![X @MrAhmadAwais](https://img.shields.io/badge/X-gray.svg?colorB=191D20&style=for-the-badge)](https://x.com/MrAhmadAwais) [![YouTube AhmadAwais](https://img.shields.io/badge/YOUTUBE-gray.svg?colorB=191D20&style=for-the-badge)](https://www.youtube.com/AhmadAwais) [![Blog: AhmadAwais.com](https://img.shields.io/badge/MY%20BLOG-gray.svg?colorB=191D20&style=for-the-badge)](https://AhmadAwais.com/) [![LinkedIn @MrAhmadAwais](https://img.shields.io/badge/LINKEDIN-gray.svg?colorB=191D20&style=for-the-badge)](https://www.linkedin.com/in/MrAhmadAwais/)

[repo]: https://github.com/AhmadAwais/gde-contributions
