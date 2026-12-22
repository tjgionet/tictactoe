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
  svg.setAttribute('width', '60');
  svg.setAttribute('height', '60');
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
  svg.setAttribute('width', '60');
  svg.setAttribute('height', '60');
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
function createXSvgSmall(size: number = 36): SVGSVGElement {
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
function createOSvgSmall(size: number = 36): SVGSVGElement {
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

// ── J-9 / J-15: Identity panel — always visible ───────────────────────────
// J-15: This panel must be visible before, during AND after every game.
// J-9:  It was originally hidden after the first move; ADR-0028 reversed that.
const identityPanelEl = document.createElement('div');
identityPanelEl.setAttribute('data-testid', 'identity-panel');
identityPanelEl.className = 'identity-panel';

// Child (X) card
const xCard = document.createElement('div');
xCard.className = 'identity-card';
xCard.setAttribute('data-player-mark', 'X');

const xPicture = document.createElement('span');
xPicture.className = 'identity-picture';
xPicture.textContent = '🧒';
xCard.appendChild(xPicture);

const xSvgEl = createXSvgSmall(36);
xCard.appendChild(xSvgEl);

const xLabel = document.createElement('span');
xLabel.className = 'identity-label';
xLabel.textContent = 'You = X';
xCard.appendChild(xLabel);

identityPanelEl.appendChild(xCard);

// VS divider
const vsDivider = document.createElement('span');
vsDivider.className = 'identity-vs';
vsDivider.textContent = 'vs';
identityPanelEl.appendChild(vsDivider);

// Robot (O) card — use "🤖 Robot" so 'Bot' never appears alone
const oCard = document.createElement('div');
oCard.className = 'identity-card';
oCard.setAttribute('data-bot-mark', 'O');

const oPicture = document.createElement('span');
oPicture.className = 'identity-picture';
oPicture.textContent = '🤖';
oCard.appendChild(oPicture);

const oSvgEl = createOSvgSmall(36);
oCard.appendChild(oSvgEl);

const oLabel = document.createElement('span');
oLabel.className = 'identity-label';
// Use '🤖 Robot' — child-friendly, no bare 'Bot'
oLabel.textContent = '🤖 Robot = O';
oCard.appendChild(oLabel);

identityPanelEl.appendChild(oCard);

app.appendChild(identityPanelEl);

// ── J-7: Tap invitation ───────────────────────────────────────────────────
// Placed AFTER the identity panel so the panel is always above it in the DOM/layout
const tapInvitationEl = document.createElement('div');
tapInvitationEl.setAttribute('data-testid', 'tap-invitation');
tapInvitationEl.className = 'tap-invitation';
tapInvitationEl.textContent = '👆 Tap a square to start!';
app.appendChild(tapInvitationEl);

// Track whether the first move has been made in the current game
let firstMoveMade = false;

function showInvitation() {
  tapInvitationEl.style.display = '';
  // J-15: identity panel is NEVER hidden — do NOT hide it here
  firstMoveMade = false;
}

function hideInvitation() {
  tapInvitationEl.style.display = 'none';
  // J-15: identity panel stays visible — do NOT hide it
  firstMoveMade = true;
}

// ── J-8 / J-14: Turn indicator — player picture paired with mark symbol ──
const turnIndicatorEl = document.createElement('div');
turnIndicatorEl.setAttribute('data-testid', 'turn-indicator');
turnIndicatorEl.className = 'turn-indicator';
app.appendChild(turnIndicatorEl);

// currentTurn: whose turn it currently is ('X' or 'O')
let currentTurn: 'X' | 'O' = 'X';

function updateTurnIndicator() {
  turnIndicatorEl.innerHTML = '';

  if (gameOver) {
    // Hide the turn indicator when game is over
    turnIndicatorEl.style.display = 'none';
    return;
  }

  // Make sure it's visible during active game
  turnIndicatorEl.style.display = '';

  if (currentTurn === 'X') {
    // Child picture — emoji as a visible span
    const pictureSpan = document.createElement('span');
    pictureSpan.className = 'turn-indicator-picture';
    pictureSpan.textContent = '🧒';
    turnIndicatorEl.appendChild(pictureSpan);

    // X mark SVG only — no text letter beside it
    turnIndicatorEl.appendChild(createXSvgSmall(36));
  } else {
    // Robot picture — emoji as a visible span
    const pictureSpan = document.createElement('span');
    pictureSpan.className = 'turn-indicator-picture';
    pictureSpan.textContent = '🤖';
    turnIndicatorEl.appendChild(pictureSpan);

    // O mark SVG only — no text letter beside it
    turnIndicatorEl.appendChild(createOSvgSmall(36));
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

// New game button — always visible
const newGameBtn = document.createElement('button');
newGameBtn.setAttribute('data-testid', 'new-game');
newGameBtn.className = 'new-game-btn';

// SVG refresh/replay icon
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

// J-12: "Play Again" is simpler than "New Game" for a child, with emoji picture
const btnLabel = document.createElement('span');
btnLabel.textContent = '▶ Play Again';
newGameBtn.appendChild(btnLabel);

newGameBtn.addEventListener('click', resetGame);
app.appendChild(newGameBtn);

let gameOver = false;
let boardDisabled = false;

// Initialize turn indicator (X goes first)
updateTurnIndicator();

/**
 * Apply or remove the tappable class from all cells based on current game state.
 */
function updateTappableStyles() {
  for (let i = 0; i < 9; i++) {
    const cell = cells[i];
    if (!gameOver && board[i] === '') {
      cell.classList.add('cell--tappable');
    } else {
      cell.classList.remove('cell--tappable');
    }
  }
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
  if (gameOver) return;
  if (boardDisabled) return;
  if (board[index] !== '') return;

  // Hide invitation on first move (identity panel stays visible per J-15)
  if (!firstMoveMade) {
    hideInvitation();
  }

  // Player places X
  board[index] = 'X';
  currentTurn = 'O';
  updateCell(index);
  updateTurnIndicator();
  updateTappableStyles();

  // Check if player just won or board is full
  const afterPlayerResult = getResultType(board);
  if (afterPlayerResult !== null) {
    gameOver = true;
    updateTurnIndicator();
    updateTappableStyles();
    announceResult(afterPlayerResult);
    return;
  }

  // Disable board while bot is thinking
  boardDisabled = true;

  // Bot places O after a delay (200 ms, within the required 100-500 ms range)
  botTimerId = setTimeout(() => {
    botTimerId = null;
    botMove();
  }, 200);
}

function botMove() {
  // Sample empty cells at the moment of execution
  const empty = board.map((v, i) => v === '' ? i : -1).filter(i => i !== -1);

  if (empty.length === 0) {
    boardDisabled = false;
    return;
  }

  if (gameOver) {
    boardDisabled = false;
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
    currentTurn = 'X'; // doesn't matter, game over
    updateTurnIndicator();
    updateTappableStyles();
    announceResult(afterBotResult);
    return;
  }

  // Switch turn back to X
  currentTurn = 'X';
  updateTurnIndicator();
  updateTappableStyles();

  // Re-enable board for player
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
  if (!gameOver && mark === '') {
    cell.classList.add('cell--tappable');
  } else {
    cell.classList.remove('cell--tappable');
  }
}

function announceResult(result: 'win' | 'loss' | 'draw') {
  // Highlight winning cells if applicable
  const winResult = checkWinner(board);
  if (winResult) {
    for (const idx of winResult.line) {
      cells[idx].setAttribute('data-winning', 'true');
      cells[idx].classList.add('winning-cell');
    }
  }

  // Set the announcement
  resultEl.setAttribute('data-result', result);

  if (result === 'win') {
    // J-12: child-friendly win message with emoji picture
    resultEl.textContent = '🎉 You Win! Great job!';
    resultEl.className = 'result-announcement result-win';
  } else if (result === 'loss') {
    // J-12: child-friendly loss message with emoji picture — no bare 'Bot'
    resultEl.textContent = '😮 Oh no! 🤖 Robot wins! Try again!';
    resultEl.className = 'result-announcement result-loss';
  } else {
    // J-12: child-friendly draw message with emoji picture
    resultEl.textContent = '🤝 It is a Draw! Tie game!';
    resultEl.className = 'result-announcement result-draw';
  }

  resultEl.style.display = 'block';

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
  currentTurn = 'X';

  // Restore tappable styles for all empty cells
  updateTappableStyles();

  // Hide result
  resultEl.style.display = 'none';
  resultEl.setAttribute('data-result', '');
  resultEl.textContent = '';
  resultEl.className = 'result-announcement';

  // J-13: Restore button to normal size
  makeButtonNormal();

  // Show invitation again (identity panel stays visible — J-15)
  showInvitation();

  updateTurnIndicator();
}

// Expose for testing
(window as any).__checkWinner = checkWinner;
(window as any).__getResultType = getResultType;
