# Sticky Notes

A single-page sticky-notes board built with React and TypeScript, without stock components: every drag, resize and drop is hand-built on Pointer Events. All four features of the assessment and all five bonuses are implemented.

## Run locally

Requires Node 24 (pinned in `.nvmrc`; with nvm, run `nvm use`).

```sh
npm ci
npm run dev       # http://localhost:3000
```

Production build:

```sh
npm run build     # type-checks, then bundles into dist/
npm run preview   # serves dist/ at the URL Vite prints
```

| Script                 | What it does                                          |
| ---------------------- | ----------------------------------------------------- |
| `npm run lint`         | ESLint (type-checked rules, React Hooks, jsx-a11y)    |
| `npm run type-check`   | `tsc --noEmit`                                        |
| `npm run format:check` | Prettier, check only                                  |
| `npm test`             | Vitest unit tests for the pure logic                  |

Desktop only: latest Chrome, Firefox and Edge, at 1024×768 or larger. The board is a fixed 960×640.

### Where notes are saved

By default notes go through the async mock REST API (bonus V). To use localStorage directly (bonus III) instead:

```sh
VITE_NOTES_BACKEND=local npm run dev
```

The mock keeps its data in its own localStorage key, so the two backends never share notes.

### Testing the error states

The mock API can fail a share of its requests through the `mockFailRate` URL parameter, from 0 (never, the default) to 1 (always). It only affects the default mock backend, and it is read when the page loads, so reload after changing it.

| To see                      | Open                                    | What happens |
| --------------------------- | --------------------------------------- | ------------ |
| The load error              | `http://localhost:3000/?mockFailRate=1` | Every request fails: the board shows "Couldn’t load your notes." Retry fails again; Continue without saving opens an editable board and the header shows "Not saving". |
| A failed save               | `http://localhost:3000/?mockFailRate=0.5` | Half the requests fail. Reload until the board loads, then change a note: about every other change shows "Couldn't save", and the next change tries again. |
| Retry recovering            | `http://localhost:3000/?mockFailRate=0.5`, then Retry on the load error | Retry soon succeeds and the saved notes appear. |

Remove the parameter and reload to go back to normal; notes saved through the mock are kept.

## Features

| Brief item                     | How to use it                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------ |
| 1. Create a note               | Drag on empty board space; the note takes the rectangle you drew.                                      |
| 2. Resize a note               | Drag the grip in the note's bottom-right corner.                                                       |
| 3. Move a note                 | Drag the note.                                                                                         |
| 4. Remove a note               | Drag it onto the trash zone in the board's bottom-right corner; it highlights while a release would delete. |
| I. Enter / edit text           | Double-click a note, or Tab to it. Enter, Esc, Tab or a click outside finishes; Shift+Enter adds a line. |
| II. Bring to front             | Any press on a note raises it above the notes it overlaps.                                            |
| III. Save to localStorage      | Run with `VITE_NOTES_BACKEND=local` (see [above](#where-notes-are-saved)); notes are saved on every change and restored on page load. |
| IV. Note colors                | Pick one of the five swatches on a note.                                                               |
| V. Save to an async mock REST API | On by default: an in-app mock server answers after a 300-900 ms delay. The header shows Saving… / Saved / Couldn't save. |

Esc cancels any drag in progress: a moved or resized note goes back to where it was, and a note being drawn is not created.

## Approach

- **No ready-made UI.** No component, drag-and-drop or resize libraries; the only runtime dependencies are `react` and `react-dom`. Styling is plain CSS.
- **One pure reducer** (`useReducer` with typed actions, no state library) owns the notes. It is unit-tested without React.
- **Drags do not render.** While the pointer moves, positions are written straight to the DOM; the new position or size is committed to the state once, on release. Unchanged notes keep their object identity, so only the card that changed re-renders.
- **Storage sits behind an async contract** with two implementations (mock REST API and localStorage), so the UI never knows where notes are kept. Everything read back is validated before it reaches the state, and saves run one at a time with only the newest waiting.

How the pieces fit is described in [`docs/architecture.md`](docs/architecture.md).

## Assumptions

- The board has a fixed size; it does not follow the window.
- A note is created by dragging only. A press that moves 4 px or less is a click and creates nothing.
- Notes always stay fully inside the board, so none can be lost off an edge.
- A note can be resized down to 40×40 px.
- A press that starts on a note moves it; it never starts a new note.
- A new note is yellow and empty, and opens ready to type.

## Known limitations

- Moving, resizing and deleting need a pointer; there is no keyboard alternative for them.
- Only the bottom-right corner resizes a note.
- There is no click-to-create and no undo.
- Dragging a note that is not on top saves the board twice (once when it is raised, once on release).
- If the saved notes cannot be loaded, the board offers Retry or Continue without saving; after the latter nothing is saved for that session, so the unreadable data is never overwritten.
- A save still in flight when the tab closes can be lost.
- The API is a mock inside the app: one board, no accounts, and no syncing between tabs that are open at the same time.

## Testing

Vitest covers the pure logic: the notes reducer, the board geometry, the parsing of saved notes, the mock server and API repository, and the save queue (with fake timers for ordering, latest-wins and failures). Browser behaviour was checked by hand in Chrome, Firefox and Edge.

## Project structure

```
src/
├── components/   React components and their CSS
├── hooks/        gestures/ (the generic drag) and notes/ (store, note drags, persistence)
├── helpers/      Pure functions: geometry, saved-notes parsing, mock API flag
├── lib/          Reducer, repositories, mock server, save queue, constants
└── types/        Shared types, one file per domain
```

## How the work was tracked

[`roadmap.md`](roadmap.md) lists every feature in the order it was built, the decisions and trade-offs behind each one, and what came up along the way.
