# Advocu GDE Personal API

Source: https://app.advocu.com/settings/integrations/personal-api

- Base URL: `https://api.advocu.com/personal-api/v1/gde`
- Headers: `Content-Type: application/json`, `Authorization: Bearer <token>`
- Rate limit: 60 requests a minute per IP, counted with sign-ins. Over it, HTTP 429 for a minute.
- There is no delete, and no way to list or submit drafts.

## Endpoints

| Method | Path | CLI |
| --- | --- | --- |
| GET | `/activities?from&to&updatedAfter&page&size` | `gdec list`, `gdec show` |
| PATCH | `/activities/{activityId}` with `{ "data": {...} }` | `gdec update` |
| POST | `/activity-drafts/{type}` returns `{ "id" }` | `gdec add`, `gdec batch` |

- `GET /activities` is sorted by submission date, oldest first. `size` is 1 to 100, default 10. Dates look like `2026-01-01T00:00:00Z`.
- Activity types: the 7 draft types below, plus `github-repository` and `youtube-video`, which are read only.
- PATCH works for the 7 draft types. Every field is optional. Tags may be any of the 331 activity tags.

## Draft types and fields

Every field is optional. `gdec types` prints this from the CLI's schema in `src/lib/schema.ts`.

- Common: `title` (3 to 200), `description` (up to 2000), `tags` (86 values, `gdec tags`), `activityDate` (YYYY-MM-DD), `activityUrl` (http(s), up to 500), `additionalInfo` (up to 2000), `private`.
- `content-creation`: `contentType` (Articles, Books, Code contribution, Demos, Newsletters, Podcasts, Videos), `metrics.readers`.
- `public-speaking`, `workshop`, `mentoring`: `metrics.attendees`, `eventFormat` (In-Person, Virtual, Hybrid). For In-Person or Hybrid: `country`, `city`, `cityState`, `cityPlaceId` (each up to 100, place id up to 500). For Hybrid: `inPersonAttendees`.
- `product-feedback-given`: `contentType` (Early access program, Product feedback session), `productDescription` (up to 500), `metrics.timeSpent` (minutes). No URL.
- `interaction-with-googlers`: `format` (Survey, Video feedback, In-person feedback sessions, Online feedback sessions, Feedback summits, User study / focus group, Feedback submissions, Other), `interactionType` (Product feedback (research studies, roadmap input, Customer Advisory Boards, EAP); File bugs / help out with finding bugs; GitHub; Stack Overflow; Industry; Other interactions with Google Product Teams), `metrics.timeSpent`, `additionalLinks` (up to 2000). No URL.
- `stories`: `whyIsSignificant` (up to 2000), `significanceType` (Diversity & Inclusion, Helping Business, Social Impact, Feedback to Google, Community Leading, Technology / Open source), `metrics.impact`. No date.
