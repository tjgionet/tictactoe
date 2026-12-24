// Contract:
// src/main.ts (browser module) exposes game logic including:
//   - checkWinner(board: string[]): { winner: string, line: number[] } | null
//     where board is an array of 9 strings ('', 'X', 'O')
//     returns the winning mark and the indices of the three winning cells,
//     or null if there is no winner.
//   The function is exported as a named export from src/gameLogic.ts
//   OR exposed on the window object as window.__checkWinner for testing.
//
// For unit tests we extract the pure logic.
// The module src/gameLogic.ts must export:
//   checkWinner(board: string[]): { winner: string; line: number[] } | null
//   getResultType(board: string[]): 'win' | 'loss' | 'draw' | null
//     where 'win' = X won, 'loss' = O won, 'draw' = all filled no winner

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkWinner, getResultType } from '../../src/gameLogic.ts';

test('a win is detected on any row, column or diagonal, and only then [PRD-001-C24]', async () => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  const cases: { name: string; run: () => void | Promise<void> }[] = [
    { name: 'checkWinner returns null for empty board', run: async () => {
      const board = Array(9).fill('');
      assert.equal(checkWinner(board), null);
    } },
    { name: 'checkWinner detects top row win for X', run: async () => {
      const board = ['X','X','X','','','','','',''];
      const result = checkWinner(board);
      assert.ok(result !== null);
      assert.equal(result!.winner, 'X');
      assert.deepEqual(result!.line.sort((a,b)=>a-b), [0,1,2]);
    } },
    { name: 'checkWinner detects middle row win for O', run: async () => {
      const board = ['','','','O','O','O','','',''];
      const result = checkWinner(board);
      assert.ok(result !== null);
      assert.equal(result!.winner, 'O');
      assert.deepEqual(result!.line.sort((a,b)=>a-b), [3,4,5]);
    } },
    { name: 'checkWinner detects bottom row win for X', run: async () => {
      const board = ['','','','','','','X','X','X'];
      const result = checkWinner(board);
      assert.ok(result !== null);
      assert.equal(result!.winner, 'X');
      assert.deepEqual(result!.line.sort((a,b)=>a-b), [6,7,8]);
    } },
    { name: 'checkWinner detects left column win for X', run: async () => {
      const board = ['X','','','X','','','X','',''];
      const result = checkWinner(board);
      assert.ok(result !== null);
      assert.equal(result!.winner, 'X');
      assert.deepEqual(result!.line.sort((a,b)=>a-b), [0,3,6]);
    } },
    { name: 'checkWinner detects middle column win for O', run: async () => {
      const board = ['','O','','','O','','','O',''];
      const result = checkWinner(board);
      assert.ok(result !== null);
      assert.equal(result!.winner, 'O');
      assert.deepEqual(result!.line.sort((a,b)=>a-b), [1,4,7]);
    } },
    { name: 'checkWinner detects right column win for X', run: async () => {
      const board = ['','','X','','','X','','','X'];
      const result = checkWinner(board);
      assert.ok(result !== null);
      assert.equal(result!.winner, 'X');
      assert.deepEqual(result!.line.sort((a,b)=>a-b), [2,5,8]);
    } },
    { name: 'checkWinner detects main diagonal win for O', run: async () => {
      const board = ['O','','','','O','','','','O'];
      const result = checkWinner(board);
      assert.ok(result !== null);
      assert.equal(result!.winner, 'O');
      assert.deepEqual(result!.line.sort((a,b)=>a-b), [0,4,8]);
    } },
    { name: 'checkWinner detects anti-diagonal win for X', run: async () => {
      const board = ['','','X','','X','','X','',''];
      const result = checkWinner(board);
      assert.ok(result !== null);
      assert.equal(result!.winner, 'X');
      assert.deepEqual(result!.line.sort((a,b)=>a-b), [2,4,6]);
    } },
    { name: 'checkWinner returns null for partial board with no winner', run: async () => {
      const board = ['X','O','X','X','O','O','O','X','X'];
      // This is a draw board
      assert.equal(checkWinner(board), null);
    } },
    { name: 'checkWinner returns null when only two in a row', run: async () => {
      const board = ['X','X','','','','','','',''];
      assert.equal(checkWinner(board), null);
    } },
    { name: 'getResultType returns null for empty board', run: async () => {
      const board = Array(9).fill('');
      assert.equal(getResultType(board), null);
    } },
    { name: 'getResultType returns "win" when X wins', run: async () => {
      const board = ['X','X','X','O','O','','','',''];
      assert.equal(getResultType(board), 'win');
    } },
    { name: 'getResultType returns "loss" when O wins', run: async () => {
      const board = ['O','O','O','X','X','','','',''];
      assert.equal(getResultType(board), 'loss');
    } },
    { name: 'getResultType returns "draw" for full board with no winner', run: async () => {
      // Known draw board: X:4,1,6,5,8  O:0,2,3,7
      const board = ['O','X','O','O','X','X','X','O','X'];
      assert.equal(getResultType(board), 'draw');
    } },
    { name: 'getResultType returns null for incomplete board with no winner', run: async () => {
      const board = ['X','O','','','','','','',''];
      assert.equal(getResultType(board), null);
    } },
    { name: 'checkWinner returns line with exactly 3 indices', run: async () => {
      const board = ['X','X','X','','','','','',''];
      const result = checkWinner(board);
      assert.ok(result !== null);
      assert.equal(result!.line.length, 3);
    } },
    { name: 'checkWinner line indices are valid board positions (0-8)', run: async () => {
      const board = ['','','X','','X','','X','',''];
      const result = checkWinner(board);
      assert.ok(result !== null);
      for (const idx of result!.line) {
        assert.ok(idx >= 0 && idx <= 8, `Index ${idx} out of range`);
      }
    } },
    { name: 'checkWinner winning line cells all contain the same mark', run: async () => {
      const board = ['O','','','','O','','','','O'];
      const result = checkWinner(board);
      assert.ok(result !== null);
      const { winner, line } = result!;
      for (const idx of line) {
        assert.equal(board[idx], winner);
      }
    } },
  ];
  for (const c of cases) {
    try { await c.run(); } catch (e) { throw new Error(`case "${c.name}" failed: ${(e as Error).message}`, { cause: e }); }
  }
});

