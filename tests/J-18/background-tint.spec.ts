/**
 * Tests for J-18: Remove any differing background tint between X and O cells
 * so filled squares differ only by mark shape.
 *
 * Contract (code under test lives in src/ and index.html, anchored at src/ and index.html):
 *   - The app is served at http://127.0.0.1:PORT/
 *   - Cells are rendered as [data-testid="cell"] elements inside [data-testid="board"].
 *   - After a player taps a cell it receives data-mark="X".
 *   - After the bot moves a cell receives data-mark="O".
 *   - src/style.css (or equivalent inline/computed styles) controls cell background colours.
 *
 * Acceptance criteria:
 *   1. X-filled cells and O-filled cells have IDENTICAL background colour (or no tint at all).
 *   2. X and O marks are still visually distinguishable from each other by shape alone.
 *   3. X and O marks remain distinguishable in greyscale / with any mark-colour difference removed,
 *      so shape alone is sufficient for a colour-blind child to tell them apart.
 */

import { test, expect } from '@playwright/test';

// ─── helpers ─────────────────────────────────────────────────────────────────

/** Parse `rgb(r, g, b)` or `rgba(r, g, b, a)` to a normalised {r,g,b,a} tuple. */
function parseRgb(css: string): { r: number; g: number; b: number; a: number } {
  const m = css.match(/(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
  if (!m) throw new Error(`Cannot parse colour: ${css}`);
  return {
    r: parseInt(m[1]),
    g: parseInt(m[2]),
    b: parseInt(m[3]),
    a: m[4] !== undefined ? parseFloat(m[4]) : 1,
  };
}

/** True if two CSS colour strings resolve to the same RGBA value. */
function sameColour(a: string, b: string): boolean {
  try {
    const ca = parseRgb(a);
    const cb = parseRgb(b);
    return ca.r === cb.r && ca.g === cb.g && ca.b === cb.b && ca.a === cb.a;
  } catch {
    return a === b;
  }
}

/** True if the colour is fully transparent (alpha = 0 or "transparent"). */
function isTransparent(css: string): boolean {
  if (css === 'transparent' || css === 'rgba(0, 0, 0, 0)') return true;
  try {
    return parseRgb(css).a === 0;
  } catch {
    return false;
  }
}

/**
 * Get the computed background-color of a cell locator.
 * Returns the CSS string exactly as the browser reports it.
 */
async function cellBg(
  locator: import('@playwright/test').Locator
): Promise<string> {
  return locator.evaluate((el: Element) =>
    getComputedStyle(el).backgroundColor
  );
}

/**
 * Pin Math.random to a fixed value across the whole page so the bot's
 * choices are deterministic: with value 0 the bot always picks the
 * first empty cell; with 0.9999 it picks the last.
 */
async function pinMathRandom(
  page: import('@playwright/test').Page,
  value: number
): Promise<void> {
  await page.evaluate((v: number) => {
    (window as any).Math.random = () => v;
  }, value);
}

/**
 * Wait until at least one cell with the given mark is present in the DOM.
 */
async function waitForMark(
  page: import('@playwright/test').Page,
  mark: 'X' | 'O',
  minCount = 1
): Promise<void> {
  await page.waitForFunction(
    ({ mark, minCount }: { mark: string; minCount: number }) =>
      document.querySelectorAll(`[data-testid="cell"][data-mark="${mark}"]`).length >= minCount,
    { mark, minCount },
    { timeout: 3000 }
  );
}

// ─── tests ───────────────────────────────────────────────────────────────────

test.describe('J-18 – X and O cells share identical background colour', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-testid="board"]').waitFor();
  });

  // ── Criterion 1: identical background tint ───────────────────────────────

  test('X-filled and O-filled cells share one background colour [PRD-003-C18]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'X-filled and O-filled cells have exactly the same computed background colour', run: async (page) => {
        // Pin bot to pick the first empty cell so its move is predictable.
        await pinMathRandom(page, 0);

        // Player places X in cell 0.
        await page.locator('[data-testid="cell"]').nth(0).click();

        // Wait for the bot to place its O.
        await waitForMark(page, 'O');

        await page.screenshot({ path: 'tests/J-18/screenshots/01-x-and-o-on-board.png' });

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

        await expect(xCell).toBeVisible();
        await expect(oCell).toBeVisible();

        const xBg = await cellBg(xCell);
        const oBg = await cellBg(oCell);

        // The two filled cells must have IDENTICAL background colour.
        // If they differ (e.g. one is #fff8f0 and the other #f0f8ff) the test fails,
        // which is exactly what happens before the job is implemented.
        expect(
          sameColour(xBg, oBg) || (isTransparent(xBg) && isTransparent(oBg)),
          `X cell background (${xBg}) differs from O cell background (${oBg})`
        ).toBe(true);
      } },
      { name: 'X-filled cell background equals empty-cell background OR both filled cells share one colour', run: async (page) => {
        // A second angle: if the fix removes the tint entirely, all three background
        // values (empty, X, O) should be equal. If the fix instead sets a uniform
        // non-white tint, X and O must still match each other.
        await pinMathRandom(page, 0);

        const cells = page.locator('[data-testid="cell"]');

        // Record an empty cell's background before any move.
        const emptyBgBefore = await cellBg(cells.nth(4)); // centre cell, bot never takes it first

        // Place X in cell 0.
        await cells.nth(0).click();
        await waitForMark(page, 'O');

        await page.screenshot({ path: 'tests/J-18/screenshots/02-empty-vs-filled.png' });

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

        const xBg = await cellBg(xCell);
        const oBg = await cellBg(oCell);

        // Primary assertion: X and O backgrounds must match.
        expect(
          sameColour(xBg, oBg) || (isTransparent(xBg) && isTransparent(oBg)),
          `X background (${xBg}) ≠ O background (${oBg})`
        ).toBe(true);

        // Secondary (informational): screenshot lets the owner see whether the tint
        // was removed or unified.
        // We do NOT mandate that filled cells match empty cells — either choice is valid.
        void emptyBgBefore; // used in screenshot context only
      } },
      { name: 'background colour difference between X and O cells is exactly zero across multiple rounds', run: async (page) => {
        // Play two rounds on a fresh board to verify consistency.
        await pinMathRandom(page, 0);

        const cells = page.locator('[data-testid="cell"]');

        // Round 1: X in cell 0.
        await cells.nth(0).click();
        await waitForMark(page, 'O', 1);

        // Round 2: X in the first remaining empty cell.
        const secondEmpty = await page.evaluate((): number => {
          const all = Array.from(document.querySelectorAll('[data-testid="cell"]'));
          const idx = all.findIndex((el) => el.getAttribute('data-mark') === '');
          return idx;
        });
        if (secondEmpty !== -1) {
          await cells.nth(secondEmpty).click();
          await waitForMark(page, 'O', 2);
        }

        await page.screenshot({ path: 'tests/J-18/screenshots/03-two-of-each-mark.png' });

        const xCells = page.locator('[data-testid="cell"][data-mark="X"]');
        const oCells = page.locator('[data-testid="cell"][data-mark="O"]');

        const xCount = await xCells.count();
        const oCount = await oCells.count();

        // We need at least one of each to compare.
        expect(xCount).toBeGreaterThanOrEqual(1);
        expect(oCount).toBeGreaterThanOrEqual(1);

        const xBg0 = await cellBg(xCells.nth(0));
        const oBg0 = await cellBg(oCells.nth(0));

        expect(
          sameColour(xBg0, oBg0) || (isTransparent(xBg0) && isTransparent(oBg0)),
          `Round-2 check: X bg (${xBg0}) ≠ O bg (${oBg0})`
        ).toBe(true);
      } },
      { name: 'full page screenshot shows X and O cells side by side with uniform background', run: async (page) => {
        await pinMathRandom(page, 0);

        // Play a few moves so several X and O cells are visible.
        const cells = page.locator('[data-testid="cell"]');

        await cells.nth(0).click();
        await waitForMark(page, 'O', 1);

        // Find first still-empty cell for second X move.
        const nextEmpty = await page.evaluate((): number => {
          const all = Array.from(document.querySelectorAll('[data-testid="cell"]'));
          return all.findIndex((el) => el.getAttribute('data-mark') === '');
        });
        if (nextEmpty !== -1) {
          await cells.nth(nextEmpty).click();
          await waitForMark(page, 'O', 2).catch(() => { /* game might have ended */ });
        }

        await page.screenshot({ path: 'tests/J-18/screenshots/09-full-page-uniform-bg.png', fullPage: true });

        // Collect all filled cells and confirm all share the same background.
        const allFilledBgs = await page.evaluate((): string[] => {
          const all = Array.from(document.querySelectorAll('[data-testid="cell"]'));
          return all
            .filter((el) => el.getAttribute('data-mark') !== '')
            .map((el) => getComputedStyle(el).backgroundColor);
        });

        if (allFilledBgs.length >= 2) {
          const reference = allFilledBgs[0];
          for (const bg of allFilledBgs) {
            const transparent = isTransparent(bg) && isTransparent(reference);
            expect(
              sameColour(bg, reference) || transparent,
              `Filled cell backgrounds are not uniform: found ${bg} vs ${reference}`
            ).toBe(true);
          }
        }
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion 2: marks remain distinguishable by shape ───────────────────

  // ── Criterion 3: greyscale / colour-blind distinguishability ─────────────

  // ── Combined screenshot: before-and-after contrast of the background fix ─

  // ── Regression: board still works after the fix ───────────────────────────

  test('after the tint fix the game still plays to completion and announces a result', async ({ page }) => {
    // Pin bot so game is deterministic.
    await pinMathRandom(page, 0);

    const cells = page.locator('[data-testid="cell"]');
    const result = page.locator('[data-testid="result-announcement"]');

    // Keep clicking the first empty cell until the game ends.
    for (let i = 0; i < 9; i++) {
      const isOver = await result.isVisible().catch(() => false);
      if (isOver) break;

      const emptyIdx = await page.evaluate((): number => {
        const all = Array.from(document.querySelectorAll('[data-testid="cell"]'));
        return all.findIndex((el) => el.getAttribute('data-mark') === '');
      });
      if (emptyIdx === -1) break;

      await cells.nth(emptyIdx).click();
      // Allow time for the bot to respond.
      await page.waitForTimeout(1300);
    }

    await page.screenshot({ path: 'tests/J-18/screenshots/10-game-complete.png', fullPage: true });

    // A result must have been announced.
    await expect(result).toBeVisible({ timeout: 3000 });
    const resultText = await result.textContent();
    expect(resultText?.trim().length).toBeGreaterThan(0);
  });

});
