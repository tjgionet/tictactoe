// Tic Tac Toe entry point
import { checkWinner, getResultType } from './gameLogic.ts';

const app = document.getElementById('app')!;

// Board state: '' | 'X' | 'O'
const board: string[] = Array(9).fill('');

// Track pending bot timer so we can cancel it
let botTimerId: ReturnType<typeof setTimeout> | null = null;

// SVG namespace
const svgNS = 'http://www.w3.org/2000/svg';

/** Create an SVG X mark (two crossing strokes) */
function createXSvg(): SVGSVGElement {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', '54');
  svg.setAttribute('height', '54');
  svg.setAttribute('viewBox', '0 0 60 60');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('cell-mark-svg');

  const line1 = document.createElementNS(svgNS, 'line');
  line1.setAttribute('x1', '8');
  line1.setAttribute('y1', '8');
  line1.setAttribute('x2', '52');
  line1.setAttribute('y2', '52');
  line1.setAttribute('stroke', '#1a1a1a');
  line1.setAttribute('stroke-width', '10');
  line1.setAttribute('stroke-linecap', 'round');

  const line2 = document.createElementNS(svgNS, 'line');
  line2.setAttribute('x1', '52');
  line2.setAttribute('y1', '8');
  line2.setAttribute('x2', '8');
  line2.setAttribute('y2', '52');
  line2.setAttribute('stroke', '#1a1a1a');
  line2.setAttribute('stroke-width', '10');
  line2.setAttribute('stroke-linecap', 'round');

  svg.appendChild(line1);
  svg.appendChild(line2);
  return svg;
}

/** Create an SVG O mark (circle) */
function createOSvg(): SVGSVGElement {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', '54');
  svg.setAttribute('height', '54');
  svg.setAttribute('viewBox', '0 0 60 60');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('cell-mark-svg');

  const circle = document.createElementNS(svgNS, 'circle');
  circle.setAttribute('cx', '30');
  circle.setAttribute('cy', '30');
  circle.setAttribute('r', '22');
  circle.setAttribute('fill', 'none');
  circle.setAttribute('stroke', '#1a1a1a');
  circle.setAttribute('stroke-width', '10');

  svg.appendChild(circle);
  return svg;
}

/** Create a small SVG X mark for use in indicators */
function createXSvgSmall(size: number = 32): SVGSVGElement {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 60 60');
  svg.setAttribute('aria-hidden', 'true');

  const line1 = document.createElementNS(svgNS, 'line');
  line1.setAttribute('x1', '8');
  line1.setAttribute('y1', '8');
  line1.setAttribute('x2', '52');
  line1.setAttribute('y2', '52');
  line1.setAttribute('stroke', '#1a1a1a');
  line1.setAttribute('stroke-width', '10');
  line1.setAttribute('stroke-linecap', 'round');

  const line2 = document.createElementNS(svgNS, 'line');
  line2.setAttribute('x1', '52');
  line2.setAttribute('y1', '8');
  line2.setAttribute('x2', '8');
  line2.setAttribute('y2', '52');
  line2.setAttribute('stroke', '#1a1a1a');
  line2.setAttribute('stroke-width', '10');
  line2.setAttribute('stroke-linecap', 'round');

  svg.appendChild(line1);
  svg.appendChild(line2);
  return svg;
}

/** Create a small SVG O mark for use in indicators */
function createOSvgSmall(size: number = 32): SVGSVGElement {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 60 60');
  svg.setAttribute('aria-hidden', 'true');

  const circle = document.createElementNS(svgNS, 'circle');
  circle.setAttribute('cx', '30');
  circle.setAttribute('cy', '30');
  circle.setAttribute('r', '22');
  circle.setAttribute('fill', 'none');
  circle.setAttribute('stroke', '#1a1a1a');
  circle.setAttribute('stroke-width', '10');

  svg.appendChild(circle);
  return svg;
}

// ── J-7: Game title heading ───────────────────────────────────────────────
const gameTitleEl = document.createElement('h1');
gameTitleEl.setAttribute('data-testid', 'game-title');
gameTitleEl.className = 'game-title';
gameTitleEl.textContent = 'Tic Tac Toe';
app.appendChild(gameTitleEl);

