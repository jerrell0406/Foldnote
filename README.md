# Foldnote

A responsive notebook for short, searchable text notes. Each visitor gets an independent notebook with six editable examples. No registration is required.

## Run locally

Use **Node.js 24** with npm. In the directory containing this README:

```sh
npm ci
npm run dev
```

Open http://localhost:3000 and keep the terminal open. The dev command builds the Vue client and starts Express on the same port. Run it again after editing the client. On Windows, double-clicking **Start-Windows.cmd** runs these steps. On the first run npm requires internet access.

- **Tests** — Run `npm test`. The suite starts a real HTTP server on a temporary port, uses a temporary SQLite file, and removes it when finished. It does not change your notes.
- **Production** — Run `npm run build:web`, then `npm start`. The environment variables `PORT` and `DATABASE_PATH` default to 3000 and `./data/notes.sqlite`. The local server listens on 127.0.0.1 by default. Set `HOST=0.0.0.0` on a container host.
- **Docker** — Run `docker compose up --build` from this directory. Open http://localhost:3000. Stop with `docker compose down`. The named volume keeps your data between runs. Do not use the volume removal flag if you need the notes.

## If startup fails

- `node` or `npm` missing — install Node.js 24, then reopen the terminal.
- `EADDRINUSE` — close the previous instance before starting another one.
- Missing packages — return to the directory containing package.json and run `npm ci`.
- On Windows, use Command Prompt or `npm.cmd` if PowerShell blocks npm scripts.

## Try it

1. Click **New note**, enter a title and body, add an optional label and select a paper colour. Pick one of 14 presets or use Custom. Choose a drawing, hide it with No picture, or use your own photo. Pin it if you want it at the top. Save with **Create note**.
2. Search the title, content or label. Click a label to filter by it. Toggle **Pinned** or switch between grid and list. Pinned notes stay first within all three sort orders.
3. Open a note to read its full text, edit it and save. Reload to check persistence.
4. Use the three-dot menu and choose **Delete note**. Cancel first to check that the note stays. Repeat and confirm to remove it.
5. Press / or Ctrl+K to search. Ctrl+Enter saves an open note. Escape closes a dialog and prompts before discarding an edited draft. The Mac equivalents use Command.

## Recover an interrupted edit

1. Start a note and enter a title and body. Tap **Add label** and type a label, or tap an existing label. Pressing Done on the label field leaves the editor open.
2. When **Draft on this device** appears, reload the page without saving. Choose **Resume draft** and check the title, body and label.
3. Tap **Create note** or **Save changes** to write to the server. Reload again to check that the note is there and the draft prompt is gone. To abandon an edit, choose **Cancel** and then **Discard**.

Drafts use browser storage in the same notebook and browser profile. The app removes drafts older than seven days when it next checks that notebook. Clearing cookies or site data, leaving private browsing or switching browsers can make drafts unavailable. If storage is blocked or full, the editor shows **Draft backup unavailable**. Save manually before leaving the page. If the original note was changed or removed elsewhere, recovery opens a copy to protect the newer version.

## Change a picture or colour

1. In grid view, tap the headphones on **On repeat**, or open any note.
2. Under **Paper colour**, try Aqua or choose **Custom**. The headphones should remain selected.
3. Under **Picture**, choose a different drawing, tap **Use my photo** for a JPG, PNG or WebP up to 12 MB, or select the crossed circle for no picture.
4. If the gallery stays closed, copy an image in your Photos app and tap **Paste photo** when it appears. You can also paste the image into the note text. An embedded browser may block both options. Opening Foldnote in Chrome or Safari uses that browser’s separate notebook.
5. Check the photo preview before tapping **Save changes**. Refresh and confirm only that note changed. The compact list omits pictures.

Mobile regression check. Open a note, edit its title and press Enter. The editor should stay open. Tap the photo input and cancel the picker. The existing picture and draft should remain. Try again with an image. The preview should change without a save. Use Cancel and Discard to verify the original note stays unchanged.

The editor scales photos to fit within 232 × 168 pixels. It sends a thumbnail on save. The original file stays on the device. Local thumbnails live in the pictures folder next to the database. Keep both when making backups. The hosted version uses a private R2 bucket. Replacing a photo or deleting the note also removes its old thumbnail during normal operation.

## How the parts fit

Vue 3 and plain JavaScript handle the UI. `src/App.vue` owns the editor state and derives the visible notes with a computed filter. `src/api.js` calls the API using fetch and async/await. Express 5 in `server/app.js` validates input and runs parameterized SQL. The local database adapter in `server/sqlite.js` uses Node's built-in SQLite module. The initial schema is in `drizzle/0000_notes.sql`. The next migration, `drizzle/0001_picture.sql`, adds an optional picture field for existing notebooks.

