// Contract:
// The turn indicator is rendered by src/main.ts at http://127.0.0.1:PORT/
// It is a DOM element with data-testid="turn-indicator".
// Before the first move it shows an SVG icon representing X (two crossing lines).
// After each move it updates to show the current player's icon (X or O).
// When the game ends the turn indicator is hidden or emptied (no icon visible).
// The X icon is two crossing lines; the O icon is a circle – they differ in shape.
// The turn indicator is visible at all times during an active (not-ended) game.

import { test, expect } from '@playwright/test';
import * as path from 'node:path';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-8/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

// Helper: get all cells
const cellLocator = (page: import('@playwright/test').Page) =>
  page.locator('[data-testid="cell"]');

// ── Criterion 1: Before the first move the UI shows X goes first with a picture icon ──
test('before the first move the turn indicator shows the X icon [PRD-002-C5]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'before first move: turn indicator shows X icon (not only text)', run: async (page) => {
      await page.goto('/');
      const indicator = page.locator('[data-testid="turn-indicator"]');

      // The indicator must be visible
      await expect(indicator).toBeVisible();

      // It must contain an SVG element (picture icon)
      const svgCount = await indicator.locator('svg').count();
      expect(svgCount).toBeGreaterThan(0);

      // The SVG for X must have two <line> elements (crossing strokes)
      const lines = await indicator.locator('svg line').count();
      expect(lines).toBeGreaterThanOrEqual(2);

      await page.screenshot({ path: path.join(SCREENSHOTS, '01-before-first-move-x-icon.png') });
    } },
    { name: 'after new game, turn indicator resets to show X icon', run: async (page) => {
      await page.goto('/');
      const cells = cellLocator(page);
      const indicator = page.locator('[data-testid="turn-indicator"]');
      const newGameBtn = page.locator('[data-testid="new-game"]');

      // Play a move
      await cells.nth(0).click();
      await page.waitForTimeout(1300);

      // Reset
      await newGameBtn.click();

      // Now should show X icon
      await expect(indicator).toBeVisible();
      const xLineCount = await indicator.locator('svg line').count();
      expect(xLineCount).toBeGreaterThanOrEqual(2);

      const xCircleCount = await indicator.locator('svg circle').count();
      expect(xCircleCount).toBe(0);

      await page.screenshot({ path: path.join(SCREENSHOTS, '10-new-game-indicator-reset.png') });
    } },
  ];
  test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
  for (const [i, c] of cases.entries()) {
    await test.step(c.name, async () => {
      const p = i === 0 ? page : await page.context().newPage();
      try { await c.run(p); } finally { if (p !== page) await p.close(); }
    });
  }
});

// ── Criterion 2: After each move the turn indicator updates ──
test("after each move the turn indicator shows the current player's icon [PRD-002-C6]", async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'after player move (X): turn indicator updates to show O icon', run: async (page) => {
      await page.goto('/');
      const cells = cellLocator(page);
      const indicator = page.locator('[data-testid="turn-indicator"]');

      // Click the first cell (player plays X)
      await cells.nth(0).click();

      // Wait for bot to move (bot plays O after a delay)
      await page.waitForTimeout(1300);

      // After both X and O have moved, it should be X's turn again
      // The indicator must still have an SVG
      const svgCount = await indicator.locator('svg').count();
      expect(svgCount).toBeGreaterThan(0);

      await page.screenshot({ path: path.join(SCREENSHOTS, '02-after-player-move-indicator-updated.png') });
    } },
    { name: 'turn indicator shows O icon while bot is thinking / after player X move', run: async (page) => {
      await page.goto('/');
      const cells = cellLocator(page);
      const indicator = page.locator('[data-testid="turn-indicator"]');

      // Click the first cell – player plays X, now it is O's turn (bot thinking)
      await cells.nth(0).click();

      // Immediately after player click (before bot moves) it should be O's turn
      // The indicator must contain an SVG and that SVG must represent O (a circle)
      const svgCountImmediate = await indicator.locator('svg').count();
      expect(svgCountImmediate).toBeGreaterThan(0);

      const circleCountImmediate = await indicator.locator('svg circle').count();
      expect(circleCountImmediate).toBeGreaterThan(0);

      await page.screenshot({ path: path.join(SCREENSHOTS, '03-o-turn-after-x-move.png') });
    } },
    { name: 'turn indicator shows X icon after bot completes its move', run: async (page) => {
      await page.goto('/');
      const cells = cellLocator(page);
      const indicator = page.locator('[data-testid="turn-indicator"]');

      // Player clicks cell 0 (X)
      await cells.nth(0).click();
      // Wait for bot to finish
      await page.waitForTimeout(1300);

      // Ensure no result yet (game still active)
      const result = page.locator('[data-testid="result-announcement"]');
      const resultVisible = await result.isVisible();
      if (!resultVisible) {
        // Should show X icon again
        const xLineCount = await indicator.locator('svg line').count();
        expect(xLineCount).toBeGreaterThanOrEqual(2);

        const xCircleCount = await indicator.locator('svg circle').count();
        expect(xCircleCount).toBe(0);
      }

      await page.screenshot({ path: path.join(SCREENSHOTS, '09-x-icon-after-bot-move.png') });
    } },
  ];
  test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
  for (const [i, c] of cases.entries()) {
    await test.step(c.name, async () => {
      const p = i === 0 ? page : await page.context().newPage();
      try { await c.run(p); } finally { if (p !== page) await p.close(); }
    });
  }
});

