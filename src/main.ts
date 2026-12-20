// Tic Tac Toe entry point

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

function checkWinner(b: string[]): string | null {
  const lines = [
    [0,1,2],[3,4,5],[6,7,8], // rows
    [0,3,6],[1,4,7],[2,5,8], // cols
    [0,4,8],[2,4,6]           // diagonals
  ];
  for (const [a, bI, c] of lines) {
    if (b[a] && b[a] === b[bI] && b[a] === b[c]) return b[a];
  }
  return null;
}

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
  if (checkWinner(board) || board.every(c => c !== '')) {
    gameOver = true;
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
    // No empty cells remain — re-enable board (draw already or game over)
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
  if (checkWinner(board) || board.every(c => c !== '')) {
    gameOver = true;
    boardDisabled = false;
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
