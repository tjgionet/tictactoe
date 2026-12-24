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

test('checkWinner returns null for empty board [PRD-001-C24]', () => {
  const board = Array(9).fill('');
  assert.equal(checkWinner(board), null);
});

test('checkWinner detects top row win for X [PRD-001-C24]', () => {
  const board = ['X','X','X','','','','','',''];
  const result = checkWinner(board);
  assert.ok(result !== null);
  assert.equal(result!.winner, 'X');
  assert.deepEqual(result!.line.sort((a,b)=>a-b), [0,1,2]);
});

test('checkWinner detects middle row win for O [PRD-001-C24]', () => {
  const board = ['','','','O','O','O','','',''];
  const result = checkWinner(board);
  assert.ok(result !== null);
  assert.equal(result!.winner, 'O');
  assert.deepEqual(result!.line.sort((a,b)=>a-b), [3,4,5]);
});

test('checkWinner detects bottom row win for X [PRD-001-C24]', () => {
  const board = ['','','','','','','X','X','X'];
  const result = checkWinner(board);
  assert.ok(result !== null);
  assert.equal(result!.winner, 'X');
  assert.deepEqual(result!.line.sort((a,b)=>a-b), [6,7,8]);
});

test('checkWinner detects left column win for X [PRD-001-C24]', () => {
  const board = ['X','','','X','','','X','',''];
  const result = checkWinner(board);
  assert.ok(result !== null);
  assert.equal(result!.winner, 'X');
  assert.deepEqual(result!.line.sort((a,b)=>a-b), [0,3,6]);
});

test('checkWinner detects middle column win for O [PRD-001-C24]', () => {
  const board = ['','O','','','O','','','O',''];
  const result = checkWinner(board);
  assert.ok(result !== null);
  assert.equal(result!.winner, 'O');
  assert.deepEqual(result!.line.sort((a,b)=>a-b), [1,4,7]);
});

test('checkWinner detects right column win for X [PRD-001-C24]', () => {
  const board = ['','','X','','','X','','','X'];
  const result = checkWinner(board);
  assert.ok(result !== null);
  assert.equal(result!.winner, 'X');
  assert.deepEqual(result!.line.sort((a,b)=>a-b), [2,5,8]);
});

test('checkWinner detects main diagonal win for O [PRD-001-C24]', () => {
  const board = ['O','','','','O','','','','O'];
  const result = checkWinner(board);
  assert.ok(result !== null);
  assert.equal(result!.winner, 'O');
  assert.deepEqual(result!.line.sort((a,b)=>a-b), [0,4,8]);
});

test('checkWinner detects anti-diagonal win for X [PRD-001-C24]', () => {
  const board = ['','','X','','X','','X','',''];
  const result = checkWinner(board);
  assert.ok(result !== null);
  assert.equal(result!.winner, 'X');
  assert.deepEqual(result!.line.sort((a,b)=>a-b), [2,4,6]);
});

test('checkWinner returns null for partial board with no winner [PRD-001-C24]', () => {
  const board = ['X','O','X','X','O','O','O','X','X'];
  // This is a draw board
  assert.equal(checkWinner(board), null);
});

test('checkWinner returns null when only two in a row [PRD-001-C24]', () => {
  const board = ['X','X','','','','','','',''];
  assert.equal(checkWinner(board), null);
});

test('getResultType returns null for empty board [PRD-001-C24]', () => {
  const board = Array(9).fill('');
  assert.equal(getResultType(board), null);
});

test('getResultType returns "win" when X wins [PRD-001-C24]', () => {
  const board = ['X','X','X','O','O','','','',''];
  assert.equal(getResultType(board), 'win');
});

test('getResultType returns "loss" when O wins [PRD-001-C24]', () => {
  const board = ['O','O','O','X','X','','','',''];
  assert.equal(getResultType(board), 'loss');
});

test('getResultType returns "draw" for full board with no winner [PRD-001-C24]', () => {
  // Known draw board: X:4,1,6,5,8  O:0,2,3,7
  const board = ['O','X','O','O','X','X','X','O','X'];
  assert.equal(getResultType(board), 'draw');
});

test('getResultType returns null for incomplete board with no winner [PRD-001-C24]', () => {
  const board = ['X','O','','','','','','',''];
  assert.equal(getResultType(board), null);
});

test('checkWinner returns line with exactly 3 indices [PRD-001-C24]', () => {
  const board = ['X','X','X','','','','','',''];
  const result = checkWinner(board);
  assert.ok(result !== null);
  assert.equal(result!.line.length, 3);
});

test('checkWinner line indices are valid board positions (0-8) [PRD-001-C24]', () => {
  const board = ['','','X','','X','','X','',''];
  const result = checkWinner(board);
  assert.ok(result !== null);
  for (const idx of result!.line) {
    assert.ok(idx >= 0 && idx <= 8, `Index ${idx} out of range`);
  }
});

test('checkWinner winning line cells all contain the same mark [PRD-001-C24]', () => {
  const board = ['O','','','','O','','','','O'];
  const result = checkWinner(board);
  assert.ok(result !== null);
  const { winner, line } = result!;
  for (const idx of line) {
    assert.equal(board[idx], winner);
  }
});
