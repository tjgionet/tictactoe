// Tic Tac Toe entry point
import { checkWinner, getResultType } from './gameLogic.ts';

const app = document.getElementById('app')!;

// Board state: '' | 'X' | 'O'
const board: string[] = Array(9).fill('');

// Track pending bot timer so we can cancel it
let botTimerId: ReturnType<typeof setTimeout> | null = null;

// SVG namespace
const svgNS = 'http://www.w3.org/2000/svg';

/** Create an SVG X mark (two crossing lines) */
function createXMark(): SVGSVGElement {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', '64');
  svg.setAttribute('height', '64');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'mark-svg mark-svg-x');

  const line1 = document.createElementNS(svgNS, 'line');
  line1.setAttribute('x1', '10');
  line1.setAttribute('y1', '10');
  line1.setAttribute('x2', '54');
  line1.setAttribute('y2', '54');
  line1.setAttribute('stroke', '#1a1a1a');
  line1.setAttribute('stroke-width', '10');
  line1.setAttribute('stroke-linecap', 'round');

  const line2 = document.createElementNS(svgNS, 'line');
  line2.setAttribute('x1', '54');
  line2.setAttribute('y1', '10');
  line2.setAttribute('x2', '10');
  line2.setAttribute('y2', '54');
  line2.setAttribute('stroke', '#1a1a1a');
  line2.setAttribute('stroke-width', '10');
  line2.setAttribute('stroke-linecap', 'round');

  svg.appendChild(line1);
  svg.appendChild(line2);
  return svg;
}

/** Create an SVG O mark (circle) */
function createOMark(): SVGSVGElement {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', '64');
  svg.setAttribute('height', '64');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'mark-svg mark-svg-o');

  const circle = document.createElementNS(svgNS, 'circle');
  circle.setAttribute('cx', '32');
  circle.setAttribute('cy', '32');
  circle.setAttribute('r', '22');
  circle.setAttribute('stroke', '#1a1a1a');
  circle.setAttribute('stroke-width', '10');
  circle.setAttribute('fill', 'none');

  svg.appendChild(circle);
  return svg;
}

/** Create a small inline SVG X (for turn indicator / identity panel) */
function createXMarkSmall(size: number = 32): SVGSVGElement {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');

  const line1 = document.createElementNS(svgNS, 'line');
  line1.setAttribute('x1', '10');
  line1.setAttribute('y1', '10');
  line1.setAttribute('x2', '54');
  line1.setAttribute('y2', '54');
  line1.setAttribute('stroke', '#1a1a1a');
  line1.setAttribute('stroke-width', '10');
  line1.setAttribute('stroke-linecap', 'round');

  const line2 = document.createElementNS(svgNS, 'line');
  line2.setAttribute('x1', '54');
  line2.setAttribute('y1', '10');
  line2.setAttribute('x2', '10');
  line2.setAttribute('y2', '54');
  line2.setAttribute('stroke', '#1a1a1a');
  line2.setAttribute('stroke-width', '10');
  line2.setAttribute('stroke-linecap', 'round');

  svg.appendChild(line1);
  svg.appendChild(line2);
  return svg;
}

/** Create a small inline SVG O (for turn indicator / identity panel) */
function createOMarkSmall(size: number = 32): SVGSVGElement {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');

  const circle = document.createElementNS(svgNS, 'circle');
  circle.setAttribute('cx', '32');
  circle.setAttribute('cy', '32');
  circle.setAttribute('r', '22');
  circle.setAttribute('stroke', '#1a1a1a');
  circle.setAttribute('stroke-width', '10');
  circle.setAttribute('fill', 'none');

  svg.appendChild(circle);
  return svg;
}

// ── Identity panel: shows the player's symbol ──────────────────────────────
const identityPanelEl = document.createElement('div');
identityPanelEl.setAttribute('data-testid', 'identity-panel');
identityPanelEl.className = 'identity-panel';
identityPanelEl.appendChild(document.createTextNode('You are: X '));
identityPanelEl.appendChild(createXMarkSmall(28));
app.appendChild(identityPanelEl);

// ── Turn indicator ─────────────────────────────────────────────────────────
const turnIndicatorEl = document.createElement('div');
turnIndicatorEl.setAttribute('data-testid', 'turn-indicator');
turnIndicatorEl.className = 'turn-indicator';
app.appendChild(turnIndicatorEl);

