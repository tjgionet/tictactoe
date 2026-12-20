// Tic Tac Toe entry point
import { checkWinner, getResultType } from './gameLogic.ts';

const app = document.getElementById('app')!;

// Board state: '' | 'X' | 'O'
const board: string[] = Array(9).fill('');

// Track pending bot timer so we can cancel it
let botTimerId: ReturnType<typeof setTimeout> | null = null;

// ── Helper: create SVG mark ──────────────────────────────────────────────────
const svgNS = 'http://www.w3.org/2000/svg';

function createXSvg(size: number = 60): SVGSVGElement {
  const s = document.createElementNS(svgNS, 'svg');
  s.setAttribute('viewBox', '0 0 100 100');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String(size));
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', size <= 36 ? 'mark-svg-small' : 'mark-svg');

  // Two crossing lines forming an X
  const line1 = document.createElementNS(svgNS, 'line');
  line1.setAttribute('x1', '15');
  line1.setAttribute('y1', '15');
  line1.setAttribute('x2', '85');
  line1.setAttribute('y2', '85');
  line1.setAttribute('stroke', '#1a1a1a');
  line1.setAttribute('stroke-width', '16');
  line1.setAttribute('stroke-linecap', 'round');

  const line2 = document.createElementNS(svgNS, 'line');
  line2.setAttribute('x1', '85');
  line2.setAttribute('y1', '15');
  line2.setAttribute('x2', '15');
  line2.setAttribute('y2', '85');
  line2.setAttribute('stroke', '#1a1a1a');
  line2.setAttribute('stroke-width', '16');
  line2.setAttribute('stroke-linecap', 'round');

  s.appendChild(line1);
  s.appendChild(line2);
  return s;
}

function createOSvg(size: number = 60): SVGSVGElement {
  const s = document.createElementNS(svgNS, 'svg');
  s.setAttribute('viewBox', '0 0 100 100');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String(size));
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', size <= 36 ? 'mark-svg-small' : 'mark-svg');

  // A circle forming an O
  const circle = document.createElementNS(svgNS, 'circle');
  circle.setAttribute('cx', '50');
  circle.setAttribute('cy', '50');
  circle.setAttribute('r', '34');
  circle.setAttribute('fill', 'none');
  circle.setAttribute('stroke', '#1a1a1a');
  circle.setAttribute('stroke-width', '16');

  s.appendChild(circle);
  return s;
}

// ── Identity panel ───────────────────────────────────────────────────────────
const identityPanel = document.createElement('div');
identityPanel.setAttribute('data-testid', 'identity-panel');
identityPanel.className = 'identity-panel';
identityPanel.appendChild(document.createTextNode('You are '));
identityPanel.appendChild(createXSvg(28));
const xLabel = document.createElement('span');
xLabel.textContent = 'X';
identityPanel.appendChild(xLabel);
app.appendChild(identityPanel);

// ── Turn indicator ───────────────────────────────────────────────────────────
const turnIndicator = document.createElement('div');
turnIndicator.setAttribute('data-testid', 'turn-indicator');
turnIndicator.className = 'turn-indicator';
app.appendChild(turnIndicator);

function updateTurnIndicator(currentMark: string) {
  turnIndicator.innerHTML = '';
  const label = document.createTextNode(currentMark === 'X' ? 'Your turn (' : 'Bot\'s turn (');
  turnIndicator.appendChild(label);
  if (currentMark === 'X') {
    turnIndicator.appendChild(createXSvg(28));
  } else {
    turnIndicator.appendChild(createOSvg(28));
  }
  const closing = document.createElement('span');
  closing.textContent = currentMark === 'X' ? 'X)' : 'O)';
  turnIndicator.appendChild(closing);
}

updateTurnIndicator('X');

// ── Board ────────────────────────────────────────────────────────────────────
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

// ── Result announcement ───────────────────────────────────────────────────────
const resultEl = document.createElement('div');
resultEl.setAttribute('data-testid', 'result-announcement');
resultEl.className = 'result-announcement';
resultEl.style.display = 'none';
app.appendChild(resultEl);

// ── New game button ───────────────────────────────────────────────────────────
const newGameBtn = document.createElement('button');
newGameBtn.setAttribute('data-testid', 'new-game');
newGameBtn.className = 'new-game-btn';

const refreshSvg = document.createElementNS(svgNS, 'svg');
refreshSvg.setAttribute('width', '32');
refreshSvg.setAttribute('height', '32');
refreshSvg.setAttribute('viewBox', '0 0 24 24');
refreshSvg.setAttribute('fill', 'currentColor');
refreshSvg.setAttribute('aria-hidden', 'true');
refreshSvg.setAttribute('class', 'new-game-icon');

const refreshPath = document.createElementNS(svgNS, 'path');
refreshPath.setAttribute('d', 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z');
refreshSvg.appendChild(refreshPath);
newGameBtn.appendChild(refreshSvg);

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

  // Update turn indicator to bot
  updateTurnIndicator('O');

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
    announceResult(afterBotResult);
    return;
  }

  // Re-enable board for player
  boardDisabled = false;

  // Update turn indicator back to player
  updateTurnIndicator('X');
}

function updateCell(index: number) {
  const cell = cells[index];
  cell.setAttribute('data-mark', board[index]);
  // Clear existing content
  cell.innerHTML = '';
  if (board[index] === 'X') {
    cell.appendChild(createXSvg(60));
  } else if (board[index] === 'O') {
    cell.appendChild(createOSvg(60));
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

  // Update turn indicator to show game over
  turnIndicator.innerHTML = '';
  const doneLabel = document.createElement('span');
  doneLabel.textContent = 'Game Over';
  turnIndicator.appendChild(doneLabel);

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
    cells[i].innerHTML = '';
  }
  gameOver = false;
  boardDisabled = false;

  // Hide result
  resultEl.style.display = 'none';
  resultEl.setAttribute('data-result', '');
  resultEl.textContent = '';
  resultEl.className = 'result-announcement';

  // Reset turn indicator
  updateTurnIndicator('X');
}

// Expose for testing
(window as any).__checkWinner = checkWinner;
(window as any).__getResultType = getResultType;
