# Roadmap: Sticky Notes take-home

How the assessment was planned and built: every feature in the order it shipped, the extras added on top of the brief, the decisions behind each one, the bugs found, and a timeline. From F1 on, each feature was ticketed, planned, built in its own branch in small phases, reviewed, and merged through a pull request; F0, the environment, was the first commit on `main`.

## Status legend

`Not started` → `Ticketed` → `Planned` (plan approved) → `In progress` → `Pushed` (in `main`; through a PR from F1 on)

## Features

| #   | Feature                                        | Brief item  | Type    | Status      |
| --- | ---------------------------------------------- | ----------- | ------- | ----------- |
| F0  | Environment: Vite + React + TS, tooling, rules | Setup       | -       | Pushed      |
| F1  | Create a note by dragging on the board         | Required 1  | feature | Pushed      |
| F2  | Move a note                                    | Required 3  | feature | Pushed      |
| F3  | Resize a note                                  | Required 2  | feature | Pushed      |
| F4  | Delete a note by dropping it on a trash zone   | Required 4  | feature | Pushed      |
| F5  | Edit note text                                 | Bonus I     | feature | Pushed      |
| F6  | Bring a note to the front                      | Bonus II    | feature | Pushed      |
| F7  | Note colors                                    | Bonus IV    | feature | Pushed      |
| F8  | Persist notes in localStorage                  | Bonus III   | feature | Pushed      |
| F9  | Persist notes through an async mock REST API   | Bonus V     | feature | Pushed      |
| F10 | README and architecture description            | Deliverable | impr    | Pushed      |

All four required features and all five bonuses were in scope (decided 2026-11-27).

## Nice to haves (off-script)

Not asked for by the brief. Each is a product-behaviour choice added on top; none is required.

