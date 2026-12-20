// Tic Tac Toe entry point
import { checkWinner, getResultType } from './gameLogic.ts';

const app = document.getElementById('app')!;

// Board state: '' | 'X' | 'O'
let board: string[] = Array(9).fill('');

// Track pending bot timer so we can cancel it
let botTimer: ReturnType<typeof setTimeout> | null = null;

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
const svgIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
svgIcon.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
svgIcon.setAttribute('viewBox', '0 0 24 24');
svgIcon.setAttribute('width', '36');
svgIcon.setAttribute('height', '36');
svgIcon.setAttribute('fill', 'currentColor');
svgIcon.setAttribute('aria-hidden', 'true');
svgIcon.classList.add('new-game-icon');
// Draw a simple replay arrow path
const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
path.setAttribute('d', 'M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z');
svgIcon.appendChild(path);

const btnLabel = document.createElement('span');
btnLabel.textContent = 'New Game';

newGameBtn.appendChild(svgIcon);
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

  // Bot places O after a delay (200 ms, within the required 100-500 ms range)
  botTimer = setTimeout(() => {
    botTimer = null;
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
}

function updateCell(index: number) {
  const cell = cells[index];
  cell.setAttribute('data-mark', board[index]);
  cell.textContent = board[index];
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
  if (botTimer !== null) {
    clearTimeout(botTimer);
    botTimer = null;
  }

  // Reset board state
  board = Array(9).fill('');
  for (let i = 0; i < 9; i++) {
    cells[i].setAttribute('data-mark', '');
    cells[i].removeAttribute('data-winning');
    cells[i].classList.remove('winning-cell');
    cells[i].textContent = '';
  }
  gameOver = false;
  boardDisabled = false;

  // Hide result
  resultEl.style.display = 'none';
  resultEl.setAttribute('data-result', '');
  resultEl.textContent = '';
  resultEl.className = 'result-announcement';
}

// Expose for testing
(window as any).__checkWinner = checkWinner;
(window as any).__getResultType = getResultType;
