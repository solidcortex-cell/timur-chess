# Great Chess — Timur's Game: Developer Documentation

This repository contains a dependency-free browser prototype of **Great Chess (Timur's Game)**. It is a static site made from HTML, CSS, and JavaScript. It does not use a framework, package manager, build process, backend, or game server.

The project is intended to demonstrate and explore:

- A local, turn-based 11×11 chess variant
- A prototype movement engine
- Move hints and a campaign log
- Position replay and undo
- A low-depth position evaluator
- Browser-local customization
- 2D piece designs and a local 3D-model archive

This documentation describes the current implementation, including known limitations and implementation caveats that a developer should understand before changing it.

## Table of contents

1. [Project status](#project-status)
2. [Quick start](#quick-start)
3. [Repository layout](#repository-layout)
4. [Runtime architecture](#runtime-architecture)
5. [Application state](#application-state)
6. [Board representation and setup](#board-representation-and-setup)
7. [Movement engine](#movement-engine)
8. [Turn, capture, and game-end behavior](#turn-capture-and-game-end-behavior)
9. [Rendering pipeline](#rendering-pipeline)
10. [Move history and replay](#move-history-and-replay)
11. [Position evaluation](#position-evaluation)
12. [UI and event wiring](#ui-and-event-wiring)
13. [Browser persistence](#browser-persistence)
14. [Styling and responsive behavior](#styling-and-responsive-behavior)
15. [Adding or changing a piece](#adding-or-changing-a-piece)
16. [Known limitations and implementation caveats](#known-limitations-and-implementation-caveats)
17. [Manual verification checklist](#manual-verification-checklist)

## Project status

The app is a **local static prototype**, not a complete implementation of all historical Great Chess rules.

The current browser app provides:

- A complete 11×11 board
- White/black local turns
- Piece selection and legal-move hints
- Captures and King capture win detection
- A move log, undo, and replay
- Board flipping
- Optional friendly-piece capture
- Position evaluation
- An in-app rulebook
- Custom names and house rules
- 2D piece-design uploads
- King design presets
- A local GLB/GLTF archive

It does not provide:

- Network play or matchmaking
- A server-backed room system
- Check or checkmate detection
- The source-note King swap
- A complete historical ruleset
- 3D rendering of archived models
- Automated tests
- A build pipeline

## Quick start

No dependency installation or compilation is required.

### Open the file directly

Open `index.html` in a modern browser.

Some browser APIs behave differently under `file://`, especially clipboard access and potentially storage behavior. A local server is recommended.

### Use a local server

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

Any static-file server can serve the same files. The server only needs to return `index.html`, `styles.css`, and `app.js`.

### Browser requirements

Use a current browser with support for:

- `<dialog>` and `showModal()`
- CSS Grid and custom properties
- `localStorage`
- `IndexedDB`
- `FileReader`
- `Clipboard API` for room-code copying

The Clipboard API generally requires `localhost` or HTTPS. If clipboard access is unavailable, the app shows a fallback toast rather than failing the page.

## Repository layout

```text
timur-chess/
├── index.html          # DOM structure, controls, dialogs, rulebook
├── styles.css          # Visual design and responsive layout
├── app.js              # Game engine, state, rendering, and persistence
├── docs/
│   └── README.md       # This developer documentation
└── README.md           # Short project overview
```

There are no source directories, generated files, package manifests, or test directories in the current repository.

## Runtime architecture

The application is a single IIFE in `app.js`:

```javascript
(() => {
  "use strict";
  // constants, state, functions, initialization
})();
```

The IIFE prevents most symbols from becoming globals. It runs `init()` at the end of the file.

The runtime has three main layers:

1. **State and rules**
   - A board matrix
   - Turn and selection state
   - Move history and snapshots
   - Movement-generation functions
   - Position evaluation

2. **DOM rendering**
   - `render()` coordinates board, details, log, status, and evaluation updates
   - `renderBoard()` creates the 11×11 board and gutter/citadel cells
   - Other render functions update the side-panel state

3. **Event and storage integration**
   - `bindEvents()` attaches UI listeners
   - `localStorage` stores JSON-serializable settings
   - `IndexedDB` stores uploaded model blobs

The app does not maintain a separate model/view framework. State is kept in module-level variables and the DOM is rebuilt or patched from those variables.

## Application state

The primary state variables are declared near the top of `app.js`.

### Board and turn state

| Variable | Purpose |
| --- | --- |
| `board` | 11×11 matrix of piece objects or `null` |
| `turn` | `"white"` or `"black"` |
| `selected` | `{ file, rank }` for the selected board square |
| `legalMoves` | Array of `{ file, rank }` destinations |
| `gameFinished` | Whether a King was captured |
| `winner` | `"white"` or `"black"` after game end |

### History and replay state

| Variable | Purpose |
| --- | --- |
| `history` | Ordered move records |
| `snapshots` | Board snapshots, one initial snapshot plus one per move |
| `lastMove` | `{ from, to }` keys used to highlight the latest move |
| `viewingPly` | `null` for live state, otherwise the replay position |

The history and snapshots are parallel structures:

- `snapshots[0]` is the initial board.
- `snapshots[n]` is the board after `history[n - 1]`.
- `history[n - 1]` describes the move that produced `snapshots[n]`.

### UI state

| Variable | Purpose |
| --- | --- |
| `flipped` | Whether the board orientation is reversed |
| `customNames` | Runtime custom piece-name map |
| `modelNames` | Saved `.glb` model file names from the admin editor |
| `pieceModels` | 2D image/data URL models keyed by piece kind |
| `archiveModels` | Metadata for browser-stored 3D models |

The app also uses DOM checkbox values as runtime settings:

- `toggle-hints`
- `toggle-own-capture`
- `toggle-eval`

## Board representation and setup

### Coordinates

The board is an array of ranks:

```javascript
board[rank][file]
```

- `file` ranges from 0 to 10.
- `rank` ranges from 0 to 10.
- File 0 is `"a"` and file 10 is `"k"`.
- Rank 0 is board rank 1.
- `coord(file, rank)` produces values such as `"a1"` or `"k11"`.

The board is always stored in this canonical orientation. Flipping only changes the order in which DOM rows and columns are rendered.

### Piece objects

Each occupied square contains:

```javascript
{
  kind: "Rook",
  color: "white"
}
```

The kind is one of the names in `GLYPHS`, and color is `"white"` or `"black"`.

### Initial setup

`createInitialBoard()` creates 11 rows and places pieces in the following pattern:

| Rank | White | Black |
| --- | --- | --- |
| 1 | Back rank | — |
| 2 | Middle rank | — |
| 3 | Pawns | — |
| 9 | — | Pawns |
| 10 | — | Middle rank |
| 11 | — | Back rank |

The setup arrays are:

- `START_BACK`
- `START_MIDDLE`
- `START_PAWNS`

The back rank has empty squares at files `b`, `d`, `f`, `h`, and `j`. The middle rank contains the King and the other major pieces.

The current setup is the prototype's interpretation of the classic setup. It is not a general-purpose setup parser.

### Citadels

The board DOM uses the first and last columns as gutters, giving the board a 13-column display grid:

- 1 gutter column
- 11 board columns
- 1 gutter column

The `rank === 8` row is rendered with a Black Citadel in the gutter, and `rank === 1` uses a White Citadel. The citadel is visual markup only; it is not a game-state object and does not change movement.

## Movement engine

The central movement function is `movesFrom(file, rank)`.

It:

1. Reads the piece from `board[rank][file]`.
2. Builds a result array of destination objects.
3. Applies piece-specific movement rules.
4. Uses the `toggle-own-capture` checkbox to decide whether friendly pieces can be destinations.
5. Returns all currently generated destinations.

`movesFrom()` is also used by the position evaluator. It therefore must remain side-effect free with respect to the board, apart from reading the checkbox state.

### Shared helpers

- `inside(file, rank)` checks board bounds.
- `add()` adds a destination and handles an occupied square.
- `slide()` generates sliding moves in directions.
- `leap()` generates fixed offsets.

Sliding moves stop at the first occupied square. A capture is allowed on an enemy piece, and the search stops after that piece.

### Current piece rules

| Piece kind | Current behavior |
| --- | --- |
| Pawn variants | Move one square forward; capture one square forward diagonally |
| King | Move one square in any direction |
| Vizier | Move one square orthogonally |
| General | Move one square diagonally |
| Rook | Slide any distance orthogonally |
| Prince | Slide any distance orthogonally or diagonally |
| Knight | Jump in an L shape |
| Camel | Uses the same 3×1 jump offsets as the Knight |
| Elephant | Jump exactly two squares diagonally |
| War Engine | Jump exactly two squares orthogonally |
| Picket | Slide diagonally at least two squares; cannot stop on an adjacent diagonal |
| Giraffe | Step one square diagonally, then continue 3–7 squares horizontally or vertically from the starting side |

The current prototype uses the same movement for every `PawnOf...` kind. The pawn names identify the piece's origin/role but do not create separate movement rules.

### Pawn behavior

For a pawn:

- White moves toward increasing rank.
- Black moves toward decreasing rank.
- A forward move requires an empty destination.
- A diagonal move is generated only if the destination contains an enemy.
- If "Capture own pieces" is enabled, a friendly diagonal destination is also generated.

Pawns do not have a two-square initial move, promotion, or en passant.

### Picket behavior

The Picket uses `slide(diagonals, 2, 10)`. The `min` argument means:

- The first diagonal square is skipped.
- The Picket can stop at distance 2 or farther.
- It stops when it reaches an occupied square.

### Giraffe behavior

For each diagonal direction, the Giraffe:

1. Checks that the first diagonal square is empty.
2. From that square, generates horizontal destinations at distances 3–7.
3. From that square, generates vertical destinations at distances 3–7.

The generated destination is checked by `add()`, so friendly-piece behavior and occupancy rules are applied.

### Friendly-piece capture setting

The `toggle-own-capture` setting changes movement generation:

- **Off:** Friendly pieces block movement and cannot be selected as destinations.
- **On:** A friendly piece can be a destination. The move engine will replace it during `makeMove()`.

This setting is a prototype/debugging option. It is not a normal chess rule.

## Turn, capture, and game-end behavior

### Selection and move execution

`onSquareClick()` handles board clicks:

1. If replaying or the game is finished, ignore the click.
2. If a selected piece has a legal move to the clicked square, call `makeMove()`.
3. Otherwise, if the clicked square contains a piece of the current turn, select it.
4. Otherwise, clear the selection.

`makeMove()`:

1. Reads the moving and captured pieces.
2. Moves the piece object to the destination.
3. Clears the source.
4. Adds a move record to `history`.
5. Adds a cloned board to `snapshots`.
6. Updates `lastMove`.
7. Clears selection and legal moves.
8. Changes the turn.
9. Checks whether either King is present.
10. Marks the game finished if a King is missing.

The app uses the absence of a King as its win condition. It does not calculate check or checkmate.

### Move notation

The campaign log uses a human-readable string:

```text
Piece a1 → b2
Piece a1 × b2 (Captured piece)
```

The string uses `nameOf(kind)`, so custom names are included when available.

### New game

The New Game button:

- Rebuilds the initial board
- Sets White to move
- Clears selection and legal moves
- Clears history and snapshots
- Clears the replay position
- Clears game-finished state

It does not clear browser customization.

## Rendering pipeline

`render()` is the top-level render coordinator:

```javascript
function render() {
  renderBoard();
  renderDetails();
  renderLog();
  renderStatus();
  renderEvaluation();
  // update active-player and replay controls
}
```

Most state changes call `render()`. Some UI changes only call a narrower renderer:

- Board flip calls `renderBoard()`
- Hint toggle calls `renderBoard()`
- Evaluation toggle calls `renderEvaluation()`
- Piece-model changes call `render()`

### Board rendering

`renderBoard()`:

- Removes and recreates every board DOM element
- Applies the flipped orientation
- Adds rank/file labels
- Adds gutter and citadel elements
- Creates each square button
- Adds selection, last-move, and hint classes
- Adds a piece glyph or custom 2D image
- Adds accessible labels
- Attaches a click listener to each square

The board is fully rebuilt on each render. This is simple and reliable for a prototype but is not optimized for large numbers of updates.

### Piece rendering

For each piece:

- If `pieceModels[piece.kind]` exists, the app creates an `<img>` using that value.
- Otherwise, it uses a Unicode glyph from `GLYPHS`.

The `pieceModels` map is expected to contain data URLs or other browser image URLs.

### Detail rendering

`renderDetails()` updates:

- Selected piece name
- Court and kind
- Movement description
- Coordinate
- Profile glyph/image

If no piece is selected, it shows placeholder text.

### Status rendering

`renderStatus()` distinguishes:

- Live game
- Replay mode
- Finished game

It updates the status chip, message, subtitle, side-to-move name, and turn glyph.

## Move history and replay

### History records

Each move record contains:

```javascript
{
  color: "white",
  notation: "Rook a1 → a2",
  from: "0,0",
  to: "0,1",
  captured: false
}
```

The `from` and `to` values are string keys from `posKey(file, rank)`.

### Undo

The Undo button:

1. Removes the last history record.
2. Removes the final board snapshot.
3. Clears the finished/winner state.
4. Returns to the live position.

Undo does not preserve a redo stack.

### Replay

`showPosition(ply)`:

- Sets `viewingPly`
- Replaces `board` with `snapshots[ply]`
- Derives the turn from the move at `ply - 1`
- Sets `lastMove` from that record
- Clears selection and legal moves
- Calls `render()`

The replay controls are:

- Previous move
- Next move
- Return to live position
- Clicking a move row in the campaign log

While replaying:

- Board clicks are ignored.
- The live board is not modified.
- The status panel says `REPLAYING`.

### Live position restoration

`returnLive()`:

- Sets `viewingPly` to `null`
- Restores the final snapshot
- Derives the current turn from the last history entry
- Restores the last-move highlight
- Clears selection and legal moves

## Position evaluation

`renderEvaluation()` calls `evaluatePosition(2)`.

`evaluatePosition()`:

1. Saves the current board and turn.
2. Calls `searchPosition(depth, whiteToMove)`.
3. Restores the board and turn.
4. Rounds the returned score.

The evaluator uses a depth-2 minimax search:

- White maximizes.
- Black minimizes.
- `movesFrom()` generates candidates.
- A move is temporarily applied to `board`.
- The recursive search runs to the requested depth.
- The temporary move is restored.

The static score is calculated by `staticPositionScore()`:

- Base piece values
- Center bonuses
- Pawn advancement bonuses
- White score minus Black score

The evaluation track displays:

- A signed score in tenths
- A white/black balance bar

The evaluation uses the current board and turn, including the replay board if replaying. The evaluator can therefore be expensive for a 11×11 board, but the current depth is only 2.

## UI and event wiring

`index.html` contains the complete UI structure. `bindEvents()` connects JavaScript to DOM IDs.

### Main controls

| Control ID | Behavior |
| --- | --- |
| `new-game` | Rebuild initial board and clear history |
| `flip-board` | Toggle board orientation |
| `toggle-hints` | Show or hide legal move hints |
| `toggle-own-capture` | Change movement generation |
| `toggle-eval` | Show or hide evaluation track |
| `undo-move` | Remove the last move |
| `previous-move` | Step backward through replay |
| `next-move` | Step forward through replay |
| `return-live` | Restore the current live position |

### Dialog controls

The app uses native `<dialog>` elements:

- `admin-dialog`
- `invite-dialog`
- `rulebook-dialog`
- `models-dialog`
- `archive-dialog`

Close buttons call `dialog.close()`. Clicking the modal backdrop also closes it.

### Admin editor

The admin editor allows:

- Selecting a piece
- Entering a custom piece name
- Entering a `.glb` model file name
- Entering house rules

The selected model file is not loaded or rendered. The admin editor records only its name.

### Piece design editor

The Models dialog supports:

- Selecting a piece
- Uploading PNG, JPG, SVG, or WEBP images up to 5 MB
- Choosing one of three King presets
- Saving or removing a 2D design

The selected design is stored as a data URL in `pieceModels`.

### 3D archive

The 3D Archive dialog supports:

- Uploading `.glb` or `.gltf` files up to 50 MB
- Assigning a model to a piece kind
- Viewing stored archive metadata
- Downloading stored models
- Removing stored models

The archive stores the actual blob in IndexedDB and metadata in `localStorage`. It does not render the model on the board.

### Invite button

The invite button generates a local demo code in the format:

```text
TIMUR-1234
```

The code is not validated or shared through a server.

## Browser persistence

### localStorage keys

The current code uses these keys:

| Key | Value |
| --- | --- |
| `timurlenk-names` | Custom name map |
| `timurlenk-models` | Model file-name map |
| `timurlenk-rules` | House-rules text |
| `timurlenk-piece-models` | 2D piece model/data URL map |
| `timurlenk-archive-models` | 3D archive metadata array |

`readStorage()` parses JSON and falls back to a supplied default. `saveStorage()` writes JSON and reports a toast if storage fails.

### IndexedDB

The database is:

- Name: `GreatChessModels`
- Version: `1`
- Object store: `models`
- Key path: `id`

The object store contains the archive record plus a `blob` property.

`openPieceModelDb()` initializes the database. `storeArchiveModel()` writes a record. `downloadArchiveModel()` reads the blob and creates an object URL for download. `removeArchiveModel()` deletes the IndexedDB record and its metadata.

### Storage failure behavior

Storage failures are not silently ignored:

- `readStorage()` warns and returns the fallback.
- `saveStorage()` shows a toast and logs the error.
- Archive writes show a toast and log the error.
- Missing IndexedDB blobs produce a toast.

## Styling and responsive behavior

`styles.css` defines:

- Theme variables in `:root`
- Dark green/black app colors
- Gold and parchment accents
- Top bar and brand
- Game layout
- Board and square styles
- Piece glyph/image styles
- Side panels
- Dialog and form styles
- Responsive breakpoints

### Layout

The main layout is a two-column grid:

- Play area
- Side panel

At 1300 px and wider, the play area is capped at 760 px and centered.

At 900 px and below:

- The app shell padding is reduced.
- The side panel becomes slightly narrower.

At 700 px and below:

- The layout becomes a vertical flex column.
- The side panel becomes a two-column grid.
- Status and move panels span both columns.

At 430 px and below:

- The side panel becomes a single column.
- Some labels are hidden to save space.
- Board and player-card dimensions are reduced.

### Accessibility

The HTML includes:

- `aria-label` attributes for board and controls
- `role="grid"` and `role="gridcell"`
- Keyboard focusable replay entries
- Native dialog semantics
- Live status regions for toast messages

The board squares are buttons, but the board itself is rebuilt with each render.

## Adding or changing a piece

Adding a new piece requires coordinated changes.

### 1. Add a glyph

Add the kind to `GLYPHS`:

```javascript
const GLYPHS = {
  // ...
  NewPiece: ["♙", "♟"]
};
```

The array is `[white glyph, black glyph]`.

### 2. Add movement behavior

Add a branch to `movesFrom()`:

```javascript
} else if (kind === "NewPiece") {
  // generate moves
}
```

Use `slide()` for sliding movement and `leap()` for fixed jumps.

### 3. Add movement text

Add an entry to `MOVEMENT` for the selected-piece description.

### 4. Add evaluator values

Add the kind to the `values` object in `staticPositionScore()`.

The evaluator also needs a pawn classification if the new piece is a pawn variant. Add it to `PAWNS` by giving it a `PawnOf` prefix or change the `PAWNS` construction.

### 5. Add setup placement

If the piece should appear in the starting position, update:

- `START_BACK`
- `START_MIDDLE`
- `START_PAWNS`

### 6. Add customization support

`PIECE_NAMES` is generated from `GLYPHS`, so the new kind will appear in:

- Admin piece selection
- Model piece selection
- Archive assignment

### 7. Add visual support

If the piece should have a generated 2D model, add a branch to `createExoticModel()` or `createRequestedModel()`.

If it only needs a Unicode glyph, no additional image-generation code is required.

## Known limitations and implementation caveats

### Ruleset completeness

The movement rules are a prototype interpretation. The current code explicitly notes that:

- The Prince is treated as a queen-like piece.
- The one-time King swap is not implemented.
- Check/checkmate are not implemented.

The app ends the game only after a King is absent.

### Current custom-name persistence behavior

The admin editor writes custom names to `timurlenk-names`, but `customNames` is initialized as `{}` and the current startup code does not read that key. As a result, custom names may not be restored after a page reload.

This is an implementation caveat, not a documented feature. A future change should initialize:

```javascript
let customNames = readStorage("timurlenk-names", {});
```

### Current piece-model persistence behavior

At startup, `pieceModels` is initialized as `{}` and then populated with generated models for Picket, War Engine, Camel, and Elephant. It is saved immediately and passed through `migratePieceModels()`.

The current startup path does not load `timurlenk-piece-models` before this initialization. A developer changing persistence should inspect this flow carefully because it affects whether uploaded 2D designs survive reload.

### Model file-name behavior

The admin editor's model file input:

- Stores only `file.name`
- Does not store the file blob
- Does not render the model

The separate 3D Archive is where actual GLB/GLTF blobs are stored.

### Evaluation and replay

The evaluator temporarily mutates `board` during search. It restores the original board and turn afterward.

If `movesFrom()` is changed to mutate state or read additional UI state, the evaluator may behave incorrectly.

### Board rendering

The board is fully rebuilt on every render. The implementation is intentionally simple, but large or frequent updates can be expensive.

### Storage and origin

`localStorage` and `IndexedDB` are origin-specific. A file URL, `localhost`, and deployed HTTPS origin may have separate storage.

Clearing site data removes saved settings and archive metadata. IndexedDB model blobs are removed by clearing site data as well.

### No automated tests

The repository has no test runner or test files. Changes should be manually verified, and a future test harness should isolate movement generation from DOM behavior.

## Manual verification checklist

Use this checklist after changing rules or UI behavior.

### Initial load

- `index.html` loads without console errors.
- The 11×11 board renders.
- White is shown as the side to move.
- The initial pieces appear in the expected ranks.
- The evaluation track renders.

### Movement

- White moves first.
- Selecting a piece shows hints.
- A legal hint moves the selected piece.
- A blocked sliding move stops at the first occupied square.
- A leaping piece can jump over occupied squares.
- Pawns move forward and capture diagonally.
- Friendly-piece capture behaves according to the checkbox.

### Game end

- Capturing a King ends the game.
- The status changes to `GAME OVER`.
- Board clicks are ignored after game end.
- New Game restores the initial board.

### History

- A move appears in the campaign log.
- Undo removes the last move.
- Previous/next controls step through snapshots.
- Return to live restores the final board.
- Replay mode ignores board clicks.

### UI

- Board flip changes orientation without changing state.
- The rulebook opens and closes.
- Dialog backdrop clicks close dialogs.
- Responsive layout works at desktop, tablet, and mobile widths.

### Persistence

- A 2D piece design saves and appears on the board.
- A 3D model uploads, appears in the archive, downloads, and removes.
- A failed or oversized upload produces a visible error toast.
- Storage errors do not crash the page.

### Browser console

Check the browser console for:

- JSON parse errors
- IndexedDB errors
- Clipboard errors
- Missing DOM element errors
- Runtime exceptions
