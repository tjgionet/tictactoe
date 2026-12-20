// Tic Tac Toe entry point
import { checkWinner, getResultType } from './gameLogic.ts';

const app = document.getElementById('app')!;

// Board state: '' | 'X' | 'O'
const board: string[] = Array(9).fill('');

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

// New game button
const newGameBtn = document.createElement('button');
newGameBtn.setAttribute('data-testid', 'new-game');
newGameBtn.className = 'new-game-btn';
newGameBtn.textContent = 'Play Again!';
newGameBtn.style.display = 'none';
newGameBtn.addEventListener('click', () => resetGame());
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

function announceResult(resultType: 'win' | 'loss' | 'draw') {
  // Highlight winning line if applicable
  const winResult = checkWinner(board);
  if (winResult) {
    for (const idx of winResult.line) {
      cells[idx].setAttribute('data-winning', 'true');
      cells[idx].classList.add('winning-cell');
    }
  }

  // Set message based on result
  let message = '';
  if (resultType === 'win') {
    message = '🎉 You Win! Great job!';
  } else if (resultType === 'loss') {
    message = '😢 You Lose! The bot wins! Try again!';
  } else {
    message = "🤝 It's a Draw! Tie game!";
  }

  resultEl.textContent = message;
  resultEl.setAttribute('data-result', resultType);
  resultEl.style.display = 'flex';

  newGameBtn.style.display = 'inline-block';
}

function resetGame() {
  // Clear board state
  for (let i = 0; i < 9; i++) {
    board[i] = '';
    cells[i].setAttribute('data-mark', '');
    cells[i].setAttribute('data-winning', 'false');
    cells[i].classList.remove('winning-cell');
    cells[i].textContent = '';
  }

  gameOver = false;
  boardDisabled = false;

  resultEl.style.display = 'none';
  resultEl.removeAttribute('data-result');
  resultEl.textContent = '';

  newGameBtn.style.display = 'none';
}

// Expose for testing
(window as any).__checkWinner = checkWinner;
(window as any).__getResultType = getResultType;