// ── J-9 / J-15 / J-16 / J-24: Identity panel ─────────────────────────────
// Always visible (J-15). Fully pictographic — no text words (J-16).
// J-24: Each player picture is directly beside their own mark.
//       No connector symbol (no SVG icon, no text, no arrow) between pairs.
//       The two pairs are separated by space (gap in flexbox) only.
const identityPanelEl = document.createElement('div');
identityPanelEl.setAttribute('data-testid', 'identity-panel');
identityPanelEl.className = 'identity-panel';

// Child (X) card — emoji picture + SVG X mark, no text
const xCard = document.createElement('div');
xCard.className = 'identity-card';
xCard.setAttribute('data-player-mark', 'X');

const xPicture = document.createElement('span');
xPicture.className = 'identity-picture';
xPicture.textContent = '\u{1F9D2}'; // 🧒
xCard.appendChild(xPicture);

// SVG X mark (two lines) directly beside the emoji — no element between them
const xCardSvg = createXSvgSmall(32);
xCard.appendChild(xCardSvg);

identityPanelEl.appendChild(xCard);

// J-24: NO connector element between the two cards.
// The visual separation is achieved purely via CSS gap/spacing.

// Robot (O) card — emoji picture + SVG O mark, no text
const oCard = document.createElement('div');
oCard.className = 'identity-card';
oCard.setAttribute('data-bot-mark', 'O');

const oPicture = document.createElement('span');
oPicture.className = 'identity-picture';
oPicture.textContent = '\u{1F916}'; // 🤖
oCard.appendChild(oPicture);

// SVG O mark (circle) directly beside the emoji — no element between them
const oCardSvg = createOSvgSmall(32);
oCard.appendChild(oCardSvg);

identityPanelEl.appendChild(oCard);

app.appendChild(identityPanelEl);

// ── J-7 / J-21: Tap invitation — wordless animated graphic ─────────────────
const tapInvitationEl = document.createElement('div');
tapInvitationEl.setAttribute('data-testid', 'tap-invitation');
tapInvitationEl.className = 'tap-invitation';
tapInvitationEl.setAttribute('aria-label', 'Tap a square to start the game');

// Create the animated hand SVG pointing down
const handSvg = document.createElementNS(svgNS, 'svg');
handSvg.setAttribute('width', '48');
handSvg.setAttribute('height', '48');
handSvg.setAttribute('viewBox', '0 0 48 48');
handSvg.setAttribute('aria-hidden', 'true');
handSvg.setAttribute('class', 'tap-invitation-hand');

// Hand emoji rendered as SVG text node (visually it's the emoji character)
const handText = document.createElementNS(svgNS, 'text');
handText.setAttribute('x', '50%');
handText.setAttribute('y', '50%');
handText.setAttribute('dominant-baseline', 'middle');
handText.setAttribute('text-anchor', 'middle');
handText.setAttribute('font-size', '36');
handText.textContent = '\u{1F446}'; // 👆
handSvg.appendChild(handText);

tapInvitationEl.appendChild(handSvg);

app.appendChild(tapInvitationEl);

// Track whether the first move has been made in the current game
let firstMoveMade = false;

function showInvitation() {
  tapInvitationEl.style.display = '';
  firstMoveMade = false;
}

function hideInvitation() {
  tapInvitationEl.style.display = 'none';
  firstMoveMade = true;
}

// ── J-8 / J-14 / J-25: Turn indicator — player picture paired with mark symbol ──
const turnIndicatorEl = document.createElement('div');
turnIndicatorEl.setAttribute('data-testid', 'turn-indicator');
turnIndicatorEl.className = 'turn-indicator';
app.appendChild(turnIndicatorEl);

// currentTurn: whose turn it currently is ('X' or 'O')
let currentTurn: 'X' | 'O' = 'X';