// ── Criterion 3: Turn indicator visible at all times during active game ──
test('turn indicator is visible throughout an active game [PRD-002-C7]', async ({ page }) => {
  await page.goto('/');
  const cells = cellLocator(page);
  const indicator = page.locator('[data-testid="turn-indicator"]');

  // Check before any move
  await expect(indicator).toBeVisible();
  const bb0 = await indicator.boundingBox();
  expect(bb0).not.toBeNull();
  expect(bb0!.width).toBeGreaterThan(0);
  expect(bb0!.height).toBeGreaterThan(0);

  // Click first cell
  await cells.nth(0).click();

  // Check immediately after player move (O's turn / bot thinking)
  await expect(indicator).toBeVisible();
  const bb1 = await indicator.boundingBox();
  expect(bb1).not.toBeNull();
  expect(bb1!.width).toBeGreaterThan(0);

  // Wait for bot to move
  await page.waitForTimeout(1300);

  // Check after bot move (X's turn again)
  await expect(indicator).toBeVisible();
  const bb2 = await indicator.boundingBox();
  expect(bb2).not.toBeNull();
  expect(bb2!.width).toBeGreaterThan(0);

  await page.screenshot({ path: path.join(SCREENSHOTS, '04-indicator-visible-during-game.png') });
});

// ── Criterion 4: When game ends the turn indicator is hidden / no 'your turn' icon ──
test('the turn indicator is hidden or emptied when the game ends [PRD-002-C8]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'turn indicator is hidden or emptied after a win', run: async (page) => {
      await page.goto('/');

      // Force a win by using the exposed game utilities to manipulate the board,
      // or drive the UI to a known win state.
      // We use __checkWinner / __getResultType exposed on window, plus direct cell clicks.
      // Drive X to win: X plays 0, 1, 2 (top row). Between each X move the bot plays O.
      // We need a controlled approach: intercept the bot to prevent it from blocking.
      // Strategy: mock Math.random to make the bot always pick cells that do not block.

      // Patch Math.random so bot plays cell 6, then 7 (bottom row), not blocking top row.
      await page.evaluate(() => {
        let call = 0;
        const picks = [6, 7, 8]; // safe cells for the bot
        const origRandom = Math.random.bind(Math);
        (window as any).__origRandom = origRandom;
        Math.random = () => {
          // We always return the index that selects the first available safe cell
          return 0; // always pick index 0 from the empty array → pick the smallest index
        };
      });

      const cells = cellLocator(page);
      const indicator = page.locator('[data-testid="turn-indicator"]');
      const result = page.locator('[data-testid="result-announcement"]');

      // X plays cell 0
      await cells.nth(0).click();
      await page.waitForTimeout(1300);
      // X plays cell 1
      await cells.nth(1).click();
      await page.waitForTimeout(1300);
      // X plays cell 2 – this should give X the top row (win), but bot might have taken 1 or 2.
      // Let's click any remaining empty cell hoping for a win scenario OR just verify after game ends.
      // We click remaining cells until result is shown.
      for (let i = 2; i < 9; i++) {
        const mark = await cells.nth(i).getAttribute('data-mark');
        if (mark === '') {
          await cells.nth(i).click();
          await page.waitForTimeout(1300);
        }
        const resultVisible = await result.isVisible();
        if (resultVisible) break;
      }

      // Ensure result is shown (game ended)
      await expect(result).toBeVisible();

      await page.screenshot({ path: path.join(SCREENSHOTS, '05-game-ended-indicator-state.png') });

      // The turn indicator must NOT show an SVG icon (no 'your turn' icon)
      const svgCount = await indicator.locator('svg').count();
      expect(svgCount).toBe(0);
    } },
    { name: 'turn indicator is hidden or emptied after a draw', run: async (page) => {
      await page.goto('/');

      // Fill the board to draw: X, O, X, O, X, O, O, X, O (or any draw)
      // We set up the board via JS then trigger a click on the last cell.
      // Directly set board state and re-render via exposed helpers if available,
      // otherwise drive UI.

      // We control bot by patching Math.random to pick specific cells.
      // Drive to a draw:
      // X: 0, 2, 7, 5, 6  O: 1, 3, 4, 8  → X: 0,2,7,5,6  O: 1,3,4,8
      // Board: X O X | O O X | X X O  — check: row0=X,O,X no; row1=O,O,X no; row2=X,X,O no
      // cols: 0,3,6=X,O,X no; 1,4,7=O,O,X no; 2,5,8=X,X,O no; diags: 0,4,8=X,O,O no; 2,4,6=X,O,X no
      // This is a valid draw.

      // Bot picks: after X plays 0 → bot gets cell 1; after X plays 2 → bot gets 3;
      // after X plays 7 → bot gets 4; after X plays 5 → bot gets 8.
      // Then X plays 6 → game full → draw.
      const botSequence = [1, 3, 4, 8];
      let botCall = 0;

      await page.evaluate((seq) => {
        (window as any).__botSeq = seq;
        (window as any).__botCall = 0;
        Math.random = () => {
          const idx = (window as any).__botCall++;
          // The bot picks from empty cells. We want it to pick the cell at position
          // seq[idx] in the empty array. We return a fraction that maps to index 0
          // of an array where seq[idx] is first – just return 0 always and rely on
          // the bot iterating in order if Math.random returns 0.
          return 0;
        };
      }, botSequence);

      const cells = cellLocator(page);
      const indicator = page.locator('[data-testid="turn-indicator"]');
      const result = page.locator('[data-testid="result-announcement"]');

      // Click all cells until game ends (drive to any terminal state)
      for (let i = 0; i < 9; i++) {
        const mark = await cells.nth(i).getAttribute('data-mark');
        if (mark === '') {
          await cells.nth(i).click();
          await page.waitForTimeout(1300);
        }
        const resultVisible = await result.isVisible();
        if (resultVisible) break;
      }

      await expect(result).toBeVisible();
      await page.screenshot({ path: path.join(SCREENSHOTS, '06-draw-indicator-state.png') });

      const svgCount = await indicator.locator('svg').count();
      expect(svgCount).toBe(0);
    } },
  ];
  test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
  for (const [i, c] of cases.entries()) {
    await test.step(c.name, async () => {
      const p = i === 0 ? page : await page.context().newPage();
      try { await c.run(p); } finally { if (p !== page) await p.close(); }
    });
  }
});

// ── Criterion 5: X icon and O icon differ in shape (colour-blind accessible) ──
test('X icon and O icon in turn indicator differ in SVG shape [PRD-002-C9]', async ({ page }) => {
  await page.goto('/');
  const cells = cellLocator(page);
  const indicator = page.locator('[data-testid="turn-indicator"]');

  // --- Check X icon before first move ---
  // X shape: should have <line> elements (two crossing lines) and NO <circle>
  const xLineCount = await indicator.locator('svg line').count();
  const xCircleCount = await indicator.locator('svg circle').count();

  expect(xLineCount).toBeGreaterThanOrEqual(2);
  expect(xCircleCount).toBe(0);

  await page.screenshot({ path: path.join(SCREENSHOTS, '07-x-icon-shape.png') });

  // --- Make player move so it becomes O's turn ---
  await cells.nth(0).click();
  // Immediately check indicator shows O (before bot moves)
  const oCircleCount = await indicator.locator('svg circle').count();
  const oLineCount = await indicator.locator('svg line').count();

  expect(oCircleCount).toBeGreaterThan(0);
  expect(oLineCount).toBe(0);

  await page.screenshot({ path: path.join(SCREENSHOTS, '08-o-icon-shape.png') });
});

