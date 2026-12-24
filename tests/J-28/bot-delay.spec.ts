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

// Moved with PRD-005-C8's cases (culled by the owner, 2026-12-24; one test per criterion, kit 0.19.0).
async function countMarkJ29(
  page: import('@playwright/test').Page,
  mark: string
): Promise<number> {
  return page
    .locator(`[data-testid="cell"][data-mark="${mark}"]`)
    .count();
}
const SCREENSHOTS_J29 = 'tests/J-29/screenshots';
const BOT_TIMEOUT_J29 = 2000; // generous — bot fires within 0.8–1.2 s
const VIEWPORT_J29 = { width: 375, height: 667 };

// ── Helpers ───────────────────────────────────────────────────────────────

test('bot mark appears between 0.8 s and 1.2 s after the child tap [PRD-005-C1]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'bot mark appears no sooner than 0.8 s after child tap', run: async (page) => {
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
    } },
    { name: 'bot mark appears no later than 1.2 s after child tap', run: async (page) => {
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
    } },
    { name: 'bot places O after delay (PRD-002 bot move)', run: async (page) => {
      await page.setViewportSize(VIEWPORT_J29);
      await page.goto('/');

      const idx = await firstEmptyIndex(page);
      const t0 = Date.now();
      await cells(page).nth(idx).click();

      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
        { timeout: BOT_TIMEOUT_J29 }
      );
      const elapsed = Date.now() - t0;
      // Bot fires within the 0.8–1.2 s window (with slack)
      expect(elapsed).toBeGreaterThanOrEqual(800);
      expect(elapsed).toBeLessThanOrEqual(1350);

      const oCount = await countMarkJ29(page, 'O');
      expect(oCount).toBe(1);

      await page.screenshot({ path: `${SCREENSHOTS_J29}/20-prd002-bot-move.png` });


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

// ── Criterion 2: delay varies (not mechanical / constant) ────────────────

// The test 'bot delay varies across two moves (drawn from a distribution, not a fixed constant)' was removed by the
// owner on 2026-12-22 (locked-test change, the factory's ADR-0028). The outcome asks for a turn of about one second;
// a random delay would draw on Math.random, which the locked tests of earlier jobs (J-4) script to steer the bot's
// picks, so the two cannot both hold. The range checks above stay.

// ── Criterion 3: bot still picks a random empty cell ─────────────────────
// PRD-005-C3 was culled as restating PRD-001-C15 (owner, 2026-12-24); its tests are cases of PRD-001-C15's test
// in tests/J-4/bot-move.spec.ts.

// ── Additional: board disabled between tap and bot move ───────────────────
// Its test is a case of PRD-005-C4's test in tests/J-29/bot-input-block.spec.ts (one test per criterion).

