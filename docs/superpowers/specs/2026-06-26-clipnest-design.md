# ClipNest Design

## Goal

Build ClipNest, a Windows tray clipboard history tool for text snippets. It stays out of the way, opens quickly with a global shortcut, stores data locally in SQLite, and helps users find, favorite, and reuse copied text.

## Product Direction

ClipNest should feel like a minimal efficiency tool, closer to Raycast or PowerToys Run than a full notes app. The main UI is a compact command-palette-style window with a search box and a keyboard-friendly list.

## Version 1 Scope

V1 includes:

- Windows tray app
- global shortcut: `Ctrl+Shift+V`
- automatic clipboard text capture
- SQLite local database
- search by text content
- favorite and unfavorite clips
- click or press Enter to copy a clip back to clipboard
- tray menu for opening, pausing capture, clearing non-favorite history, and quitting
- privacy-first local-only behavior

V1 excludes:

- cloud sync
- account login
- image clipboard history
- file clipboard history
- rich text preservation
- cross-device sync
- mobile apps
- OCR
- plugin system

## User Experience

The app starts silently into the Windows tray. The user can open the history window from the tray menu or by pressing `Ctrl+Shift+V`.

The window appears near the center of the screen. It contains:

- a single search input at the top
- a compact list of matching clipboard entries
- a favorite marker for saved entries
- timestamp or relative age as secondary text

Keyboard behavior:

- typing filters immediately
- `ArrowUp` and `ArrowDown` move selection
- `Enter` copies selected clip and hides the window
- `Esc` hides the window
- `Ctrl+F` or `Star` toggle favorite for the selected clip

Mouse behavior:

- click an item to copy it
- click the star icon to favorite or unfavorite

## Tray Menu

Tray menu items:

- Open ClipNest
- Pause Capture / Resume Capture
- Clear Non-Favorites
- Quit

The tray icon should indicate paused state if practical in V1. If not, paused state can be visible in the menu label.

## Data Rules

ClipNest records only clipboard text.

Default capture rules:

- do not save empty text
- do not save text shorter than 2 characters
- do not save text longer than 10000 characters
- do not create duplicate rows for identical text
- when copied text already exists, update `created_at`
- ignore clipboard changes caused by ClipNest itself copying an item back
- when history exceeds 5000 rows, delete oldest non-favorite rows

## SQLite Schema

```sql
CREATE TABLE clips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content TEXT NOT NULL,
  normalized_content TEXT NOT NULL UNIQUE,
  favorite INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  use_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_clips_favorite_created
  ON clips (favorite DESC, created_at DESC);

CREATE INDEX idx_clips_normalized
  ON clips (normalized_content);
```

## Search

V1 search can use simple SQLite `LIKE` matching against `normalized_content`.

Results are sorted by:

1. favorite first
2. most recently copied or used
3. higher use count as a tie-breaker

Future versions can add FTS5 if search needs to scale further.

## Architecture

Use Electron for the tray app and native clipboard/global shortcut support.

Main process responsibilities:

- create tray icon and tray menu
- register global shortcut
- poll or watch clipboard text changes
- own SQLite access
- expose safe IPC handlers
- show/hide the command window

Renderer responsibilities:

- render search input and clip list
- handle keyboard navigation
- request searches through IPC
- request favorite toggle and copy actions through IPC

Preload responsibilities:

- expose a small `window.clipnest` API
- keep Node APIs unavailable to the renderer

## Privacy And Security

ClipNest does not send clipboard data over the network.

The renderer should not have direct database or filesystem access. All persistence should go through IPC handlers in the main process.

Future versions may add an exclusion list for apps or regex patterns, but V1 keeps privacy simple and local-only.

## Testing And Verification

Automated tests:

- database insert deduplicates normalized content
- short, empty, and oversized text are rejected
- favorite clips are not deleted during cleanup
- search returns favorite and recent clips first
- copying a clip updates `last_used_at` and `use_count`

Manual verification:

- app starts in tray
- `Ctrl+Shift+V` toggles window
- copying text from another app appears in history
- pause capture stops recording
- search filters results
- selecting a clip copies it back to clipboard
- favorite toggle persists
- clear non-favorites keeps favorites
- app quits cleanly

## Implementation Notes

Use a focused file structure:

- `src/main.js`: Electron app, tray, shortcut, clipboard loop
- `src/preload.js`: safe renderer bridge
- `src/db.js`: SQLite schema and query functions
- `src/clipboard.js`: capture filtering and dedupe logic
- `src/renderer/index.html`: command window shell
- `src/renderer/styles.css`: minimal dark UI
- `src/renderer/app.js`: search, keyboard navigation, list rendering
- `test/db.test.js`: database behavior tests
- `test/clipboard.test.js`: capture filtering tests

Prefer `better-sqlite3` for simple synchronous local database access if it installs cleanly. If native install becomes painful, use `sqlite3` or a small WASM-backed alternative after testing packaging impact.
