// Tic Tac Toe entry point
import { checkWinner, getResultType } from './gameLogic.ts';

const app = document.getElementById('app')!;

// Board state: '' | 'X' | 'O'
const board: string[] = Array(9).fill('');

// Status container
const statusEl = document.createElement('div');
statusEl.className = 'status-area';

// Result announcement element
const announcement = document.createElement('div');
announcement.setAttribute('data-testid', 'result-announcement');
announcement.className = 'result-announcement';
announcement.style.display = 'none';
statusEl.appendChild(announcement);

// New game button
const newGameBtn = document.createElement('button');
newGameBtn.setAttribute('data-testid', 'new-game');
newGameBtn.className = 'new-game-btn';
newGameBtn.textContent = 'Play Again!';
newGameBtn.style.display = 'none';
newGameBtn.addEventListener('click', resetGame);
statusEl.appendChild(newGameBtn);

app.appendChild(statusEl);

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
    showResult(afterPlayerResult);
    return;
  }

  // Disable board while bot is thinking
  boardDisabled = true;

  // Bot places O after a delay (200 ms, within the required 100-500 ms range)
  setTimeout(() => {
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

  // Don't place if game is already over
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
    showResult(afterBotResult);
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

function showResult(resultType: 'win' | 'loss' | 'draw') {
  // Highlight winning cells if applicable
  const winResult = checkWinner(board);
  if (winResult) {
    for (const idx of winResult.line) {
      cells[idx].setAttribute('data-winning', 'true');
      cells[idx].classList.add('winning-cell');
    }
  }

  // Set announcement content and style
  announcement.setAttribute('data-result', resultType);
  announcement.className = 'result-announcement result-' + resultType;

  if (resultType === 'win') {
    announcement.textContent = '🎉 You win! Great job!';
  } else if (resultType === 'loss') {
    announcement.textContent = '😢 Bot wins! Try again!';
  } else {
    announcement.textContent = '🤝 It is a draw! Tie game!';
  }

  announcement.style.display = 'block';
  newGameBtn.style.display = 'inline-block';
}

function resetGame() {
  // Reset board state
  for (let i = 0; i < 9; i++) {
    board[i] = '';
    cells[i].setAttribute('data-mark', '');
    cells[i].setAttribute('data-winning', 'false');
    cells[i].classList.remove('winning-cell');
    cells[i].textContent = '';
  }

  gameOver = false;
  boardDisabled = false;

  // Hide announcement
  announcement.style.display = 'none';
  announcement.removeAttribute('data-result');
  announcement.textContent = '';
  announcement.className = 'result-announcement';

  newGameBtn.style.display = 'none';
}

// Expose for testing
(window as any).__checkWinner = checkWinner;
(window as any).__getResultType = getResultType;