function updateTurnIndicator() {
  turnIndicatorEl.innerHTML = '';

  if (gameOver) {
    // J-25: Hide the turn indicator when game is over — no panel appears active
    // on the result screen. Use display:none so it is truly hidden.
    turnIndicatorEl.style.display = 'none';
    return;
  }

  // J-25: Make sure it's visible during active game (all phases including bot thinking)
  turnIndicatorEl.style.display = '';

  if (currentTurn === 'X') {
    // Child picture — emoji as a visible span
    const pictureSpan = document.createElement('span');
    pictureSpan.className = 'turn-indicator-picture';
    pictureSpan.textContent = '\u{1F9D2}'; // 🧒 child
    turnIndicatorEl.appendChild(pictureSpan);

    // X mark SVG only — no text letter beside it
    turnIndicatorEl.appendChild(createXSvgSmall(32));
  } else {
    // Robot picture — emoji as a visible span
    const pictureSpan = document.createElement('span');
    pictureSpan.className = 'turn-indicator-picture';
    pictureSpan.textContent = '\u{1F916}'; // 🤖 robot
    turnIndicatorEl.appendChild(pictureSpan);

    // O mark SVG only — no text letter beside it
    turnIndicatorEl.appendChild(createOSvgSmall(32));
  }
}

// Create board element
const boardEl = document.createElement('div');
boardEl.setAttribute('data-testid', 'board');
boardEl.className = 'board';

const cells: HTMLElement[] = [];

for (let i = 0; i < 9; i++) {
  const cell = document.createElement('div');
  cell.setAttribute('data-testid', 'cell');
  cell.setAttribute('data-mark', '');
  cell.className = 'cell cell--tappable';

  cell.addEventListener('click', () => handleCellClick(i));

  boardEl.appendChild(cell);
  cells.push(cell);
}

app.appendChild(boardEl);

// Result announcement element
const resultEl = document.createElement('div');
resultEl.setAttribute('data-testid', 'result-announcement');
resultEl.className = 'result-announcement';
resultEl.style.display = 'none';
app.appendChild(resultEl);

// ── J-23: New game button — wordless, only SVG icon, accessible name via aria-label ──
const newGameBtn = document.createElement('button');
newGameBtn.setAttribute('data-testid', 'new-game');
newGameBtn.setAttribute('aria-label', 'Play Again');
newGameBtn.className = 'new-game-btn';

// SVG circular replay/refresh icon — the ONLY visible content
const btnSvg = document.createElementNS(svgNS, 'svg');
btnSvg.setAttribute('width', '32');
btnSvg.setAttribute('height', '32');
btnSvg.setAttribute('viewBox', '0 0 24 24');
btnSvg.setAttribute('fill', 'currentColor');
btnSvg.setAttribute('aria-hidden', 'true');
btnSvg.setAttribute('class', 'new-game-icon');

