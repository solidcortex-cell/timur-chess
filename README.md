# Great Chess — Timur's Game

A static browser prototype of **Great Chess (Timur's Game)**, built with plain HTML, CSS, and JavaScript. The app presents an 11×11 board, turn-based local play, piece movement hints, move replay, position evaluation, and browser-based customization tools.

## Features

- 11×11 Great Chess board with a classic starting setup
- Local two-player turn-based play
- Move hints and optional friendly-piece capture
- Piece movement descriptions and in-app rulebook
- Campaign log with undo, position replay, and live-position restoration
- Board flipping and a low-depth material/position evaluation
- Custom piece names and house rules stored in the browser
- Uploaded 2D piece designs and three King design presets
- GLB/GLTF model archive using IndexedDB
- Responsive desktop and mobile layout

## Run the project

No package installation or build step is required.

### Open directly

Open `index.html` in a modern browser.

### Run a local server

For a more consistent browser experience, serve the directory:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

You can also use any other static-file server.

## Playing

1. White moves first.
2. Select a piece to display its legal destinations.
3. Select a highlighted square to move.
4. Capture the opposing King to win.

Use the controls in the sidebar and header to:

- Start a new game
- Flip the board
- Undo a move
- Replay previous positions
- Toggle move hints
- Toggle friendly-piece capture
- Show or hide position evaluation
- Open the rulebook
- Customize pieces and saved house rules

## Project structure

- `index.html` — page structure, dialogs, rulebook, and app controls
- `styles.css` — responsive layout, board, panels, dialogs, and visual design
- `app.js` — board setup, movement rules, game state, evaluation, replay, and browser storage

## Browser storage

The app uses browser storage for customization:

- `localStorage` stores custom names, house rules, piece designs, and archive metadata.
- `IndexedDB` stores uploaded GLB/GLTF model files.

Settings are local to the current browser profile. Clearing site data removes them.

## Prototype limitations

- This is a local static prototype; there is no online matchmaking or server-backed rooms.
- The invite button creates a demo room code only.
- Uploaded 3D models are archived and downloadable but are not rendered on the board.
- The app does not implement check/checkmate or the source-note King swap because those rules are not fully defined.
- The Prince is treated as a queen-like piece in this prototype.

## Browser requirements

Use a modern browser with support for:

- HTML dialogs
- `localStorage`
- `IndexedDB`
- Clipboard access for copying room codes

Clipboard access may require a secure context (`localhost` or HTTPS); the app provides a fallback message if copying is unavailable.
