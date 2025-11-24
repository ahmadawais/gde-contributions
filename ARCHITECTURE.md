# GDE Contributions CLI - Architecture

## How It Works

### Overall Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         User Terminal                            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    CLI Entry Point (index.ts)                    │
│  • Parse commands (add, remove, --help, --version)              │
│  • Show banner if no args                                       │
│  • Route to appropriate command handler                         │
└─────────────────────────────────────────────────────────────────┘
                              │
                ┌─────────────┴─────────────┐
                ▼                           ▼
    ┌───────────────────────┐   ┌───────────────────────┐
    │   add.ts Command      │   │  remove.ts Command    │
    │  • Select activity    │   │  • Show info message  │
    │  • Collect data       │   │  • Direct to Advocu   │
    │  • Validate inputs    │   └───────────────────────┘
    └───────────────────────┘
                │
                ▼
    ┌───────────────────────┐
    │  Authentication Flow  │
    │   (auth.ts + token.ts)│
    └───────────────────────┘
                │
                ▼
    ┌───────────────────────┐
    │   Activity Type       │
    │   Specific Collector  │
    │  • Content Creation   │
    │  • Public Speaking    │
    │  • Workshop           │
    │  • Mentoring          │
    │  • Product Feedback   │
    │  • Googler Interaction│
    │  • Stories            │
    └───────────────────────┘
                │
                ▼
    ┌───────────────────────┐
    │   Advocu API Client   │
    │   (auth.ts)           │
    └───────────────────────┘
                │
                ▼
    ┌───────────────────────┐
    │   Advocu API          │
    │   (api.advocu.com)    │
    └───────────────────────┘
```

---

## Authentication Flow

### First Time Setup

```
┌─────────────────────────────────────────────────────────────────┐
│  User runs: gdec add                                             │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  token.ts: getToken()                                            │
│  • Check local config for stored token                          │
│  • Config location: ~/.config/gde-contributions/config.json     │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────┴─────────┐
                    │  Token exists?    │
                    └─────────┬─────────┘
                         NO   │   YES
                    ┌─────────┴─────────┐
                    ▼                   ▼
        ┌───────────────────┐   ┌──────────────────┐
        │ First Time Setup  │   │ Return token     │
        │                   │   │ (skip to auth)   │
        │ 1. Show intro     │   └──────────────────┘
        │ 2. Ask to open    │
        │    advocu.com     │
        │ 3. Prompt for     │
        │    token input    │
        │ 4. Save to config │
        └───────────────────┘
                    │
                    ▼
        ┌───────────────────┐
        │ Token saved to:   │
        │ ~/.config/        │
        │ gde-contributions/│
        │ config.json       │
        │                   │
        │ {                 │
        │   "AdvocuAccess   │
        │   Token": "xxx"   │
        │ }                 │
        └───────────────────┘
                    │
                    ▼
        ┌───────────────────┐
        │ Return token      │
        └───────────────────┘
```

### Subsequent Runs

```
┌─────────────────────────────────────────────────────────────────┐
│  User runs: gdec add                                             │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  token.ts: getToken()                                            │
│  • Read from ~/.config/gde-contributions/config.json            │
│  • Token found ✓                                                │
│  • Return immediately (no prompts)                              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  auth.ts: auth()                                                 │
│  • Create API client with token                                 │
│  • Return client with request() method                          │
└─────────────────────────────────────────────────────────────────┘
```

---

## Add Command Flow (Interactive Mode)

```
┌─────────────────────────────────────────────────────────────────┐
│  User runs: gdec add                                             │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  Step 1: Show Banner                                             │
│  ▄▖▄▖▄▖                                                          │
│  ▌▌▌▌▙▌                                                          │
│  ▙▌▙▌▙▌                                                          │
│  GDE Contributions                                               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  Step 2: Authenticate                                            │
│  • Call auth() → getToken()                                     │
│  • Get stored token or prompt for new one                       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  Step 3: Select Activity Type (clack.select)                    │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ ? Select activity type                                   │   │
│  │   ○ Content Creation (Articles, Videos, Podcasts)       │   │
│  │   ○ Public Speaking (Talks, Presentations)              │   │
│  │   ○ Workshop (Training Sessions)                        │   │
│  │   ○ Mentoring                                           │   │
│  │   ○ Product Feedback                                    │   │
│  │   ○ Interaction with Googlers                          │   │
│  │   ○ Stories (Success Stories, Case Studies)            │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  Step 4: Collect Activity-Specific Data                         │
│  (Example: Content Creation)                                     │
│                                                                  │
│  • Title (text input, 3-200 chars)                              │
│  • Description (text input, max 2000 chars)                     │
│  • Date (text input, YYYY-MM-DD format)                         │
│  • Content Type (select: Articles, Videos, etc.)                │
│  • URL (text input, must start with http)                       │
│  • Readers (number input, min 1)                                │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  Step 5: Confirm Submission (clack.confirm)                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ ? Submit this contribution?                              │   │
│  │   ○ Yes                                                  │   │
│  │   ○ No                                                   │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  Step 6: Submit to Advocu API                                    │
│  • Show spinner: "Submitting contribution..."                   │
│  • POST to: https://api.advocu.com/personal-api/v1/gde/         │
│             activity-drafts/{activity-type}                      │
│  • Headers:                                                      │
│    - Content-Type: application/json                             │
│    - Authorization: Bearer {token}                              │
│  • Body: JSON with activity data                                │
└─────────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    │   Success?        │
                    └─────────┬─────────┘
                         YES  │   NO
                    ┌─────────┴─────────┐
                    ▼                   ▼
        ┌───────────────────┐   ┌──────────────────┐
        │ ✓ Success!        │   │ ✗ Error!         │
        │ Show success msg  │   │ Show error msg   │
        │ Exit with code 0  │   │ Exit with code 1 │
        └───────────────────┘   └──────────────────┘