function updateTurnIndicator(currentPlayer: 'X' | 'O') {
  // Clear
  while (turnIndicatorEl.firstChild) turnIndicatorEl.removeChild(turnIndicatorEl.firstChild);
  if (currentPlayer === 'X') {
    turnIndicatorEl.appendChild(document.createTextNode('Your turn: X '));
    turnIndicatorEl.appendChild(createXMarkSmall(28));
  } else {
    turnIndicatorEl.appendChild(document.createTextNode('Bot turn: O '));
    turnIndicatorEl.appendChild(createOMarkSmall(28));
  }
}

updateTurnIndicator('X');

// Create board element
const boardEl = document.createElement('div');
boardEl.setAttribute('data-testid', 'board');
boardEl.className = 'board';

const cells: HTMLElement[] = [];

for (let i = 0; i < 9; i++) {
  const cell = document.createElement('div');
  cell.setAttribute('data-testid', 'cell');
  cell.setAttribute('data-mark', '');
  cell.className = 'cell';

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

const btnLabel = document.createElement('span');
btnLabel.textContent = 'New Game';
newGameBtn.appendChild(btnLabel);

newGameBtn.addEventListener('click', resetGame);
app.appendChild(newGameBtn);

let gameOver = false;
let boardDisabled = false;

function handleCellClick(index: number) {
  if (gameOver) return;
  if (boardDisabled) return;
  if (board[index] !== '') return;

  // Player places X
  board[index] = 'X';
  updateCell(index);

  // Check if player just won or board is full
  const afterPlayerResult = getResultType(board);
  if (afterPlayerResult !== null) {
    gameOver = true;
    announceResult(afterPlayerResult);
    return;
  }

  // Disable board while bot is thinking
  boardDisabled = true;
  updateTurnIndicator('O');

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
    announceResult(afterBotResult);
    return;
  }

  // Re-enable board for player
  boardDisabled = false;
  updateTurnIndicator('X');
}

function updateCell(index: number) {
  const cell = cells[index];
  const mark = board[index];
  cell.setAttribute('data-mark', mark);

  // Clear existing content
  while (cell.firstChild) cell.removeChild(cell.firstChild);

  if (mark === 'X') {
    // Keep text content for tests that check textContent === 'X'
    // We add the letter as a visually hidden span and an SVG for the shape
    const textSpan = document.createElement('span');
    textSpan.textContent = 'X';
    textSpan.style.position = 'absolute';
    textSpan.style.opacity = '0';
    textSpan.style.pointerEvents = 'none';
    textSpan.style.width = '1px';
    textSpan.style.height = '1px';
    textSpan.style.overflow = 'hidden';
    textSpan.setAttribute('aria-hidden', 'true');
    cell.style.position = 'relative';
    cell.appendChild(textSpan);
    cell.appendChild(createXMark());
  } else if (mark === 'O') {
    const textSpan = document.createElement('span');
    textSpan.textContent = 'O';
    textSpan.style.position = 'absolute';
    textSpan.style.opacity = '0';
    textSpan.style.pointerEvents = 'none';
    textSpan.style.width = '1px';
    textSpan.style.height = '1px';
    textSpan.style.overflow = 'hidden';
    textSpan.setAttribute('aria-hidden', 'true');
    cell.style.position = 'relative';
    cell.appendChild(textSpan);
    cell.appendChild(createOMark());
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

  // Update turn indicator to reflect game over
  while (turnIndicatorEl.firstChild) turnIndicatorEl.removeChild(turnIndicatorEl.firstChild);
  turnIndicatorEl.appendChild(document.createTextNode('Game over!'));

  // Set the announcement
  resultEl.setAttribute('data-result', result);

  if (result === 'win') {
    resultEl.textContent = 'You Win! Great job!';
    resultEl.className = 'result-announcement result-win';
  } else if (result === 'loss') {
    resultEl.textContent = 'Oh no! Bot wins! Try again!';
    resultEl.className = 'result-announcement result-loss';
  } else {
    resultEl.textContent = 'It is a Draw! Tie game!';
    resultEl.className = 'result-announcement result-draw';
  }

  resultEl.style.display = 'block';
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
    cells[i].style.position = '';
    // Clear cell content
    while (cells[i].firstChild) cells[i].removeChild(cells[i].firstChild);
  }
  gameOver = false;
  boardDisabled = false;

  // Reset turn indicator
  updateTurnIndicator('X');

  // Hide result
  resultEl.style.display = 'none';
  resultEl.setAttribute('data-result', '');
  resultEl.textContent = '';
  resultEl.className = 'result-announcement';
}

// Expose for testing
(window as any).__checkWinner = checkWinner;
(window as any).__getResultType = getResultType;
