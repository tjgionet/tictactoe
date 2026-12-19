// Tic Tac Toe – game logic

(function () {
  const app = document.getElementById('app');

  // Board state: null = empty, 'X' = player, 'O' = bot
  let board = Array(9).fill(null);
  let gameOver = false;

  // Create board element
  const boardEl = document.createElement('div');
  boardEl.setAttribute('data-testid', 'board');
  boardEl.className = 'board';

  // Create 9 cells
  const cells = [];
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.setAttribute('data-testid', 'cell');
    cell.setAttribute('data-mark', '');
    cell.className = 'cell';

    const span = document.createElement('span');
    cell.appendChild(span);

    cell.addEventListener('click', () => handleCellClick(i));
    cell.addEventListener('touchend', (e) => {
      e.preventDefault();
      handleCellClick(i);
    }, { passive: false });

    boardEl.appendChild(cell);
    cells.push(cell);
  }

  app.appendChild(boardEl);

  function handleCellClick(index) {
    if (gameOver || board[index] !== null) return;

    // Player places X
    placeMark(index, 'X');

    if (checkWinner(board) || board.every(c => c !== null)) {
      gameOver = true;
      return;
    }

    // Bot places O after a short delay
    setTimeout(() => {
      const empty = board.map((v, i) => v === null ? i : -1).filter(i => i !== -1);
      if (empty.length === 0) return;
      const pick = empty[Math.floor(Math.random() * empty.length)];
      placeMark(pick, 'O');
      if (checkWinner(board) || board.every(c => c !== null)) {
        gameOver = true;
      }
    }, 100);
  }

  function placeMark(index, mark) {
    board[index] = mark;
    const cell = cells[index];
    cell.setAttribute('data-mark', mark);
    cell.className = 'cell cell--' + mark.toLowerCase();
    const span = cell.querySelector('span');
    if (span) span.textContent = mark;
  }

  function checkWinner(b) {
    const lines = [
      [0,1,2],[3,4,5],[6,7,8],
      [0,3,6],[1,4,7],[2,5,8],
      [0,4,8],[2,4,6]
    ];
    return lines.some(([a, b1, c]) => b[a] && b[a] === b[b1] && b[a] === b[c]);
  }
}());
