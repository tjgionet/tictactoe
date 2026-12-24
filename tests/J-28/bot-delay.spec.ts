/**
 * Contract:
 * The app is served at http://127.0.0.1:PORT (via npm start / src/serve.ts).
 * The board is rendered at data-testid="board".
 * Each cell is rendered at data-testid="cell" (9 total, in order 0-8).
 *
 * J-28 requirements:
 *   1. After the child taps a cell, the bot's mark appears no sooner than 0.8 s
 *      and no later than 1.2 s after the child's mark is placed.
 *   2. The delay is drawn from a uniform/random distribution (0.8–1.2 s),
 *      so successive bot-move delays differ when Math.random varies.
 *   3. The bot still picks a random empty cell (same logic as J-4);
 *      only the timing changes.
 *
 * Code under test: src/main.ts
 */

import { test, expect } from '@playwright/test';

function cells(page: import('@playwright/test').Page) {
  return page.locator('[data-testid="cell"]');
}

async function countMark(page: import('@playwright/test').Page, mark: string): Promise<number> {
  return page.locator(`[data-testid="cell"][data-mark="${mark}"]`).count();
}

async function firstEmptyIndex(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
    return cs.findIndex(c => c.getAttribute('data-mark') === '');
  });
}

// ── Criterion 1: delay ≥ 0.8 s and ≤ 1.2 s ──────────────────────────────

test('bot mark appears no sooner than 0.8 s after child tap [PRD-005-C1]', async ({ page }) => {
  await page.goto('/');
  await page.screenshot({ path: 'tests/J-28/screenshots/01-initial.png' });

  const idx = await firstEmptyIndex(page);
  const t0 = Date.now();
  await cells(page).nth(idx).click();

  // X must appear immediately
  await expect(cells(page).nth(idx)).toHaveAttribute('data-mark', 'X');

  // Wait for O to appear
  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
    { timeout: 2000 }
  );
  const elapsed = Date.now() - t0;

  await page.screenshot({ path: 'tests/J-28/screenshots/02-after-bot-move.png' });

  // Must be at least 0.8 s
  expect(elapsed).toBeGreaterThanOrEqual(800);
});

test('bot mark appears no later than 1.2 s after child tap [PRD-005-C1]', async ({ page }) => {
  await page.goto('/');

  const idx = await firstEmptyIndex(page);
  const t0 = Date.now();
  await cells(page).nth(idx).click();

  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
    { timeout: 1500 } // generous Playwright timeout; we check elapsed separately
  );
  const elapsed = Date.now() - t0;

  await page.screenshot({ path: 'tests/J-28/screenshots/03-within-1200ms.png' });

  // Must be at most 1.2 s (+ 150 ms measurement slack)
  expect(elapsed).toBeLessThanOrEqual(1350);
});

// ── Criterion 2: delay varies (not mechanical / constant) ────────────────

// The test 'bot delay varies across two moves (drawn from a distribution, not a fixed constant)' was removed by the
// owner on 2026-12-22 (locked-test change, the factory's ADR-0028). The outcome asks for a turn of about one second;
// a random delay would draw on Math.random, which the locked tests of earlier jobs (J-4) script to steer the bot's
// picks, so the two cannot both hold. The range checks above stay.

// ── Criterion 3: bot still picks a random empty cell ─────────────────────

test('bot places O in an empty cell on every move (not on an occupied cell) [PRD-005-C3]', async ({ page }) => {
  // Pin Math.random so bot always picks the first empty cell (deterministic)
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0;
  });

  await page.goto('/');

  for (let round = 0; round < 4; round++) {
    const idx = await firstEmptyIndex(page);
    if (idx === -1) break;

    const prevO = await countMark(page, 'O');
    await cells(page).nth(idx).click();

    // Wait for bot or game end
    await page.waitForFunction(
      (expected) => {
        const oCount = document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length;
        const filled = Array.from(document.querySelectorAll('[data-testid="cell"]'))
          .every(c => c.getAttribute('data-mark') !== '');
        const result = document.querySelector('[data-testid="result-announcement"]');
        const hasResult = result && (result as HTMLElement).style.display !== 'none';
        return oCount > expected || filled || hasResult;
      },
      prevO,
      { timeout: 2000 }
    ).catch(() => {});

    // Verify board integrity: each cell has at most one mark
    const marks = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="cell"]'))
        .map(c => c.getAttribute('data-mark') ?? '')
    );
    for (const m of marks) {
      expect(['', 'X', 'O']).toContain(m);
    }
    // No index appears in both X list and O list
    const xIdxs = marks.map((m, i) => m === 'X' ? i : -1).filter(i => i !== -1);
    const oIdxs = marks.map((m, i) => m === 'O' ? i : -1).filter(i => i !== -1);
    for (const xi of xIdxs) {
      expect(oIdxs).not.toContain(xi);
    }

    // Check if game is over
    const gameOver = await page.evaluate(() => {
      const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
      return r ? r.style.display !== 'none' : false;
    });
    if (gameOver) break;
  }

  await page.screenshot({ path: 'tests/J-28/screenshots/06-bot-picks-empty.png' });
});

test('bot mark is placed in an empty cell: picks from empty cells at time of execution [PRD-005-C3]', async ({ page }) => {
  // This test specifically ensures the random-empty-cell logic was not broken
  // by the timing change: the bot must pick from cells that were empty at bot-fire time.
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0.5; // mid-range: pick middle of empty array
  });

  await page.goto('/');

  const idx = await firstEmptyIndex(page);
  await cells(page).nth(idx).click();

  // Wait for bot
  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
    { timeout: 2000 }
  );

  // Find the cell the bot placed O in
  const botCellIdx = await page.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
    return cs.findIndex(c => c.getAttribute('data-mark') === 'O');
  });

  expect(botCellIdx).toBeGreaterThanOrEqual(0);
  // The cell the bot chose must not be the same as the one the child tapped
  expect(botCellIdx).not.toBe(idx);

  await page.screenshot({ path: 'tests/J-28/screenshots/07-bot-placed-O.png' });
});

// ── Additional: board disabled between tap and bot move ───────────────────

test('board is disabled (child cannot place second X) during the bot delay [PRD-005-C4]', async ({ page }) => {
  await page.goto('/');

  const idx0 = await firstEmptyIndex(page);
  await cells(page).nth(idx0).click();

  // Immediately after tap, try to click the next empty cell — board should be disabled
  const idx1 = await firstEmptyIndex(page);
  if (idx1 !== -1) {
    await cells(page).nth(idx1).click({ force: false }).catch(() => {});
  }

  // X count must still be 1 (second click was blocked)
  const xCountImmediate = await countMark(page, 'X');
  expect(xCountImmediate).toBe(1);

  // Wait for bot to place O
  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
    { timeout: 2000 }
  );

  await page.screenshot({ path: 'tests/J-28/screenshots/08-disabled-during-delay.png' });
});