```

---

## API Request Structure

### Example: Content Creation Submission

```
POST https://api.advocu.com/personal-api/v1/gde/activity-drafts/content-creation

Headers:
┌─────────────────────────────────────────────────────────────────┐
│ Content-Type: application/json                                  │
│ Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6...          │
└─────────────────────────────────────────────────────────────────┘

Body:
┌─────────────────────────────────────────────────────────────────┐
│ {                                                                │
│   "title": "Building Scalable APIs with Node.js",              │
│   "description": "A comprehensive guide to...",                 │
│   "activityDate": "2024-01-15",                                 │
│   "contentType": "Articles",                                    │
│   "activityUrl": "https://example.com/article",                 │
│   "metrics": {                                                   │
│     "readers": 5000                                             │
│   }                                                              │
│ }                                                                │
└─────────────────────────────────────────────────────────────────┘

Response (Success):
┌─────────────────────────────────────────────────────────────────┐
│ Status: 200 OK                                                   │
│ {                                                                │
│   "id": "draft-123456",                                         │
│   "status": "submitted",                                        │
│   ...                                                            │
│ }                                                                │
└─────────────────────────────────────────────────────────────────┘

Response (Error):
┌─────────────────────────────────────────────────────────────────┐
│ Status: 401 Unauthorized                                         │
│ → Token expired or invalid                                      │
│                                                                  │
│ Status: 400 Bad Request                                          │
│ → Validation error (missing fields, wrong format)               │
│                                                                  │
│ Status: 429 Too Many Requests                                    │
│ → Rate limit exceeded (30 requests/minute)                      │
└─────────────────────────────────────────────────────────────────┘
```

---

## File Structure & Responsibilities

```
gde-contributions/
│
├── src/
│   ├── index.ts                    # Entry point
│   │   └─→ Parses commands with Commander
│   │       Routes to command handlers
│   │
│   ├── commands/
│   │   ├── add.ts                  # Add command logic
│   │   │   └─→ Activity type selection
│   │   │       Data collection per type
│   │   │       API submission
│   │   │
│   │   └── remove.ts               # Remove command
│   │       └─→ Shows info message (API limitation)
│   │
│   ├── utils/
│   │   ├── auth.ts                 # API client factory
│   │   │   └─→ Creates fetch-based client
│   │   │       Handles API requests
│   │   │       Error handling
│   │   │
│   │   ├── token.ts                # Token management
│   │   │   └─→ First-time setup flow
│   │   │       Token storage (Conf library)
│   │   │       Token retrieval
│   │   │
│   │   ├── banner.ts               # ASCII art banner
│   │   │   └─→ Shows GDE branding
│   │   │
│   │   └── date.ts                 # Date utilities
│   │       └─→ ISO date formatting
│   │
│   └── types.ts                    # TypeScript types
│       └─→ Activity types
│           Option interfaces
│           Enums for all choices
│
├── dist/                           # Compiled output
│   └── index.js                    # Built CLI (executable)
│
└── package.json                    # Dependencies & config
    └─→ Bin entries: gdec, gde-contributions