| Method | Path | Success |
| --- | --- | --- |
| GET | /api/notes | 200 and all notes in this notebook |
| GET | /api/notes/:id | 200 and one note |
| POST | /api/notes | 201 and the created note |
| PUT | /api/notes/:id | 200 and the replacement note |
| DELETE | /api/notes/:id | 204, empty body |

Send JSON with a nonblank title (1–100 characters) and content (1–10,000). Optional fields are label (up to 28), color, picture, pinned and version. A color can be a preset or a six-digit hex code. The picture can be a drawing name, none, an existing thumbnail key from the same note, or a small WebP or PNG data URL. GET /api/notes/:id/picture?key=... serves the current thumbnail only within that notebook. The editor sends the current version when saving. Delete accepts the same version as an optional query parameter. A stale version returns 409. An absent or inaccessible note returns 404. Invalid input returns 400.

A small example for a REST client with cookies enabled:

```json
{"title":"API test","content":"Remember to test Cancel.","label":"QA","color":"mint","pinned":true}
```

The server assigns a random HttpOnly cookie on the first request. Keep the cookie between requests. All note reads, updates and deletes are scoped to that identifier. A browser that clears the cookie loses access to that notebook. This is an anonymous demo without account recovery, cross-device sync or an automatic retention policy. Avoid storing personal information in the demo.

## Development Process

AI assistance was used for planning, implementation, illustrations, documentation and testing. The prompts below are reproduced in Chinese with English translations. The checks describe work carried out in an AI-assisted development environment. They do not imply that an applicant manually completed those checks.

### 1. Making the brief runnable

**Prompt** — “一起做出可运行的项目，附中文讲解和测试步骤” (“Let's build a runnable project together, with a Chinese explanation and testing steps.”) The supplied brief required a Vue client, a REST API, SQL storage and confirmation before deletion.

**Output** — The assistant produced a Vue editor, Express endpoints, SQLite schema, automated tests and a companion guide.

**Change and verification** — The local API was exercised through real HTTP requests using a temporary file, including closing the database and reopening it. A browser test used a bilingual note and tried cancelling a deletion before confirming it. The test suite also checks that a different visitor cannot edit a note by ID.

**Reason** — A UI can appear to save while only updating memory. The restart and isolation checks catch two failures that a screenshot would miss.

### 2. Using the notebook on a phone

**Prompt** — “做一个简洁的笔记本，支持搜索、置顶和彩色标签，手机也要好用” (“Make a simple notebook with search, pinning and colored labels. It should work well on mobile too.”)

**Output** — The assistant built a card grid, per-note labels, a pin filter and a compact editor.

**Change and verification** — Previewing at 320, 390 and 580 CSS pixels exposed tight spacing in the toolbar. The narrow layout hides redundant sort icons and keeps the text label. Search, pinning, list view and editing were also exercised in the browser.

**Follow-up** — A phone user reported that tapping **Add label** could close or reload the page and lose an edit. The editor now uses label buttons inside the page and keeps the save button outside the scrolling area. `src/drafts.js` backs up edits locally, using the notebook scope returned by the API. In a 390-pixel-wide browser preview, the title, body and Chinese label survived a forced reload. Saving and reloading preserved the note. At 320 pixels, tapping an existing label kept the editor open and discarding the draft removed it. The original phone crash was not reproduced on a physical device.

**Reason** — Keeping action names visible helps on touchscreens. Local drafts protect unfinished text even if the browser closes unexpectedly, while the user still decides when to save to the server.

### 3. Separating pictures from paper colours

**Prompt** — “for the picture can i want it like it can change by our own” followed by “and i also want to add more colour”.

**Output** — An independent drawing picker, a custom photo option and a wider palette with a custom colour control.

**Change and verification** — Previously the colour determined the picture. Existing notes still show the original drawing until edited. In a local browser test, the headphones stayed selected on aqua paper after refresh. A second edit used a photo and custom dark blue paper. Both persisted after reloading. The label placeholder was adjusted for contrast. After a report of a mobile picker failing to open, the hidden input was replaced with direct file controls and the editor was changed to use explicit saves. A narrow browser preview exercised selection, no response from the picker and pasting a copied image. API tests check isolation and cleanup when a photo changes.

**Reason** — A user may want to keep a music drawing when changing the background. Making a small thumbnail reduces storage and avoids sending a full camera image.

## Deployment

The Docker image runs Express and stores SQLite in /app/data. On a container host, mount a persistent volume there and run a single replica. The health endpoint is /api/health. Serve the frontend and API from the same origin. Confirm that data survives restarts before sharing a link.

The optional hosted build in `hosting/` bundles the same client and Express routes for a Worker with a D1 SQL binding named DB and R2 storage named BUCKET. Apply both schema migrations in order on the host. Local SQLite data and hosted notes are separate. For local use or Docker, the hosted adapter is unnecessary.

## Credits

DM Sans is served locally via Fontsource. Icons are from Lucide. The paper sketches are original SVG paths in src/Sketch.vue.