const btnPath = document.createElementNS(svgNS, 'path');
btnPath.setAttribute('d', 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z');
btnSvg.appendChild(btnPath);
newGameBtn.appendChild(btnSvg);

newGameBtn.addEventListener('click', resetGame);
app.appendChild(newGameBtn);

let gameOver = false;

/**
 * J-29: boardDisabled controls whether cell clicks are accepted.
 * - true when the bot is computing its move (after child taps, before bot places)
 * - true after game over
 * - false otherwise (child's turn, board accepting taps)
 *
 * J-30: botTurnActive tracks whether we are in the bot-delay visual state.
 * When true, empty cells show dimmed/flat appearance (cell--bot-turn class).
 * When false, empty cells show raised/tappable appearance (cell--tappable class).
 */
let boardDisabled = false;
let botTurnActive = false;

// Initialize turn indicator (X goes first)
updateTurnIndicator();

/**
 * J-30: Apply or remove the bot-turn dimming class from all empty cells.
 * During bot's turn: add cell--bot-turn, remove cell--tappable from empty cells.
 * During child's turn: add cell--tappable, remove cell--bot-turn from empty cells.
 * Filled cells always have neither class.
 */
function updateCellBotTurnState() {
  for (let i = 0; i < 9; i++) {
    const cell = cells[i];
    if (board[i] === '' && !gameOver) {
      if (botTurnActive) {
        // J-30: During bot delay — dim empty cells, remove tappable affordance
        cell.classList.remove('cell--tappable');
        cell.classList.add('cell--bot-turn');
      } else {
        // Child's turn or after bot places — restore tappable affordance
        cell.classList.add('cell--tappable');
        cell.classList.remove('cell--bot-turn');
      }
    } else {
      // Filled cells or game over — no tappable, no bot-turn dimming
      cell.classList.remove('cell--tappable');
      cell.classList.remove('cell--bot-turn');
    }
  }
}

/**
 * Apply or remove the tappable class from all cells based on current game state.
 * This handles game-over state (remove all tappable classes).
 */
function updateTappableStyles() {
  updateCellBotTurnState();
}

/**
 * Make the play-again button visually prominent after game over.
 */
function makeButtonProminent() {
  newGameBtn.classList.add('new-game-btn--prominent');
  btnSvg.setAttribute('width', '44');
  btnSvg.setAttribute('height', '44');
}

/**
 * Restore the button to its normal (non-prominent) state.
 */
function makeButtonNormal() {
  newGameBtn.classList.remove('new-game-btn--prominent');
  btnSvg.setAttribute('width', '32');
  btnSvg.setAttribute('height', '32');
}

function handleCellClick(index: number) {
  // J-29: Reject if game over OR board is disabled during bot's delay
  if (gameOver) return;
  if (boardDisabled) return;
  if (board[index] !== '') return;

  // Hide invitation on first move (identity panel stays visible — J-15)
  if (!firstMoveMade) {
    hideInvitation();
  }

  // Player places X
  board[index] = 'X';
  updateCell(index);

  // Check if player just won or board is full
  const afterPlayerResult = getResultType(board);
  if (afterPlayerResult !== null) {
    gameOver = true;
    boardDisabled = false;
    botTurnActive = false;
    currentTurn = 'X';
    // J-25: neutralise indicator when game ends
    updateTurnIndicator();
    updateTappableStyles();
    announceResult(afterPlayerResult);
    return;
  }

  // Switch to bot's turn and update indicator IMMEDIATELY (before delay)
  // J-29: Turn indicator must show robot for the ENTIRE delay period,
  // from the moment the child's mark lands until the bot places its mark.
  currentTurn = 'O';
  updateTurnIndicator();

  // J-29: Disable board while bot is computing — taps during this period are ignored
  boardDisabled = true;

  // J-30: Activate bot-turn visual state — dim empty cells, remove tappable affordance
  botTurnActive = true;
  updateTappableStyles();

  // J-28: Bot places O after a fixed delay of 1000 ms (within the required 0.8–1.2 s range).
  // One fixed value, not drawn at random.
  // Math.random is used ONLY for the bot's cell selection (below), not for timing.
  botTimerId = setTimeout(() => {
    botTimerId = null;
    botMove();
  }, 1000);
}

function botMove() {
  // Sample empty cells at the moment of execution
  const empty = board.map((v, i) => v === '' ? i : -1).filter(i => i !== -1);

  if (empty.length === 0 || gameOver) {
    boardDisabled = false;
    botTurnActive = false;
    updateTappableStyles();
    return;
  }

  const pick = empty[Math.floor(Math.random() * empty.length)];
  board[pick] = 'O';
  updateCell(pick);

  // Check win/draw after bot's move
  const afterBotResult = getResultType(board);
  if (afterBotResult !== null) {
    gameOver = true;
    boardDisabled = false;
    botTurnActive = false;
    currentTurn = 'X'; // doesn't matter, game over
    // J-25: neutralise indicator when game ends
    updateTurnIndicator();
    updateTappableStyles();
    announceResult(afterBotResult);
    return;
  }

  // Switch turn back to X (child)
  currentTurn = 'X';

  // J-30: Deactivate bot-turn visual state — restore tappable affordance IMMEDIATELY
  // This must happen before boardDisabled = false so the visual update is atomic.
  botTurnActive = false;
  updateTappableStyles();

  // J-29: Re-enable board AFTER updating indicator
  // J-25: update indicator when child's turn begins
  updateTurnIndicator();

  // Re-enable board for player
  // J-29: boardDisabled = false AFTER the bot's mark is placed and indicator updated
  boardDisabled = false;
}

function updateCell(index: number) {
  const cell = cells[index];
  const mark = board[index];
  cell.setAttribute('data-mark', mark);

  // Clear existing content
  cell.innerHTML = '';

  if (mark === 'X') {
    // Add SVG shape
    cell.appendChild(createXSvg());
    // Add hidden text for tests/screen readers
    const span = document.createElement('span');
    span.className = 'cell-mark-text';
    span.textContent = 'X';
    cell.appendChild(span);
  } else if (mark === 'O') {
    // Add SVG shape
    cell.appendChild(createOSvg());
    // Add hidden text for tests/screen readers
    const span = document.createElement('span');
    span.className = 'cell-mark-text';
    span.textContent = 'O';
    cell.appendChild(span);
  }

  // Update tappable style for this cell specifically
  // (the full updateTappableStyles will be called after, but let's keep this
  // consistent for the filled cell case)
  if (!gameOver && mark === '') {
    if (botTurnActive) {
      cell.classList.remove('cell--tappable');
      cell.classList.add('cell--bot-turn');
    } else {
      cell.classList.add('cell--tappable');
      cell.classList.remove('cell--bot-turn');
    }
  } else {
    cell.classList.remove('cell--tappable');
    cell.classList.remove('cell--bot-turn');
  }
}

/**
 * J-22: Announce the result with ONLY emoji pictures, no visible words.
 */
function announceResult(result: 'win' | 'loss' | 'draw') {
  // J-26: Highlight winning cells if applicable
  const winResult = checkWinner(board);
  if (winResult) {
    for (const idx of winResult.line) {
      cells[idx].setAttribute('data-winning', 'true');
      cells[idx].classList.add('winning-cell');
    }  
  }

  // Set the data-result attribute for tests
  resultEl.setAttribute('data-result', result);

  // Clear previous content
  resultEl.innerHTML = '';

  // Set accessible label on the element itself (screen readers read this)
  if (result === 'win') {
    resultEl.setAttribute('aria-label', 'You win! Great job!');
    resultEl.className = 'result-announcement result-win';

    const icon = document.createElement('span');
    icon.className = 'result-icon';
    icon.textContent = '\u{1F3C6}'; // 🏆
    icon.setAttribute('aria-hidden', 'true');
    resultEl.appendChild(icon);

    const srText = document.createElement('span');
    srText.className = 'sr-only';
    srText.textContent = 'You win! Great job!';
    resultEl.appendChild(srText);

  } else if (result === 'loss') {
    resultEl.setAttribute('aria-label', 'Oh no! Robot wins! Try again!');
    resultEl.className = 'result-announcement result-loss';

    const icon = document.createElement('span');
    icon.className = 'result-icon';
    icon.textContent = '\u{1F916}'; // 🤖
    icon.setAttribute('aria-hidden', 'true');
    resultEl.appendChild(icon);

    const srText = document.createElement('span');
    srText.className = 'sr-only';
    srText.textContent = 'Oh no! Robot wins! Try again!';
    resultEl.appendChild(srText);

  } else {
    // draw
    resultEl.setAttribute('aria-label', 'It is a draw! Tie game!');
    resultEl.className = 'result-announcement result-draw';

    const icon = document.createElement('span');
    icon.className = 'result-icon';
    icon.textContent = '\u{1F91D}'; // 🤝
    icon.setAttribute('aria-hidden', 'true');
    resultEl.appendChild(icon);

    const srText = document.createElement('span');
    srText.className = 'sr-only';
    srText.textContent = 'It is a draw! Tie game!';
    resultEl.appendChild(srText);
  }

  resultEl.style.display = '';

  // J-13: Make the play-again button the most visually prominent element
  makeButtonProminent();
}

function resetGame() {
  // Cancel any pending bot move
  if (botTimerId !== null) {
    clearTimeout(botTimerId);
    botTimerId = null;
  }

  // Reset board state
  for (let i = 0; i < 9; i++) {
    board[i] = '';
    cells[i].setAttribute('data-mark', '');
    cells[i].setAttribute('data-winning', 'false');
    cells[i].classList.remove('winning-cell');
    cells[i].innerHTML = '';
  }
  gameOver = false;
  boardDisabled = false;
  // J-30: Reset bot-turn visual state — all cells should be tappable after reset
  botTurnActive = false;
  currentTurn = 'X';

  // Restore tappable styles for all empty cells (botTurnActive is false, so all get cell--tappable)
  updateTappableStyles();

  // Hide result
  resultEl.style.display = 'none';
  resultEl.setAttribute('data-result', '');
  resultEl.innerHTML = '';
  resultEl.removeAttribute('aria-label');
  resultEl.className = 'result-announcement';

  // J-13: Restore button to normal size
  makeButtonNormal();

  // Show invitation again (identity panel is always visible — J-15)
  showInvitation();

  updateTurnIndicator();
}

// Expose for testing
(window as any).__checkWinner = checkWinner;
(window as any).__getResultType = getResultType;
