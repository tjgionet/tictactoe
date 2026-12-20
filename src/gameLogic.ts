// Game logic for Tic Tac Toe
// Pure functions, no DOM dependencies

export interface WinResult {
  winner: string;
  line: number[];
}

const LINES: number[][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6],             // diagonals
];

export function checkWinner(board: string[]): WinResult | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return null;
}

export function getResultType(board: string[]): 'win' | 'loss' | 'draw' | null {
  const result = checkWinner(board);
  if (result) {
    return result.winner === 'X' ? 'win' : 'loss';
  }
  if (board.every(c => c !== '')) {
    return 'draw';
  }
  return null;
}