| ID  | Nice to have                                                     | Attaches to | Why it is off-script                                        | Status          |
| --- | ---------------------------------------------------------------- | ----------- | ----------------------------------------------------------- | --------------- |
| N1  | Drag-to-create with a live preview rectangle                     | F1          | Brief only says "specified size at specified position".     | Shipped (F1)    |
| N2  | Minimum note size; a too-small drag is cancelled                 | F1          | Brief sets no minimum.                                      | Partial: a drag under the threshold is cancelled; resize stops at 40×40 |
| N3  | Drag in any direction (up and left included)                     | F1          | Brief says nothing about drag direction.                    | Shipped (F1)    |
| N4  | Clamp notes inside the board edges                               | F1, F2, F3  | Brief does not say whether notes may overflow.              | Shipped (F2+F3) |
| N5  | Esc cancels a drag in progress                                   | F1          | Extra usability behaviour.                                  | Shipped (PR #9) |
| N6  | A drag that starts on an existing note does not create a new one | F1, F2      | Needed so create and move never fight over the same press.  | Shipped (F2+F3) |
| N7  | A plain click creates a default-size note                        | F1          | F1 ships drag-only; click is an add-on.                     | Not started     |
| N8  | Resizable board (fixed size by default)                          | F1          | Brief only sets a 1024×768 minimum screen.                  | Not started     |
| N9  | More note colors beyond the default yellow                       | F1, F7      | F1 ships yellow only; the colour picker is bonus IV (F7).   | Shipped (F7, five swatches) |
| N10 | Resize from every edge and corner (8 handles)                    | F3          | F3 ships the bottom-right handle only.                      | Not started     |

## Dependencies between features

- F2, F3 and F4 all need a gesture primitive (pointer tracking). F1 built it: `useDragGesture` (`src/hooks/gestures/drag-gesture.hook.ts`); the others reuse it.
- F6 and F7 touch the note entity and the reducer; F8 and F9 consume the final shape of `Note`, so they merged after F5 and F6.
- F8 and F9 share one `NotesRepository` contract; the UI must not know which implementation it uses. F8 defined it, so F9 came after F8.
- F10 comes last: it describes what was actually built.

## Decisions and trade-offs

What was chosen, what was rejected, and why. One entry per feature or engineering choice.

### Engineering

- **Plain CSS.** The brief asks for no ready-made solutions, and plain CSS keeps the runtime dependencies at `react` and `react-dom`. Rejected: Tailwind, a toolchain with no payoff at this size.
- **One `useReducer`, no state library.** One store with one owner (`App`) needs no library; a pure reducer with a typed action union is fully unit-testable and checks every payload at compile time. Rejected: Redux or Zustand, a dependency for a single store.
- **No barrel files.** Every file imports the file that defines the thing; types and helpers by namespace (`import type * as Notes`, `* as GeometryUtils`). The linter bans `export * from`, and `import-x/no-cycle` guards against cycles. Rejected: a `types/index.ts` namespace barrel.
- **Vitest for pure logic only.** The reducer, geometry, storage parsing, mock server and save queue are pure, so a unit test is the cheapest proof. Hooks and gestures are checked by hand in Chrome, Firefox and Edge.
- **Node 24, pinned in `.nvmrc`.** A mature LTS line. Rejected: Node 26 (newest LTS, less mature) and an `engines` field (not needed for a pin).
- **Strict lint from day one.** Type-checked ESLint rules, React Hooks and jsx-a11y; `no-floating-promises`, `no-unsafe-*` and `no-explicit-any` are errors, since a new codebase has no debt to excuse. ESLint stays on v9 because `eslint-plugin-jsx-a11y` does not support v10 yet.

### Features

- **F1, create.** Drag-only creation on a fixed 960×640 board; a press that moves 4 px or less creates nothing. The live preview is written to a DOM node through a ref, so a drag causes zero React renders and the reducer runs once, on release. Ids come from `crypto.randomUUID()` in `useNotesReducer`, keeping the reducer pure. `useDragGesture` reports client coordinates and knows nothing about notes, so F2-F4 reuse it. Rejected: preview in React state (one render per `pointermove`), click-to-create (N7) and a window-sized board (N8).
- **F2 + F3, move and resize, one ticket.** Both are drags on an existing note that must stop the board from treating the press as "create", so the note-side wiring (`useDragNote`) was designed once. Notes are clamped inside the board (N4), because the board clips overflow and a note dragged off it could never be grabbed back. One bottom-right resize handle, minimum 40×40. Rejected: two sequential tickets (the same component and reducer reworked twice) and all 8 handles (N10).
- **F4, delete on the trash.** The hit test is the pointer's position, not the note's overlap, so it behaves the same for every note size. The drop area runs from the trash's top-left corner to infinity right and down, because a note clamped at the board edge while the pointer keeps going could otherwise come to rest hidden under the trash. The trash sits in the board's bottom-right corner above every note; it is measured once per drag, and the armed state is a `data-drop` attribute styled by CSS (no render). Only a move deletes; a resize never does. Rejected: rect overlap, and a trash strip outside the board.
- **F5, edit text.** A double-click (or Tab) enters edit mode, so the whole note still drags; Enter, Esc, Tab or a click outside leaves it, Shift+Enter adds a line, and a note just drawn opens ready to type. Rejected: an always-on textarea with a drag strip, which shrinks the grab area of small notes.
- **F6, bring to front.** A `z` field on each note, next `z` = highest + 1. Rejected: moving the note to the end of the array (React moves its DOM node mid-press, which drops pointer capture and cancels the drag), a separate order list (less explicit) and renumbering on every press (more work, no visible gain).
- **F7, colors.** Five swatches on each note, shown on hover or focus. `NOTE_COLORS` is the one list of color ids and `NoteColor` is derived from it; the hex values live only in `index.css`, read through the note's `data-note-color`. Picking the current color returns the same state, so nothing renders. Rejected: free-form color strings (loses exact typing) and inline hex in components.
- **F8, localStorage.** An async `NotesRepository` (`load` / `save` of the whole board) defined before any second implementation, so the UI never changes when storage does. The repository is passed into `usePersistNotes` by `App`, not imported, so swapping storage is one line. Saved data is `unknown` until a type guard checks it; an invalid note is dropped on its own because losing one note beats losing the board. Nothing is saved before the load ends, so a slow load can never be overwritten by the empty board shown meanwhile. Rejected: one ticket for F8 + F9 (a bigger first PR), and a whole-payload reject for one bad note.
- **F9, mock REST API.** Whole-board `GET` / `PUT /notes`, because F8's contract already saves a board snapshot. Rejected: per-note endpoints, a contract change for no visible gain. The mock answers HTTP-like `{ status, body }` with JSON strings after a 300-900 ms delay; like `fetch`, errors are statuses, not rejections. Its storage, randomness and delay are injected, so it is unit-tested in Node with fake timers. It keeps its data in its own localStorage key, because a server's data outlives the tab and every tab sees it. Rejected: sessionStorage (cleared on tab close) and memory only (lost on reload). It is the default backend, with `VITE_NOTES_BACKEND=local` switching to F8's repository; failures are forced from the browser with `?mockFailRate=0..1`, off by default. Rejected: a failure rate set only in code. Saves go through a pure save queue: one in flight, only the newest waiting, and a ticket counter so only the newest outcome reaches the header status. Rejected: queue logic inside the hook, where ordering could not be unit-tested without React. A failed load offers Retry or Continue without saving (memory only, never saves). Rejected: Retry alone, which would lock the board forever when localStorage is blocked.
- **B1, window blur cancels a drag.** Alt/Cmd-Tab mid-drag gave a mouse no `pointercancel`, so the drag ended as a release (deleting a note held over the trash). `useDragGesture` now adds a window `blur` listener for the life of each press, removed through an `AbortController` on every exit path, and reads the latest `onCancel` through a ref. Rejected: also listening to `visibilitychange` (not needed; `blur` covers it).
- **N5, Esc cancels a drag.** Same pattern as B1: a `keydown` listener on `window` under the same `AbortController`, on `window` because the pressed element usually has no keyboard focus. Esc undoes the whole drag and the press is spent until a fresh press. Rejected: letting the drag resume after Esc while the button is still held.
- **B2, accepted.** Dragging a note that is not on top saves twice (raise on press, move on release). The save queue does not merge them: it only replaces a *waiting* save, and the press save is already in flight at release. Rejected: a gesture-aware save hook, for a harmless extra whole-board write that always lands in order.

## Known bugs

| ID  | Bug                                                                                                                        | Where            | Status                         |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------ |
| B1  | Alt/Cmd-Tab mid-drag ends the gesture with `onEnd` instead of cancelling (no `pointercancel` on window blur for a mouse)   | `useDragGesture` | Fixed (PR #7)                  |
| B2  | Dragging a note that is not on top saves the board twice: once on press (bring to front, F6) and once on release (the move) | `usePersistNotes` | Accepted: measured with the mock API, two ordered `PUT /notes` per such drag, one for the top note |

## Timeline

- 2026-11-27: roadmap written from the brief; F0 environment pushed (`d73cd58`).
- 2026-11-27: F1 create merged (PR #1, `0092ade`). B1 found and deferred.
- 2026-11-27: F2 + F3 move and resize merged as one ticket (PR #2, `1befb78`).
- 2026-11-27: F7 colors merged (PR #3, `815973f`), built in parallel with F4.
- 2026-11-27: F4 trash delete merged (PR #4, `06bd42e`). All four required features in `main`.
- 2026-11-28: F6 bring to front merged (PR #5, `a2ac796`), built in parallel with F5.
- 2026-11-28: F5 edit text merged (PR #6, `98c5d24`).
- 2026-11-28: B1 fixed (PR #7, `2ef941c`), in parallel with F8.
- 2026-11-28: F8 browser QA found B2; accepted as a known issue.
- 2026-11-28: F8 localStorage merged (PR #8, `e923cbf`); N5 Esc-cancel merged (PR #9, `805af63`).
- 2026-11-28: F9 mock REST API merged (PR #10, `331ad64`). B2 measured again and still accepted. All five bonuses in `main`.
- 2026-11-28: F10 README, architecture description and this roadmap published.
