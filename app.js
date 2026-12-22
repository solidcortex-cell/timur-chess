(() => {
  "use strict";

  const FILES = "abcdefghijk";
  const GLYPHS = {
    King: ["♔", "♚"], Prince: ["♕", "♛"], Vizier: ["♖", "♜"], General: ["♗", "♝"],
    Giraffe: ["♘", "♞"], Picket: ["♙", "♟"], Knight: ["♘", "♞"], Rook: ["♖", "♜"],
    Elephant: ["♗", "♝"], Camel: ["♘", "♞"], WarEngine: ["♖", "♜"],
    PawnOfPawns: ["♙", "♟"], PawnOfKing: ["♙", "♟"], PawnOfVizier: ["♙", "♟"],
    PawnOfGeneral: ["♙", "♟"], PawnOfGiraffe: ["♙", "♟"], PawnOfPicket: ["♙", "♟"],
    PawnOfKnight: ["♙", "♟"], PawnOfRook: ["♙", "♟"], PawnOfElephant: ["♙", "♟"],
    PawnOfCamel: ["♙", "♟"], PawnOfWarEngine: ["♙", "♟"]
  };
  const PIECE_NAMES = Object.keys(GLYPHS);
  const PAWNS = new Set(PIECE_NAMES.filter(name => name.startsWith("PawnOf")));
  const MOVEMENT = {
    King: "Moves one square in any direction. The supplied files mention a one-time king swap, but do not define its rules.",
    Prince: "Movement is not defined in the supplied files; this prototype treats the Prince as a queen-like piece.",
    Vizier: "Moves one square horizontally or vertically.",
    General: "Moves one square diagonally.",
    Giraffe: "Steps diagonally, then continues 3–7 squares horizontally or vertically.",
    Picket: "Slides diagonally at least two squares; it cannot stop on the adjacent diagonal square.",
    Knight: "Jumps in an L shape: two squares in one direction and one perpendicular.",
    Rook: "Slides any distance horizontally or vertically.",
    Elephant: "Jumps exactly two squares diagonally.",
    Camel: "Jumps in a 3×1 pattern: one square in one direction and two perpendicular.",
    WarEngine: "Jumps exactly two squares horizontally or vertically."
  };
  const START_BACK = ["Elephant", null, "Camel", null, "WarEngine", null, "WarEngine", null, "Camel", null, "Elephant"];
  const START_MIDDLE = ["Rook", "Knight", "Picket", "Giraffe", "General", "King", "Vizier", "Giraffe", "Picket", "Knight", "Rook"];
  const START_PAWNS = ["PawnOfPawns", "PawnOfWarEngine", "PawnOfCamel", "PawnOfElephant", "PawnOfGeneral", "PawnOfKing", "PawnOfVizier", "PawnOfGiraffe", "PawnOfPicket", "PawnOfKnight", "PawnOfRook"];
  const $ = id => document.getElementById(id);

  let board = [];
  let turn = "white";
  let selected = null;
  let legalMoves = [];
  let history = [];
  let snapshots = [];
  let lastMove = null;
  let flipped = false;
  let viewingPly = null;
  let customNames = {};
  let modelNames = readStorage("timurlenk-models", {});
  let gameFinished = false;
  let winner = null;
  let pieceModels = {};
  pieceModels.Picket = createRequestedModel("Picket");
  pieceModels.WarEngine = createRequestedModel("WarEngine");
  pieceModels.Camel = createRequestedModel("Camel");
  pieceModels.Elephant = createRequestedModel("Elephant");
  saveStorage("timurlenk-piece-models", pieceModels);
  let archiveModels = readStorage("timurlenk-archive-models", [])
    .filter(model => model && model.piece)
    .map(model => ({ ...model, mirrored: true }))
    .filter((model, index, models) => models.findIndex(candidate => candidate.piece === model.piece) === index);
  pieceModels = migratePieceModels(pieceModels);
  archiveModels = migrateArchiveModels(archiveModels);

  function readStorage(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch (error) { console.warn(`Could not read ${key} from local storage.`, error); return fallback; }
  }
  function migratePieceModels(models) {
    const migrated = {};
    for (const [key, design] of Object.entries(models)) {
      const piece = key.includes(":") ? key.split(":")[1] : key;
      if (!migrated[piece]) migrated[piece] = design;
    }
    delete migrated.King;
    saveStorage("timurlenk-piece-models", migrated);
    return migrated;
  }
  function migrateArchiveModels(models) {
    const migrated = models.map(model => ({ ...model, mirrored: true }));
    saveStorage("timurlenk-archive-models", migrated);
    return migrated;
  }
  function saveStorage(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (error) { showToast("Could not save settings in this browser."); console.error(error); }
  }
  function createRequestedModel(kind) {
    const fill = "#f4f0df";
    const outline = "#111714";
    let shape = "";

    if (kind === "Picket") {
      shape = `<circle cx="80" cy="25" r="8" fill="${fill}" stroke="${outline}" stroke-width="5"/><path d="M80 34c-20 15-24 36-11 51 7 8 15 8 22 0 13-15 9-36-11-51z" fill="${fill}" stroke="${outline}" stroke-width="7"/><path d="M80 43c-8 9-8 22 0 32 8-10 8-23 0-32z" fill="${outline}"/><path d="M66 88l-9 27h46l-9-27z" fill="${fill}" stroke="${outline}" stroke-width="7"/><rect x="48" y="114" width="64" height="17" rx="5" fill="${fill}" stroke="${outline}" stroke-width="7"/><rect x="36" y="131" width="88" height="12" rx="4" fill="${outline}"/>`;
    } else if (kind === "WarEngine") {
      shape = `<circle cx="80" cy="78" r="42" fill="${fill}" stroke="${outline}" stroke-width="8"/><circle cx="80" cy="78" r="17" fill="${fill}" stroke="${outline}" stroke-width="8"/><circle cx="80" cy="78" r="6" fill="${outline}"/>`;
      for (let tooth = 0; tooth < 8; tooth++) {
        const angle = tooth * 45;
        shape += `<rect x="74" y="23" width="12" height="24" rx="3" fill="${fill}" stroke="${outline}" stroke-width="5" transform="rotate(${angle} 80 78)"/>`;
      }
      shape += `<rect x="42" y="119" width="76" height="20" rx="5" fill="${fill}" stroke="${outline}" stroke-width="7"/>`;
    } else if (kind === "Camel") {
      shape = `<path d="M38 112c17-21 27-51 42-77 15 26 25 56 42 77z" fill="${fill}" stroke="${outline}" stroke-width="8" stroke-linejoin="round"/><path d="M80 35V18M69 27l11 10 11-10" fill="none" stroke="${outline}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="69" cy="66" r="5" fill="${outline}"/><circle cx="91" cy="66" r="5" fill="${outline}"/><path d="M80 76v36M58 112h44" stroke="${outline}" stroke-width="7" stroke-linecap="round"/><path d="M47 112l-9 24h84l-9-24" fill="${fill}" stroke="${outline}" stroke-width="7" stroke-linejoin="round"/>`;
    } else if (kind === "Elephant") {
      shape = `<path d="M42 118V76c0-29 17-48 38-48s38 19 38 48v42z" fill="${fill}" stroke="${outline}" stroke-width="8"/><path d="M52 64l28-23 28 23M80 41v77" fill="none" stroke="${outline}" stroke-width="7" stroke-linejoin="round"/><circle cx="67" cy="69" r="5" fill="${outline}"/><circle cx="93" cy="69" r="5" fill="${outline}"/><path d="M80 78c0 23 12 32 29 27" fill="none" stroke="${outline}" stroke-width="8" stroke-linecap="round"/><path d="M42 118l-9 22h94l-9-22" fill="${fill}" stroke="${outline}" stroke-width="8" stroke-linejoin="round"/>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">${shape}</svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }
  function createExoticModel(kind) {
    const fill = "#f4f0df";
    const outline = "#111714";
    const base = `<ellipse cx="80" cy="139" rx="48" ry="9" fill="${fill}" stroke="${outline}" stroke-width="6"/><rect x="50" y="119" width="60" height="18" rx="4" fill="${fill}" stroke="${outline}" stroke-width="6"/><path d="M62 119l8-17h20l8 17" fill="${fill}" stroke="${outline}" stroke-width="6"/>`;
    const mark = kind.startsWith("PawnOf")
      ? ({
          PawnOfPawns: "P", PawnOfKing: "K", PawnOfVizier: "V", PawnOfGeneral: "G",
          PawnOfGiraffe: "G", PawnOfPicket: "P", PawnOfKnight: "N", PawnOfRook: "R",
          PawnOfElephant: "E", PawnOfCamel: "C", PawnOfWarEngine: "W"
        }[kind] || "P")
      : ({
          King: "K", Prince: "P", Vizier: "V", General: "G",
          Giraffe: "D", Picket: "B", Knight: "H", Rook: "R",
          Elephant: "L", Camel: "A", WarEngine: "C"
        }[kind] || "");
    const top = {
      King: `<circle cx="80" cy="58" r="24" fill="${fill}" stroke="${outline}" stroke-width="7"/><path d="M80 22v28M66 36h28" stroke="${outline}" stroke-width="8" stroke-linecap="round"/>`,
      Prince: `<circle cx="80" cy="60" r="26" fill="${fill}" stroke="${outline}" stroke-width="7"/><path d="M55 57l25-28 25 28" fill="${fill}" stroke="${outline}" stroke-width="7" stroke-linejoin="round"/>`,
      Vizier: `<circle cx="80" cy="59" r="27" fill="${fill}" stroke="${outline}" stroke-width="7"/><path d="M55 38l25 21 25-21M55 38l8 20M105 38l-8 20" fill="${fill}" stroke="${outline}" stroke-width="7" stroke-linejoin="round"/><circle cx="80" cy="28" r="8" fill="${fill}" stroke="${outline}" stroke-width="6"/>`,
      General: `<path d="M80 18l18 18-18 18-18-18z" fill="${fill}" stroke="${outline}" stroke-width="7"/><path d="M45 66l35-18 35 18-35 18z" fill="${fill}" stroke="${outline}" stroke-width="7" stroke-linejoin="round"/><path d="M80 48v36" stroke="${outline}" stroke-width="7"/>`,
      Giraffe: `<path d="M16 34c28 2 43 12 64 31M144 34c-28 2-43 12-64 31" fill="${fill}" stroke="${outline}" stroke-width="8" stroke-linejoin="round"/><path d="M58 74l22-30 22 30-22 22z" fill="${fill}" stroke="${outline}" stroke-width="7"/><circle cx="80" cy="38" r="11" fill="${fill}" stroke="${outline}" stroke-width="6"/>`,
      Picket: `<circle cx="80" cy="52" r="25" fill="${fill}" stroke="${outline}" stroke-width="7"/><path d="M80 27l12 18-12 18-12-18z" fill="${outline}"/><path d="M80 75v28" stroke="${outline}" stroke-width="7"/>`,
      Knight: `<path d="M42 82l16-36 22-18 20 14-5 20-21 12-8 13z" fill="${fill}" stroke="${outline}" stroke-width="8" stroke-linejoin="round"/><circle cx="87" cy="50" r="4" fill="${outline}"/><path d="M96 62l18 14" stroke="${outline}" stroke-width="7" stroke-linecap="round"/>`,
      Rook: `<path d="M48 34h64v20H48zM48 34l8-14h12v14M80 20v14M92 20v14l12 0 8 14" fill="${fill}" stroke="${outline}" stroke-width="7" stroke-linejoin="round"/>`,
      Elephant: `<circle cx="80" cy="58" r="28" fill="${fill}" stroke="${outline}" stroke-width="8"/><path d="M52 47l28-26 28 26M80 21v74" fill="${fill}" stroke="${outline}" stroke-width="7" stroke-linejoin="round"/><circle cx="68" cy="56" r="5" fill="${outline}"/><circle cx="92" cy="56" r="5" fill="${outline}"/>`,
      Camel: `<path d="M40 82V54l40-30 40 30v28M80 24V48" fill="${fill}" stroke="${outline}" stroke-width="8" stroke-linejoin="round"/><circle cx="80" cy="50" r="7" fill="${outline}"/><path d="M48 82h64" stroke="${outline}" stroke-width="8"/>`,
      WarEngine: `<rect x="42" y="62" width="76" height="36" rx="5" fill="${fill}" stroke="${outline}" stroke-width="8"/><circle cx="58" cy="80" r="8" fill="${fill}" stroke="${outline}" stroke-width="6"/><circle cx="102" cy="80" r="8" fill="${fill}" stroke="${outline}" stroke-width="6"/><path d="M80 62V30M58 42h44" stroke="${outline}" stroke-width="8" stroke-linecap="round"/>`
    }[kind];
    let shape = top || "";
    if (kind.startsWith("PawnOf")) {
      shape = `<circle cx="80" cy="50" r="21" fill="${fill}" stroke="${outline}" stroke-width="7"/><path d="M61 70h38l10 32H51z" fill="${fill}" stroke="${outline}" stroke-width="7" stroke-linejoin="round"/><text x="80" y="59" text-anchor="middle" font-family="Georgia,serif" font-size="24" fill="${outline}" font-weight="700">${mark}</text>`;
    }
    if (mark && !kind.startsWith("PawnOf") && kind !== "Picket" && kind !== "King") {
      shape += `<text x="80" y="112" text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="${outline}" font-weight="700">${mark}</text>`;
    }
    if (!kind.startsWith("PawnOf")) shape = `${base}${shape}`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">${shape}</svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }
  function createInitialBoard() {
    const next = Array.from({ length: 11 }, () => Array(11).fill(null));
    for (let file = 0; file < 11; file++) {
      if (START_BACK[file]) next[0][file] = makePiece(START_BACK[file], "white");
      next[1][file] = makePiece(START_MIDDLE[file], "white");
      next[2][file] = makePiece(START_PAWNS[file], "white");
      next[8][file] = makePiece(START_PAWNS[file], "black");
      next[9][file] = makePiece(START_MIDDLE[file], "black");
      if (START_BACK[file]) next[10][file] = makePiece(START_BACK[file], "black");
    }
    return next;
  }
  function makePiece(kind, color) { return { kind, color }; }
  function cloneBoard(source) { return source.map(row => row.map(piece => piece ? { ...piece } : null)); }
  function inside(file, rank) { return file >= 0 && file < 11 && rank >= 0 && rank < 11; }
  function posKey(file, rank) { return `${file},${rank}`; }
  function nameOf(kind) {
    return customNames[kind] || kind.replace(/^PawnOf/, "Pawn of ");
  }
  function coord(file, rank) { return `${FILES[file]}${rank + 1}`; }

  function init() {
    board = createInitialBoard();
    snapshots = [cloneBoard(board)];
    populateModelDialog();
    updateArchive();
    openPieceModelDb().catch(error => console.warn("3D model storage is unavailable.", error));
    render();
    bindEvents();
    populateAdminPieces();
    $("rules-text").value = readStorage("timurlenk-rules", "");
    updateAdminFields();
  }

  function render() {
    renderBoard();
    renderDetails();
    renderLog();
    renderStatus();
    renderEvaluation();
    $("white-player").classList.toggle("active", turn === "white" && !gameFinished);
    $("black-player").classList.toggle("active", turn === "black" && !gameFinished);
    $("undo-move").disabled = history.length === 0 || viewingPly !== null;
    $("previous-move").disabled = history.length === 0 || (viewingPly !== null ? viewingPly <= 0 : false);
    $("next-move").disabled = history.length === 0 || viewingPly === null || viewingPly >= history.length;
    $("return-live").hidden = viewingPly === null;
  }

  function renderBoard() {
    const boardEl = $("board");
    boardEl.replaceChildren();
    const ranks = Array.from({ length: 11 }, (_, i) => flipped ? i : 10 - i);
    const files = Array.from({ length: 11 }, (_, i) => flipped ? 10 - i : i);
    $("rank-labels").replaceChildren(...ranks.map(rank => {
      const label = document.createElement("span"); label.textContent = rank + 1; return label;
    }));
    const fileLabels = [createBoardGutter(), ...files.map(file => {
      const label = document.createElement("span"); label.textContent = FILES[file]; return label;
    }), createBoardGutter()];
    $("file-labels").replaceChildren(...fileLabels);
    for (const rank of ranks) {
      boardEl.append(rank === 8 ? createCitadelSquare("black") : createBoardGutter());
      for (const file of files) {
        const square = document.createElement("button");
        square.type = "button";
        square.className = `square ${((file + rank) % 2 === 0) ? "light" : "dark"}`;
        square.dataset.file = file;
        square.dataset.rank = rank;
        square.setAttribute("role", "gridcell");
        const piece = board[rank][file];
        square.setAttribute("aria-label", `${coord(file, rank)}${piece ? ` ${piece.color} ${nameOf(piece.kind)}` : " empty"}`);
        if (selected && selected.file === file && selected.rank === rank) square.classList.add("selected");
        if (lastMove && (posKey(file, rank) === lastMove.from || posKey(file, rank) === lastMove.to)) square.classList.add("last-move");
        if ($("toggle-hints").checked && legalMoves.some(move => move.file === file && move.rank === rank)) {
          square.classList.add("hint");
          if (piece) square.classList.add("capture");
        }
        if (piece) {
          const glyph = document.createElement("span");
          glyph.className = `piece ${piece.color}`;
          const design = pieceModels[piece.kind];
          if (design) {
            glyph.className = `piece custom-piece ${piece.color}`;
            const image = document.createElement("img");
            image.src = design;
            image.alt = nameOf(piece.kind);
            glyph.append(image);
          } else {
            glyph.textContent = GLYPHS[piece.kind][piece.color === "white" ? 0 : 1];
          }
          square.append(glyph);
        }
        if (file === 0) {
          const index = document.createElement("span"); index.className = "square-index"; index.textContent = rank + 1; square.append(index);
        }
        square.addEventListener("click", onSquareClick);
        boardEl.append(square);
      }
      boardEl.append(rank === 1 ? createCitadelSquare("white") : createBoardGutter());
    }
  }

  function createBoardGutter() {
    const gutter = document.createElement("span");
    gutter.className = "board-gutter";
    gutter.setAttribute("aria-hidden", "true");
    return gutter;
  }

  function createCitadelSquare(color) {
    const square = document.createElement("span");
    square.className = `square citadel-square ${color}-citadel`;
    square.setAttribute("role", "gridcell");
    square.setAttribute("aria-label", `${color} Citadel`);
    square.title = `${color === "white" ? "White" : "Black"} Citadel`;
    const palace = document.createElement("span");
    palace.className = `citadel-palace ${color}`;
    palace.setAttribute("aria-hidden", "true");
    for (const part of ["minaret minaret-left", "minaret minaret-right", "palace-body", "palace-dome", "palace-arch", "palace-base"]) {
      const piece = document.createElement("span");
      piece.className = part;
      palace.append(piece);
    }
    const label = document.createElement("span");
    label.className = "citadel-label";
    label.textContent = "CITADEL";
    square.append(palace, label);
    return square;
  }

  function movesFrom(file, rank) {
    const piece = board[rank][file];
    if (!piece) return [];
    const result = [];
    const add = (f, r, sliding = false) => {
      if (!inside(f, r)) return false;
      const occupant = board[r][f];
      if (occupant && occupant.color === piece.color && !$("toggle-own-capture").checked) return false;
      result.push({ file: f, rank: r });
      return !occupant && sliding;
    };
    const slide = (directions, min = 1, max = 10) => {
      for (const [df, dr] of directions) {
        for (let step = 1; step <= max; step++) {
          const f = file + df * step, r = rank + dr * step;
          if (!inside(f, r)) break;
          if (step >= min) {
            const occupant = board[r][f];
            if (occupant && occupant.color === piece.color && !$("toggle-own-capture").checked) break;
            result.push({ file: f, rank: r });
            if (occupant) break;
          } else if (board[r][f]) break;
        }
      }
    };
    const leap = offsets => offsets.forEach(([df, dr]) => add(file + df, rank + dr));
    const diagonals = [[1,1],[1,-1],[-1,1],[-1,-1]];
    const orthogonals = [[1,0],[-1,0],[0,1],[0,-1]];
    const knightSteps = [[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]];
    const kind = piece.kind;

    if (PAWNS.has(kind)) {
      const forward = piece.color === "white" ? 1 : -1;
      const f = file, r = rank + forward;
      if (inside(f, r) && !board[r][f]) result.push({ file: f, rank: r });
      for (const df of [-1, 1]) {
        const cf = file + df, cr = rank + forward;
        if (!inside(cf, cr)) continue;
        const occupant = board[cr][cf];
        if (occupant && (occupant.color !== piece.color || $("toggle-own-capture").checked)) result.push({ file: cf, rank: cr });
      }
    } else if (kind === "King" || kind === "Vizier" || kind === "General") {
      const dirs = kind === "King" ? [...orthogonals, ...diagonals] : kind === "Vizier" ? orthogonals : diagonals;
      leap(dirs);
    } else if (kind === "Rook") {
      slide(orthogonals);
    } else if (kind === "Prince") {
      slide([...orthogonals, ...diagonals]);
    } else if (kind === "Knight") {
      leap(knightSteps);
    } else if (kind === "Camel") {
      leap(knightSteps);
    } else if (kind === "Elephant") {
      leap([[2,2],[2,-2],[-2,2],[-2,-2]]);
    } else if (kind === "WarEngine") {
      leap([[2,0],[-2,0],[0,2],[0,-2]]);
    } else if (kind === "Picket") {
      slide(diagonals, 2, 10);
    } else if (kind === "Giraffe") {
      for (const [df, dr] of diagonals) {
        const middleFile = file + df, middleRank = rank + dr;
        if (!inside(middleFile, middleRank) || board[middleRank][middleFile]) continue;
        for (let step = 3; step <= 7; step++) {
          const hf = middleFile + df * step, hr = middleRank;
          if (inside(hf, hr)) add(hf, hr);
          else break;
        }
        for (let step = 3; step <= 7; step++) {
          const vf = middleFile, vr = middleRank + dr * step;
          if (inside(vf, vr)) add(vf, vr);
          else break;
        }
      }
    }
    return result;
  }

  function onSquareClick(event) {
    if (viewingPly !== null || gameFinished) return;
    const file = Number(event.currentTarget.dataset.file);
    const rank = Number(event.currentTarget.dataset.rank);
    const piece = board[rank][file];
    if (selected && legalMoves.some(move => move.file === file && move.rank === rank)) {
      makeMove(selected.file, selected.rank, file, rank);
      return;
    }
    if (piece && piece.color === turn) {
      selected = { file, rank };
      legalMoves = movesFrom(file, rank);
    } else {
      selected = null;
      legalMoves = [];
    }
    render();
  }

  function makeMove(fromFile, fromRank, toFile, toRank) {
    const moving = board[fromRank][fromFile];
    const captured = board[toRank][toFile];
    const notation = `${nameOf(moving.kind)} ${coord(fromFile, fromRank)}${captured ? " × " : " → "}${coord(toFile, toRank)}${captured ? ` (${nameOf(captured.kind)})` : ""}`;
    board[toRank][toFile] = moving;
    board[fromRank][fromFile] = null;
    history.push({ color: turn, notation, from: posKey(fromFile, fromRank), to: posKey(toFile, toRank), captured: Boolean(captured) });
    snapshots.push(cloneBoard(board));
    lastMove = { from: posKey(fromFile, fromRank), to: posKey(toFile, toRank) };
    selected = null;
    legalMoves = [];
    turn = turn === "white" ? "black" : "white";
    const whiteKingPresent = board.some(row => row.some(p => p && p.color === "white" && p.kind === "King"));
    const blackKingPresent = board.some(row => row.some(p => p && p.color === "black" && p.kind === "King"));
    if (!whiteKingPresent || !blackKingPresent) {
      gameFinished = true;
      winner = whiteKingPresent ? "white" : "black";
      showToast(`${winner === "white" ? "White" : "Black"} wins — a King was captured.`);
    }
    render();
  }

  function renderDetails() {
    const piece = selected ? board[selected.rank][selected.file] : null;
    $("piece-name").textContent = piece ? nameOf(piece.kind) : "No piece selected";
    $("piece-color").textContent = piece ? `${piece.color} court · ${piece.kind}` : "Choose a piece on the board";
    $("piece-description").textContent = piece ? (MOVEMENT[piece.kind] || "Moves one square forward; captures diagonally.") : "Piece details and movement notes will appear here.";
    const profile = $("profile-glyph");
    profile.replaceChildren();
    if (piece && pieceModels[piece.kind]) {
      profile.className = "profile-glyph custom-profile";
      const image = document.createElement("img");
      image.src = pieceModels[piece.kind];
      image.alt = nameOf(piece.kind);
      profile.append(image);
    } else {
      profile.className = "profile-glyph";
      profile.textContent = piece ? GLYPHS[piece.kind][piece.color === "white" ? 0 : 1] : "◇";
    }
    $("piece-coordinate").textContent = selected ? coord(selected.file, selected.rank).toUpperCase() : "—";
  }

  function renderLog() {
    const list = $("move-list");
    list.replaceChildren();
    $("move-count").textContent = `${history.length} PLY`;
    if (!history.length) {
      const empty = document.createElement("div"); empty.className = "empty-log"; empty.textContent = "Your moves will be recorded here."; list.append(empty); return;
    }
    for (let i = 0; i < history.length; i += 2) {
      const row = document.createElement("div");
      row.className = "move-entry" + (viewingPly === i + 1 || viewingPly === i + 2 ? " active" : "");
      row.setAttribute("role", "button");
      row.tabIndex = 0;
      const number = document.createElement("span"); number.className = "move-number"; number.textContent = `${Math.floor(i / 2) + 1}.`;
      row.append(number);
      for (let j = i; j < Math.min(i + 2, history.length); j++) {
        const move = document.createElement("span"); move.textContent = history[j].notation;
        row.append(move);
      }
      row.addEventListener("click", () => showPosition(i + (history[i + 1] ? 2 : 1)));
      row.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); row.click(); } });
      list.append(row);
    }
  }

  function showPosition(ply) {
    viewingPly = ply;
    board = cloneBoard(snapshots[ply]);
    const entry = history[ply - 1];
    turn = entry ? (entry.color === "white" ? "black" : "white") : "white";
    lastMove = entry ? { from: entry.from, to: entry.to } : null;
    selected = null; legalMoves = [];
    render();
  }

  function returnLive() {
    viewingPly = null;
    board = cloneBoard(snapshots[snapshots.length - 1]);
    turn = history.length ? (history[history.length - 1].color === "white" ? "black" : "white") : "white";
    lastMove = history.length ? { from: history[history.length - 1].from, to: history[history.length - 1].to } : null;
    selected = null; legalMoves = [];
    render();
  }

  function previousPosition() {
    if (!history.length) return;
    const target = viewingPly === null ? history.length - 1 : Math.max(0, viewingPly - 1);
    showPosition(target);
  }

  function nextPosition() {
    if (viewingPly === null) return;
    if (viewingPly >= history.length) {
      returnLive();
      return;
    }
    showPosition(viewingPly + 1);
  }

  function renderStatus() {
    const label = viewingPly !== null ? "REPLAYING" : gameFinished ? "GAME OVER" : "IN PROGRESS";
    $("status-chip").lastChild.textContent = ` ${label}`;
    $("status-message").textContent = viewingPly !== null ? `Replay · move ${Math.ceil(viewingPly / 2)}` : gameFinished ? `${winner === "white" ? "White" : "Black"} wins` : `${turn === "white" ? "White" : "Black"} to move`;
    $("status-subtitle").textContent = viewingPly !== null ? `Viewing position after ${viewingPly} ${viewingPly === 1 ? "ply" : "plies"}.` : gameFinished ? "Start a new game to play again." : selected ? `${nameOf(board[selected.rank][selected.file].kind)} selected at ${coord(selected.file, selected.rank)}.` : "Choose a piece to begin your campaign.";
    $("turn-name").textContent = turn.toUpperCase();
    $("turn-piece").textContent = turn === "white" ? "♔" : "♚";
  }

  function renderEvaluation() {
    const evaluation = evaluatePosition(2);
    const score = evaluation / 100;
    const percent = 50 + (50 * Math.tanh(score / 8));
    $("eval-white").style.height = `${Math.max(3, Math.min(97, percent))}%`;
    $("eval-label").textContent = `${evaluation > 0 ? "+" : ""}${score.toFixed(1)}`;
    $("eval-track").classList.toggle("hidden", !$("toggle-eval").checked);
    $("eval-track").title = "Low-depth position evaluation";
  }

  function evaluatePosition(depth) {
    const originalBoard = cloneBoard(board);
    const originalTurn = turn;
    const result = searchPosition(depth, turn === "white");
    board = originalBoard;
    turn = originalTurn;
    return Math.round(result);
  }

  function searchPosition(depth, whiteToMove) {
    if (depth === 0) return staticPositionScore();

    let best = whiteToMove ? -Infinity : Infinity;
    let foundMove = false;
    const side = whiteToMove ? "white" : "black";

    for (let rank = 0; rank < 11 && (whiteToMove ? best < 100000 : best > -100000); rank++) {
      for (let file = 0; file < 11; file++) {
        const piece = board[rank][file];
        if (!piece || piece.color !== side) continue;
        for (const move of movesFrom(file, rank)) {
          foundMove = true;
          const moving = board[rank][file];
          const captured = board[move.rank][move.file];
          board[move.rank][move.file] = moving;
          board[rank][file] = null;

          const score = searchPosition(depth - 1, !whiteToMove);

          board[rank][file] = moving;
          board[move.rank][move.file] = captured;

          if (whiteToMove) best = Math.max(best, score);
          else best = Math.min(best, score);
        }
      }
    }
    if (!foundMove) return staticPositionScore();
    return best;
  }

  function staticPositionScore() {
    const values = { King: 20000, Prince: 900, General: 350, Vizier: 350, Rook: 500, Knight: 320, Giraffe: 420, Picket: 400, Camel: 280, Elephant: 260, WarEngine: 300 };
    let white = 0, black = 0;
    for (let rank = 0; rank < 11; rank++) {
      for (let file = 0; file < 11; file++) {
        const piece = board[rank][file];
        if (!piece) continue;
        const centerDistance = Math.abs(file - 5) + Math.abs(rank - 5);
        const centerBonus = Math.max(0, 16 - centerDistance * 2);
        const advancement = piece.color === "white" ? rank : 10 - rank;
        const pawnBonus = PAWNS.has(piece.kind) ? advancement * 3 : 0;
        const value = PAWNS.has(piece.kind) ? 100 : (values[piece.kind] || 100);
        const score = value + centerBonus + pawnBonus;
        if (piece.color === "white") white += score;
        else black += score;
      }
    }
    return white - black;
  }

  function populateAdminPieces() {
    const select = $("admin-piece");
    select.replaceChildren(...PIECE_NAMES.map(kind => {
      const option = document.createElement("option"); option.value = kind; option.textContent = kind; return option;
    }));
    select.addEventListener("change", updateAdminFields);
  }
  function updateAdminFields() {
    const kind = $("admin-piece").value;
    $("custom-name").value = customNames[kind] || "";
    $("model-name").textContent = modelNames[kind] || "No model selected";
    $("model-file").value = "";
  }
  function populateModelDialog() {
    const options = PIECE_NAMES.map(kind => {
      const option = document.createElement("option");
      option.value = kind;
      option.textContent = kind.replace(/^PawnOf/, "Pawn of ");
      return option;
    });
    $("model-piece").replaceChildren(...options.map(option => option.cloneNode(true)));
    $("archive-piece").replaceChildren(...options.map(option => option.cloneNode(true)));
    updateModelPreview();
  }
  function kingPresetSvg(preset) {
    const palettes = {
      mughal: { gold: "#d9b86a", enamel: "#a7a18b", jewel: "#b64a45" },
      sultan: { gold: "#c9a65d", enamel: "#66785e", jewel: "#6b3d91" },
      timurid: { gold: "#dfc27a", enamel: "#8e9e7a", jewel: "#3f7180" }
    };
    const palette = palettes[preset] || palettes.mughal;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <ellipse cx="80" cy="145" rx="48" ry="8" fill="#26372d" opacity=".28"/>
      <rect x="54" y="125" width="52" height="18" rx="3" fill="${palette.enamel}" stroke="${palette.gold}" stroke-width="5"/>
      <rect x="42" y="137" width="76" height="10" rx="4" fill="${palette.gold}"/>
      <path d="M55 58h50l10 67H45z" fill="${palette.enamel}" stroke="${palette.gold}" stroke-width="6"/>
      <path d="M66 58c0-22 28-22 28 0v16H66z" fill="${palette.gold}" stroke="${palette.gold}" stroke-width="3"/>
      <path d="M47 48l12-22 13 15 8-29 8 29 13-15 12 22z" fill="${palette.gold}" stroke="#8d713f" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="80" cy="52" r="7" fill="${palette.jewel}" stroke="#fff1c2" stroke-width="3"/>
      <circle cx="59" cy="47" r="5" fill="${palette.jewel}"/>
      <circle cx="101" cy="47" r="5" fill="${palette.jewel}"/>
      <path d="M61 84h38v34H61z" fill="${palette.gold}" opacity=".22"/>
      <path d="M80 82l8 10-8 10-8-10z" fill="${palette.jewel}" stroke="#fff1c2" stroke-width="2"/>
    </svg>`;
  }
  function updateModelPreview() {
    const pieceSelect = $("model-piece");
    const preview = $("piece-preview");
    if (!pieceSelect || !preview) return;
    const key = pieceSelect.value;
    $("king-presets").hidden = key !== "King";
    preview.replaceChildren();
    preview.className = "piece-preview";
    delete preview.dataset.pending;
    const design = pieceModels[key];
    if (design) {
      preview.classList.add("has-image");
      const image = document.createElement("img");
      image.src = design;
      image.alt = "Uploaded piece design";
      preview.append(image);
    } else {
      preview.textContent = GLYPHS[pieceSelect.value][0];
    }
  }
  function updateArchive() {
    $("archive-count").textContent = `${archiveModels.length} stored ${archiveModels.length === 1 ? "model" : "models"}`;
    const list = $("archive-list");
    list.replaceChildren();
    if (!archiveModels.length) {
      const empty = document.createElement("div");
      empty.className = "empty-log";
      empty.textContent = "No 3D models stored yet.";
      list.append(empty);
      return;
    }
    for (let i = 0; i < archiveModels.length; i++) {
      const model = archiveModels[i];
      const entry = document.createElement("div");
      entry.className = "archive-entry";
      entry.innerHTML = `<span class="archive-entry-icon">3D</span><span><strong></strong><small></small></span><button type="button" data-action="download">Download</button><button type="button" data-action="remove">Remove</button>`;
      entry.querySelector("strong").textContent = model.name;
      entry.querySelector("small").textContent = `${model.piece.replace(/^PawnOf/, "Pawn of ")} · mirrored for both courts · ${model.size}`;
      entry.querySelector('[data-action="download"]').addEventListener("click", () => downloadArchiveModel(model));
      entry.querySelector('[data-action="remove"]').addEventListener("click", () => removeArchiveModel(i));
      list.append(entry);
    }
  }
  let modelDatabase = null;
  async function openPieceModelDb() {
    if (!("indexedDB" in window)) return;
    modelDatabase = await new Promise((resolve, reject) => {
      const request = indexedDB.open("GreatChessModels", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("models")) db.createObjectStore("models", { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  function storeArchiveModel(record, blob) {
    if (!modelDatabase) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const transaction = modelDatabase.transaction("models", "readwrite");
      transaction.objectStore("models").put({ ...record, blob });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }
  async function downloadArchiveModel(record) {
    let blob = null;
    if (modelDatabase) {
      blob = await new Promise(resolve => {
        const request = modelDatabase.transaction("models", "readonly").objectStore("models").get(record.id);
        request.onsuccess = () => resolve(request.result?.blob || null);
        request.onerror = () => resolve(null);
      });
    }
    if (!blob) return showToast("This model is no longer available in browser storage.");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = record.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function removeArchiveModel(index) {
    const model = archiveModels[index];
    if (modelDatabase) {
      const transaction = modelDatabase.transaction("models", "readwrite");
      transaction.objectStore("models").delete(model.id);
    }
    archiveModels.splice(index, 1);
    saveStorage("timurlenk-archive-models", archiveModels);
    updateArchive();
    showToast("3D model removed.");
  }
  function bindEvents() {
    $("new-game").addEventListener("click", () => {
      board = createInitialBoard(); turn = "white"; selected = null; legalMoves = []; history = []; snapshots = [cloneBoard(board)]; lastMove = null; viewingPly = null; gameFinished = false; winner = null; render();
    });
    $("flip-board").addEventListener("click", () => { flipped = !flipped; renderBoard(); });
    $("toggle-hints").addEventListener("change", renderBoard);
    $("toggle-own-capture").addEventListener("change", () => { if (selected) legalMoves = movesFrom(selected.file, selected.rank); render(); });
    $("toggle-eval").addEventListener("change", renderEvaluation);
    $("models-button").addEventListener("click", () => {
      updateModelPreview();
      $("models-dialog").showModal();
    });
    $("model-piece").addEventListener("change", updateModelPreview);
    document.querySelectorAll("[data-preset]").forEach(button => {
      button.addEventListener("click", () => {
        const preset = button.dataset.preset;
        document.querySelectorAll("[data-preset]").forEach(item => item.classList.remove("selected"));
        button.classList.add("selected");
        const svg = kingPresetSvg(preset);
        $("piece-preview").replaceChildren();
        $("piece-preview").className = "piece-preview has-image";
        const image = document.createElement("img");
        image.src = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
        image.alt = `${preset} King model`;
        $("piece-preview").append(image);
        $("piece-preview").dataset.pending = image.src;
        $("piece-design-name").textContent = `${button.textContent.trim()} King model`;
      });
    });
    $("piece-design-file").addEventListener("change", event => {
      const file = event.target.files[0];
      if (!file) return;
      if (!["image/png", "image/jpeg", "image/svg+xml", "image/webp"].includes(file.type)) {
        showToast("Choose a PNG, JPG, SVG or WEBP image.");
        event.target.value = "";
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showToast("Piece designs must be 5 MB or smaller.");
        event.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        $("piece-preview").replaceChildren();
        $("piece-preview").className = "piece-preview has-image";
        const image = document.createElement("img");
        image.src = reader.result;
        image.alt = "Uploaded piece design";
        $("piece-preview").append(image);
        $("piece-preview").dataset.pending = reader.result;
        $("piece-design-name").textContent = file.name;
      };
      reader.readAsDataURL(file);
    });
    $("save-piece-design").addEventListener("click", () => {
      const key = $("model-piece").value;
      const pending = $("piece-preview").dataset.pending;
      if (!pending) return showToast("Choose a piece design first.");
      pieceModels[key] = pending;
      saveStorage("timurlenk-piece-models", pieceModels);
      delete $("piece-preview").dataset.pending;
      $("piece-design-name").textContent = "Design saved";
      render();
      showToast("Piece design saved.");
    });
    $("remove-piece-design").addEventListener("click", () => {
      const key = $("model-piece").value;
      delete pieceModels[key];
      saveStorage("timurlenk-piece-models", pieceModels);
      $("piece-design-name").textContent = "PNG, SVG, JPG or WEBP";
      $("piece-design-file").value = "";
      delete $("piece-preview").dataset.pending;
      updateModelPreview();
      render();
      showToast("Piece design removed.");
    });
    $("archive-button").addEventListener("click", () => {
      updateArchive();
      $("archive-dialog").showModal();
    });
    $("glb-file").addEventListener("change", async event => {
      const file = event.target.files[0];
      if (!file) return;
      const extension = file.name.split(".").pop()?.toLowerCase();
      if (!["glb", "gltf"].includes(extension)) {
        showToast("Choose a .glb or .gltf file.");
        event.target.value = "";
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        showToast("3D models must be 50 MB or smaller.");
        event.target.value = "";
        return;
      }
      await openPieceModelDb();
      const record = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: file.name,
        piece: $("archive-piece").value,
        mirrored: true,
        size: file.size > 1024 * 1024 ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`
      };
      try {
        await storeArchiveModel(record, file);
        archiveModels.push(record);
        saveStorage("timurlenk-archive-models", archiveModels);
        updateArchive();
        event.target.value = "";
        showToast("3D model stored in the archive.");
      } catch (error) {
        console.error("Could not store 3D model.", error);
        showToast("Browser storage could not save the 3D model.");
      }
    });
    $("undo-move").addEventListener("click", () => {
      if (!history.length) return;
      history.pop(); snapshots.pop(); gameFinished = false; winner = null; returnLive();
    });
    $("previous-move").addEventListener("click", previousPosition);
    $("next-move").addEventListener("click", nextPosition);
    $("return-live").addEventListener("click", returnLive);
    $("admin-toggle").addEventListener("click", () => $("admin-dialog").showModal());
    document.querySelectorAll(".close-button").forEach(button => {
      button.addEventListener("click", () => button.closest("dialog").close());
    });
    $("save-piece").addEventListener("click", () => {
      const kind = $("admin-piece").value;
      const name = $("custom-name").value.trim();
      if (name) customNames[kind] = name; else delete customNames[kind];
      const file = $("model-file").files[0];
      if (file) modelNames[kind] = file.name;
      saveStorage("timurlenk-names", customNames); saveStorage("timurlenk-models", modelNames);
      updateAdminFields(); $("admin-dialog").close(); render(); showToast("Piece settings saved.");
    });
    $("save-rules").addEventListener("click", () => {
      saveStorage("timurlenk-rules", $("rules-text").value);
      showToast("House rules saved in this browser.");
    });
    $("invite-button").addEventListener("click", () => {
      $("room-code").textContent = `TIMUR-${Math.floor(1000 + Math.random() * 9000)}`;
      $("invite-dialog").showModal();
    });
    $("copy-code").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText($("room-code").textContent);
        showToast("Room code copied.");
      } catch (error) {
        console.error("Could not copy room code.", error);
        showToast("Copy is unavailable; select the code to copy it.");
      }
    });
    $("rulebook-toggle").addEventListener("click", () => $("rulebook-dialog").showModal());
    $("admin-form").addEventListener("submit", event => event.preventDefault());
    document.querySelectorAll(".modal").forEach(modal => {
      modal.addEventListener("click", event => { if (event.target === modal) modal.close(); });
    });
  }
  let toastTimer;
  function showToast(message) {
    const toast = $("toast"); toast.textContent = message; toast.classList.add("visible");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("visible"), 2500);
  }

  init();
})();
