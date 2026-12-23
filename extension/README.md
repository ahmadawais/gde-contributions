# GDE Advocu Bulk Add

Paste many GitHub repo and YouTube video URLs on Advocu and post them all in one go. Submit all your drafts in one go.

A small Chrome extension (Manifest V3, plain JS, no build step). Its panel only shows on `https://app.advocu.com/activities`.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick this `extension/` folder.
3. Updated the folder? Click the reload icon on the extension, then reload the Advocu tab.

## Use: Bulk add

1. Sign in and open https://app.advocu.com/activities.
2. Click **Bulk add**, next to "Add YouTube activity".
3. Paste one URL per line. Lines starting with `#` are ignored.
4. Check the preview: each line shows as ready, duplicate, invalid or posted before.
5. Click **Post N**. Nothing is posted before you click it.
6. Watch it work: it opens Advocu's own form for each URL, waits for the preview, clicks "Post it!".
7. **Stop** halts after the current item.
8. At the end, **Load failed into list** puts the failed URLs back in the box to retry.

## Use: Drafts

1. Click **Bulk add**, then the **Drafts** tab.
2. Optional: paste numbers, one per line as `title fragment = number` (case-insensitive, longest match wins).
3. Click **Scan drafts**. It opens Advocu's Drafts tab, scrolls to the end and lists every draft.
4. Per draft: untick to leave it, type a number (attendees, readers or impact), untick **Add image** to skip the image.
5. Click **Submit N drafts**. Nothing is submitted before you click it.
6. Per draft it clicks Edit, fills an empty required number with yours, clicks Next, attaches a thumbnail, clicks Submit.
7. No number for an empty required number: marked "needs number", closed untouched. Type one and submit again.
8. Any other empty required field (text, description, select): marked "missing", closed untouched. Fix it on Advocu.
9. It never fills text, and never clicks Save draft, Remove or Duplicate.
10. **Stop** halts after the current draft.

## Thumbnails

- YouTube links: the video's thumbnail (maxres, else hq).
- GitHub links: GitHub's social card for the repo, PR or issue.
- Other links: the page's `og:image`, else `twitter:image`.
- No link or no image: submitted without one, noted on the row.
- JPEG, PNG, GIF or WEBP only, up to 5 MB.
- The background worker fetches them, so the extension asks to read all https sites (`https://*/*`).
- That is broad on purpose for a one-off personal tool: it only fetches a draft's own link, only when you click Submit. Remove the extension when done.

## What Bulk add accepts

- GitHub repos: `github.com/owner/repo`. Trailing slashes, `.git`, query strings and deeper paths are stripped.
- YouTube videos: `watch?v=`, `youtu.be/`, `shorts/` and `live/` links, posted as `https://www.youtube.com/watch?v=ID`.
- Anything else is shown as invalid and skipped.
- Duplicates in the list are posted once.

## History

- Every URL it posts is saved in the extension's local storage.
- It skips those next time. Tick **Post again even if posted before** to override.
- Only posts made by this extension are known. Activities you added by hand are not.
- Removing the extension deletes the history.

## Remove

When you are done, open `chrome://extensions` and click **Remove** on GDE Advocu Bulk Add.

## Fixing it

Advocu's selectors are in `SEL` at the top of `content.js` (Bulk add) and `drafts.js` (Drafts). If Advocu changes its markup, fix them there.

## Test

`pnpm test` runs `urls.test.js` (URL parsing, deduping, history, thumbnail sources, `title = number` lines).
