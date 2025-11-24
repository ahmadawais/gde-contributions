<h4 align="center">
    <a href="https://nodecli.com/?utm_source=FOSS&utm_medium=FOSS&utm_campaign=gde-contributions">
        <img src="https://raw.githubusercontent.com/ahmadawais/gde-contributions/main/image.png" alt="gde-contributions" />
</a>
<br>
<br>

Log your Google Developer Expert (GDE) Contributions to Advocu with the ease of a command line CLI.

<br>

[![DOWNLOADS](https://img.shields.io/npm/dt/gde-contributions?style=for-the-badge&label=Downloads&colorA=191D20&colorB=268637)](https://www.npmjs.com/package/gde-contributions) [![Learn Node.js CLI Automation](https://img.shields.io/badge/-NodeCLI.com%20%E2%86%92-gray.svg?style=for-the-badge&label=Downloads&colorA=191D20&colorB=268637)](https://nodecli.com/?utm_source=GitHubFOSS) [![Follow @_ahmadawais on X](https://img.shields.io/badge/FOLLOW%20@_ahmadawais%20%E2%86%92-gray.svg?style=for-the-badge&label=Downloads&colorA=191D20&colorB=268637)](https://x.com/_ahmadawais/)

</h4>

<br>

## Features

- 🚀 Interactive CLI for submitting GDE activities to Advocu
- 📝 Support for all GDE activity types:
  - Content Creation (Articles, Videos, Podcasts, etc.)
  - Public Speaking (Talks, Presentations)
  - Workshops (Training Sessions)
  - Mentoring
  - Product Feedback
  - Interaction with Googlers
  - Stories (Success Stories, Case Studies)
- 🔐 Secure token-based authentication
- 💻 Both interactive and CLI modes
- 🎨 Beautiful terminal UI with clack prompts

## Installation

```bash
npm install -g gde-contributions
```

Or use with pnpm:

```bash
pnpm add -g gde-contributions
```

## Usage

### Interactive Mode (Recommended)

Simply run the command and follow the prompts:

```bash
gde-contributions add
# or use the short alias
gdec add
```

### CLI Mode

You can also use CLI flags for automation:

```bash
gde-contributions add \
  --type content-creation \
  --title "My Awesome Article" \
  --description "A comprehensive guide to..." \
  --date 2024-01-15 \
  --content-type Articles \
  --url https://example.com/article \
  --readers 5000 \
  --no-interactive
```

## Activity Types

### Content Creation
Submit articles, videos, podcasts, books, demos, and more.

```bash
gdec add --type content-creation
```

### Public Speaking
Log your conference talks and presentations.

```bash
gdec add --type public-speaking
```

### Workshop
Record training sessions and workshops.

```bash
gdec add --type workshop
```

### Mentoring
Track your mentoring activities.

```bash
gdec add --type mentoring
```

### Product Feedback
Submit product feedback, bug reports, and feature requests.

```bash
gdec add --type product-feedback-given
```

### Interaction with Googlers
Log your interactions with Google employees.

```bash
gdec add --type interaction-with-googlers
```

### Stories
Share success stories and case studies.

```bash
gdec add --type stories
```

## Authentication

On first run, you'll be prompted to enter your Advocu access token. Get your token from [advocu.com](https://advocu.com).

The token is securely stored locally and reused for future submissions.

## Commands

### Add a Contribution

```bash
gde-contributions add [options]
# or
gdec a [options]
```

**Options:**
- `-t, --type <type>` - Activity type
- `-T, --title <title>` - Contribution title
- `-D, --description <description>` - Contribution description
- `-d, --date <date>` - Contribution date (YYYY-MM-DD)
- `-u, --url <url>` - Contribution URL
- `-c, --content-type <contentType>` - Content type (for content-creation)
- `-e, --event-format <eventFormat>` - Event format (Virtual, In-Person, Hybrid)
- `-C, --country <country>` - Country (for in-person/hybrid events)
- `-i, --in-person-attendees <number>` - In-person attendees
- `-a, --attendees <number>` - Total attendees
- `-r, --readers <number>` - Number of readers
- `-s, --time-spent <number>` - Time spent in minutes
- `-x, --no-interactive` - Disable interactive mode

### Remove a Contribution

```bash
gde-contributions remove
# or
gdec r
```

Note: The Advocu API currently does not support removing contributions via API. Please visit [advocu.com](https://advocu.com) to manage your contributions.

### Version

```bash
gde-contributions -v
# or
gdec --version
```

### Help

```bash
gde-contributions -h
# or
gdec --help
```

## Development

### Setup

```bash
git clone <repository-url>
cd gde-contributions
pnpm install
```

### Build

```bash
pnpm build
```

### Development Mode

```bash
pnpm dev
```

### Test Locally

```bash
pnpm build
npm link
```

## License

MIT © Ahmad Awais

## Author

**Ahmad Awais** ([@_AhmadAwais](https://twitter.com/_AhmadAwais))

---

Built with 💜 for the GDE community.
