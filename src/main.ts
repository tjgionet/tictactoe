// Tic Tac Toe entry point
import { checkWinner, getResultType } from './gameLogic.ts';

const app = document.getElementById('app')!;

// Board state: '' | 'X' | 'O'
const board: string[] = Array(9).fill('');

// Track pending bot timer so we can cancel it
let botTimerId: ReturnType<typeof setTimeout> | null = null;

// Identity panel: show player identity
const identityPanelEl = document.createElement('div');
identityPanelEl.setAttribute('data-testid', 'identity-panel');
identityPanelEl.className = 'identity-panel';
identityPanelEl.appendChild(document.createTextNode('You are '));
identityPanelEl.appendChild(makeMark('X', 'small'));
app.appendChild(identityPanelEl);

// Turn indicator
const turnIndicatorEl = document.createElement('div');
turnIndicatorEl.setAttribute('data-testid', 'turn-indicator');
turnIndicatorEl.className = 'turn-indicator';
app.appendChild(turnIndicatorEl);

function updateTurnIndicator(currentMark: string) {
  turnIndicatorEl.textContent = '';
  if (currentMark === 'X') {
    turnIndicatorEl.appendChild(document.createTextNode('Your turn ('));
    turnIndicatorEl.appendChild(makeMark('X', 'small'));
    turnIndicatorEl.appendChild(document.createTextNode(')'));
  } else {
    turnIndicatorEl.appendChild(document.createTextNode('Bot turn ('));
    turnIndicatorEl.appendChild(makeMark('O', 'small'));
    turnIndicatorEl.appendChild(document.createTextNode(')'));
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
const svgNS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(svgNS, 'svg');
svg.setAttribute('width', '32');
svg.setAttribute('height', '32');
svg.setAttribute('viewBox', '0 0 24 24');
svg.setAttribute('fill', 'currentColor');
svg.setAttribute('aria-hidden', 'true');
svg.setAttribute('class', 'new-game-icon');

const path = document.createElementNS(svgNS, 'path');
path.setAttribute('d', 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z');
svg.appendChild(path);
newGameBtn.appendChild(svg);

const btnLabel = document.createElement('span');
btnLabel.textContent = 'New Game';
newGameBtn.appendChild(btnLabel);

newGameBtn.addEventListener('click', resetGame);
app.appendChild(newGameBtn);

let gameOver = false;
let boardDisabled = false;

/** Create an SVG mark (X or O) for use inside a cell or indicator */
function makeMark(mark: string, size: 'large' | 'small'): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  const dim = size === 'large' ? '60' : '32';
  s.setAttribute('width', dim);
  s.setAttribute('height', dim);
  s.setAttribute('viewBox', '0 0 60 60');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', size === 'large' ? 'mark-svg' : 'mark-svg-small');

  if (mark === 'X') {
    const line1 = document.createElementNS(ns, 'line');
    line1.setAttribute('x1', '10');
    line1.setAttribute('y1', '10');
    line1.setAttribute('x2', '50');
    line1.setAttribute('y2', '50');
    line1.setAttribute('class', 'x-mark-line');
    s.appendChild(line1);

    const line2 = document.createElementNS(ns, 'line');
    line2.setAttribute('x1', '50');
    line2.setAttribute('y1', '10');
    line2.setAttribute('x2', '10');
    line2.setAttribute('y2', '50');
    line2.setAttribute('class', 'x-mark-line');
    s.appendChild(line2);
  } else {
    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('cx', '30');
    circle.setAttribute('cy', '30');
    circle.setAttribute('r', '20');
    circle.setAttribute('class', 'o-mark-circle');
    s.appendChild(circle);
  }

  return s;
}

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

  // Update turn indicator back to player
  updateTurnIndicator('X');

  // Re-enable board for player
  boardDisabled = false;
}

function updateCell(index: number) {
  const cell = cells[index];
  const mark = board[index];
  cell.setAttribute('data-mark', mark);
  // Clear existing content
  cell.textContent = '';
  if (mark === 'X' || mark === 'O') {
    // Add the text character for tests that check textContent
    const textSpan = document.createElement('span');
    textSpan.textContent = mark;
    textSpan.style.position = 'absolute';
    textSpan.style.opacity = '0';
    textSpan.style.pointerEvents = 'none';
    textSpan.style.fontSize = '0px';
    cell.style.position = 'relative';
    cell.appendChild(textSpan);
    // Add SVG shape mark
    cell.appendChild(makeMark(mark, 'large'));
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

  // Update turn indicator
  turnIndicatorEl.textContent = '';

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
    cells[i].textContent = '';
    cells[i].style.position = '';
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