```

---

## Data Flow for Each Activity Type

### 1. Content Creation
```
User Input → Validation → API Payload
─────────────────────────────────────
Title       → 3-200 chars → title
Description → max 2000    → description
Date        → YYYY-MM-DD  → activityDate
Content Type→ enum select → contentType
URL         → http(s)://  → activityUrl
Readers     → number > 0  → metrics.readers
```

### 2. Public Speaking / Workshop / Mentoring
```
User Input       → Validation → API Payload
──────────────────────────────────────────
Title            → 3-200 chars → title
Description      → max 2000    → description
Date             → YYYY-MM-DD  → activityDate
Event Format     → enum select → eventFormat
Attendees        → number > 0  → metrics.attendees
Country          → if in-person→ country (optional)
In-Person Count  → if hybrid   → inPersonAttendees (optional)
URL              → http(s)://  → activityUrl
```

### 3. Product Feedback
```
User Input          → Validation → API Payload
─────────────────────────────────────────────
Title               → 3-200 chars → title
Description         → max 2000    → description
Date                → YYYY-MM-DD  → activityDate
Content Type        → enum select → contentType
Product Description → max 500     → productDescription
Time Spent          → minutes > 0 → metrics.timeSpent
```

### 4. Googler Interaction
```
User Input       → Validation → API Payload
──────────────────────────────────────────
Title            → 3-200 chars → title
Description      → max 2000    → description
Date             → YYYY-MM-DD  → activityDate
Format           → enum select → format
Interaction Type → enum select → interactionType
Time Spent       → minutes > 0 → metrics.timeSpent
```

### 5. Stories
```
User Input         → Validation → API Payload
────────────────────────────────────────────
Title              → 3-200 chars → title
Description        → max 2000    → description
Date               → YYYY-MM-DD  → activityDate
Why Significant    → max 2000    → whyIsSignificant
Significance Type  → enum select → significanceType
URL                → http(s)://  → activityUrl
Impact             → number > 0  → metrics.impact
```

---

## Authentication Details

### Token Storage (using Conf library)

```
Location: ~/.config/gde-contributions/config.json

Structure:
{
  "AdvocuAccessToken": "your-token-here"
}

Security:
• Stored locally on user's machine
• Not transmitted anywhere except Advocu API
• File permissions: 0600 (user read/write only)
• Never logged or displayed (password input type)
```

### Token Usage Flow

```
1. getToken() called
   │
   ├─→ Check config.get('AdvocuAccessToken')
   │
   ├─→ If exists: return immediately
   │
   └─→ If not exists:
       │
       ├─→ Show intro message
       ├─→ Offer to open advocu.com
       ├─→ Prompt for token (password input)
       ├─→ Save to config
       └─→ Return token

2. auth() called with token
   │
   └─→ Return client object with request() method
       │
       └─→ request(endpoint, data)
           │
           ├─→ Build URL: baseUrl + endpoint
           ├─→ Add headers (Authorization: Bearer {token})
           ├─→ POST JSON data
           ├─→ Handle response/errors
           └─→ Return parsed JSON
```

---

## Error Handling

```
┌─────────────────────────────────────────────────────────────────┐
│  Error Type              │  Handling                             │
├─────────────────────────────────────────────────────────────────┤
│  401 Unauthorized        │  "Token expired or invalid"          │
│                          │  User needs new token from advocu.com│
├─────────────────────────────────────────────────────────────────┤
│  400 Bad Request         │  Show API error message              │
│                          │  Usually validation errors           │
├─────────────────────────────────────────────────────────────────┤
│  429 Rate Limit          │  "30 requests/minute exceeded"       │
│                          │  Ask user to wait                    │
├─────────────────────────────────────────────────────────────────┤
│  Network Error           │  Show connection error               │
│                          │  Check internet/API status           │
├─────────────────────────────────────────────────────────────────┤
│  Validation Error        │  Inline validation during input      │
│  (Client-side)           │  Prevents invalid submission         │
└─────────────────────────────────────────────────────────────────┘
```

---

## CLI vs Interactive Mode

### Interactive Mode (Default)
```
gdec add
│
├─→ Show banner
├─→ Show intro message
├─→ Interactive prompts (clack)
├─→ Validation on each input
├─→ Confirmation before submit
└─→ Pretty success/error messages
```

### CLI Mode (--no-interactive)
```
gdec add --type content-creation --title "..." --description "..." --no-interactive
│
├─→ No banner
├─→ No prompts
├─→ Validate all required flags present
├─→ Submit immediately
└─→ Simple success/error output
```

---

## Dependencies & Their Roles

```
┌──────────────────┬────────────────────────────────────────────┐
│ Package          │ Purpose                                    │
├──────────────────┼────────────────────────────────────────────┤
│ commander        │ CLI argument parsing & command routing     │
│ @clack/prompts   │ Interactive prompts (select, text, etc.)   │
│ chalk            │ Terminal colors & styling                  │
│ ora              │ Loading spinners                           │
│ conf             │ Config file management (token storage)     │
│ open             │ Open browser to advocu.com                 │
│ tsup             │ TypeScript bundler                         │
│ typescript       │ Type safety                                │
│ vitest           │ Testing framework                          │
└──────────────────┴────────────────────────────────────────────┘
```
