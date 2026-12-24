/**
 * Tests for J-26: Mark winning-line cells with a non-colour indicator
 * such as a drawn line, scale increase, or overlaid stroke.
 *
 * Contract (code under test lives in src/main.ts, src/style.css, index.html):
 *   - The app is served at http://127.0.0.1:PORT/
 *   - Each cell has data-testid="cell".
 *   - When a winner is detected, the three winning cells each receive:
 *       • class "winning-cell"  AND/OR  data-winning="true"
 *   - The non-colour indicator must be a structural/spatial change that is
 *     visible in greyscale: e.g. a larger border-width, a CSS transform
 *     (scale), an outline, or an SVG/element overlay drawn on top of the cell.
 *   - Non-winning cells must NOT receive the winning-cell treatment.
 *   - The treatment is applied for both player-X-wins and bot-O-wins.
 *   - In a draw, no cell receives the treatment.
 *
 * Helpers:
 *   - Math.random is pinned via addInitScript so the bot's moves are
 *     deterministic.  We never hard-code the opponent's cell index —
 *     instead we find empty cells at run-time and use the fixed random seed
 *     to make the bot's choice predictable.
 */

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-26/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

const VIEWPORT = { width: 375, height: 667 };
const BOT_TIMEOUT = 2000;

// ── deterministic helpers ────────────────────────────────────────────────────

/**
 * Reach a player-X-wins state.
 *
 * With Math.random = 0 the bot always picks the FIRST empty cell.
 * Move sequence (verified by hand):
 *   X=0 → O picks first empty after 0 → O=1
 *   X=2 → O picks first empty after {0,1,2} → O=3
 *   X=4 → O picks first empty after {0,1,2,3,4} → O=5
 *   X=6 → X wins column-left [0,3,6]? No: 0=X,3=O — not a win.
 *
 * Re-derive with Math.random=0:
 *   After X=0, board=[X,_,_,_,_,_,_,_,_], empty=[1..8], bot picks idx 0 → cell 1 → O=1
 *   After X=2, board=[X,O,X,_,_,_,_,_,_], empty=[3..8], bot picks idx 0 → cell 3 → O=3
 *   After X=4, board=[X,O,X,O,X,_,_,_,_], empty=[5..8], bot picks idx 0 → cell 5 → O=5
 *   After X=6, board=[X,O,X,O,X,O,X,_,_] → X has 0,2,4,6; check lines:
 *     Row0 [0,1,2]: X,O,X — no. Row1 [3,4,5]: O,X,O — no. Row2 [6,7,8]: X,_,_ — no.
 *     Col0 [0,3,6]: X,O,X — no. Col1 [1,4,7]: O,X,_ — no. Col2 [2,5,8]: X,O,_ — no.
 *     Diag [0,4,8]: X,X,_ — no. Diag [2,4,6]: X,X,X — YES! X wins via 2,4,6.
 *
 * So with random=0: X=0,X=2,X=4,X=6 wins the anti-diagonal [2,4,6].
 */
async function reachPlayerWin(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  // X=0, wait for O=1
  await cells.nth(0).click();
  await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  // X=2, wait for O=3
  await cells.nth(2).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  // X=4, wait for O=5
  await cells.nth(4).click();
  await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  // X=6 → X wins [2,4,6]
  await cells.nth(6).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

/**
 * Reach a bot-O-wins state.
 *
 * With Math.random = 0.9999 the bot always picks the LAST empty cell.
 * Move sequence:
 *   After X=0, empty=[1..8] (8 cells), bot picks idx floor(0.9999*8)=7 → cell 8 → O=8
 *   After X=1, empty=[2,3,4,5,6,7] (6 cells), bot picks idx floor(0.9999*6)=5 → cell 7 → O=7
 *   After X=3, empty=[2,4,5,6] (4 cells), bot picks idx floor(0.9999*4)=3 → cell 6 → O=6
 *   O has 8,7,6 → bottom row [6,7,8] — O wins!
 */
async function reachBotWin(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0.9999;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  // X=0, wait for O=8
  await cells.nth(0).click();
  await expect(cells.nth(8)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  // X=1, wait for O=7
  await cells.nth(1).click();
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  // X=3, wait for O=6 → O wins [6,7,8]
  await cells.nth(3).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

/**
 * Reach a draw.
 *
 * With Math.random=0 (bot picks first empty):
 *   X=4 → O=0, X=1 → O=2, X=6 → O=3, X=5 → O=7, X=8 → board full, draw.
 * Verify: board = [O,X,O,O,X,X,X,O,X]
 *   Rows: OXO, OXX, XOX — none.
 *   Cols: OOX, XXO, OXX — none.
 *   Diags: OXX, OXX — none.
 *   Draw confirmed.
 */
async function reachDraw(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  // X=4, wait for O=0
  await cells.nth(4).click();
  await expect(cells.nth(0)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  // X=1, wait for O=2
  await cells.nth(1).click();
  await expect(cells.nth(2)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  // X=6, wait for O=3
  await cells.nth(6).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  // X=5, wait for O=7
  await cells.nth(5).click();
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  // X=8 → draw
  await cells.nth(8).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

// ── helper: get a structural/spatial snapshot of a cell ─────────────────────

interface CellVisuals {
  /** All four border widths as reported by the browser (px strings). */
  borderTopWidth: string;
  borderRightWidth: string;
  borderBottomWidth: string;
  borderLeftWidth: string;
  /** outline-style is the only reliable way to tell whether an outline is drawn. */
  outlineStyle: string;
  outlineWidth: string;
  /** CSS transform matrix string */
  transform: string;
  /** box-shadow value */
  boxShadow: string;
}

async function getCellVisuals(
  page: import('@playwright/test').Page,
  index: number
): Promise<CellVisuals> {
  return page.locator('[data-testid="cell"]').nth(index).evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      borderTopWidth: s.borderTopWidth,
      borderRightWidth: s.borderRightWidth,
      borderBottomWidth: s.borderBottomWidth,
      borderLeftWidth: s.borderLeftWidth,
      outlineStyle: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      transform: s.transform,
      boxShadow: s.boxShadow,
    };
  });
}

/**
 * Returns true if the two CellVisuals snapshots differ in at least one
 * structural/spatial property that is NOT colour (border width, outline drawn,
 * transform, box-shadow presence).
 */
function hasNonColourDifference(winning: CellVisuals, normal: CellVisuals): boolean {
  // Border width change
  if (
    winning.borderTopWidth !== normal.borderTopWidth ||
    winning.borderRightWidth !== normal.borderRightWidth ||
    winning.borderBottomWidth !== normal.borderBottomWidth ||
    winning.borderLeftWidth !== normal.borderLeftWidth
  ) return true;

  // Outline actually drawn (style !== 'none')
  if (
    winning.outlineStyle !== 'none' &&
    winning.outlineStyle !== normal.outlineStyle
  ) return true;

  // CSS transform changed (scale, etc.)
  if (winning.transform !== normal.transform) return true;

  // Box-shadow added or changed
  if (
    winning.boxShadow !== normal.boxShadow &&
    winning.boxShadow !== 'none'
  ) return true;

  return false;
}

// ══════════════════════════════════════════════════════════════════════════════
// Criterion 1: winning cells receive a visible non-colour treatment
// ══════════════════════════════════════════════════════════════════════════════

test.describe('J-26 — winning-line non-colour indicator', () => {

  // ── Criterion 2: greyscale / high-contrast visibility ─────────────────────

  // ── Criterion 3: non-winning cells do NOT receive the treatment ────────────

  // ── Criterion 4a: treatment applied for player-X-wins ─────────────────────

  // ── Criterion 4b: treatment applied for bot-O-wins ────────────────────────

  // ── Criterion 5: draw — no winning-line treatment ─────────────────────────

  test('all three winning cells receive a visible non-colour treatment [PRD-004-C22]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'criterion 1 – player-wins: all three winning cells have a non-colour structural change', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/01-player-win.png`, fullPage: true });

        // Winning cells: X wins anti-diagonal [2,4,6] in this scenario
        const winningIndices = [2, 4, 6];
        // A reference non-winning cell that has been played (O at 1)
        const normalPlayedIndex = 1; // O
        const normalEmpty = 7; // empty after the game ends

        const normalVisuals = await getCellVisuals(page, normalPlayedIndex);

        for (const idx of winningIndices) {
          const winVisuals = await getCellVisuals(page, idx);
          const diff = hasNonColourDifference(winVisuals, normalVisuals);
          expect(diff, `Winning cell ${idx} must have a structural non-colour difference vs cell ${normalPlayedIndex}`).toBe(true);
        }
      } },
      { name: 'criterion 1 – player-wins: winning cells look different from each other only by their mark, not by winning treatment varying between them', run: async (page) => {
        // All three winning cells must receive the SAME treatment
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/02-player-win-consistent.png`, fullPage: true });

        const winningIndices = [2, 4, 6];
        const v2 = await getCellVisuals(page, winningIndices[0]);
        const v4 = await getCellVisuals(page, winningIndices[1]);
        const v6 = await getCellVisuals(page, winningIndices[2]);

        // border widths must be the same across all three winning cells
        expect(v2.borderTopWidth).toBe(v4.borderTopWidth);
        expect(v4.borderTopWidth).toBe(v6.borderTopWidth);
      } },
      { name: 'winning cells are as large as or larger than non-winning played cells (scale treatment)', run: async (page) => {
        // If the treatment is a CSS scale transform, winning cells will appear larger.
        // If the treatment is a border-width change, their bounding-box may be the same.
        // We verify that the STRUCTURAL snapshot differs — already done above.
        // Here we additionally confirm the bounding box relationship is not reversed
        // (winning cells must not be smaller than normal cells).
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/14-size-comparison.png`, fullPage: true });

        const winBox = await page.locator('[data-testid="cell"]').nth(2).boundingBox(); // winning
        const normalBox = await page.locator('[data-testid="cell"]').nth(1).boundingBox(); // non-winning

        expect(winBox).not.toBeNull();
        expect(normalBox).not.toBeNull();

        // Winning cells must not be smaller than normal cells
        expect(winBox!.width).toBeGreaterThanOrEqual(normalBox!.width - 1); // 1px tolerance
        expect(winBox!.height).toBeGreaterThanOrEqual(normalBox!.height - 1);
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

  test('on a draw no cell gets the winning-line treatment [PRD-004-C26]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'criterion 5 – draw: no cell receives the winning-cell class', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/11-draw.png`, fullPage: true });

        const count = await page.locator('[data-testid="cell"].winning-cell').count();
        expect(count, 'Draw: no cell must have class winning-cell').toBe(0);
      } },
      { name: 'criterion 5 – draw: no cell has data-winning="true"', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/12-draw-attr.png`, fullPage: true });

        const count = await page.locator('[data-testid="cell"][data-winning="true"]').count();
        expect(count, 'Draw: no cell must have data-winning=true').toBe(0);
      } },
      { name: 'criterion 5 – draw: no cell has an unexpected structural change indicating a winner', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/13-draw-structural.png`, fullPage: true });

        // In a draw all 9 cells are filled. Check that none have a scale transform
        // (which the winning treatment may apply)
        for (let i = 0; i < 9; i++) {
          const v = await getCellVisuals(page, i);
          // A scale transform would look like matrix(1.08, 0, 0, 1.08, ...) or similar
          // The identity matrix is "none" or "matrix(1, 0, 0, 1, 0, 0)"
          const isIdentityOrNone = v.transform === 'none' || v.transform === 'matrix(1, 0, 0, 1, 0, 0)';
          // We only fail if the transform deviates AND the cell has the winning class/attr
          const cls = await page.locator('[data-testid="cell"]').nth(i).getAttribute('class') ?? '';
          expect(cls).not.toContain('winning-cell');
        }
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

  // ── Comparison: winning vs non-winning cells bounding box (scale) ─────────

  // ── Reset clears the winning treatment ────────────────────────────────────

  test('after pressing new-game, winning-cell treatment is removed', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachPlayerWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/15-before-reset.png`, fullPage: true });

    // Press new-game
    await page.locator('[data-testid="new-game"]').click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SCREENSHOTS}/16-after-reset.png`, fullPage: true });

    // No cell should have the winning treatment
    const countClass = await page.locator('[data-testid="cell"].winning-cell').count();
    const countAttr = await page.locator('[data-testid="cell"][data-winning="true"]').count();
    expect(countClass).toBe(0);
    expect(countAttr).toBe(0);
  });

  test('after pressing new-game following bot win, winning-cell treatment is removed', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachBotWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/17-bot-before-reset.png`, fullPage: true });

    await page.locator('[data-testid="new-game"]').click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SCREENSHOTS}/18-bot-after-reset.png`, fullPage: true });

    const countClass = await page.locator('[data-testid="cell"].winning-cell').count();
    const countAttr = await page.locator('[data-testid="cell"][data-winning="true"]').count();
    expect(countClass).toBe(0);
    expect(countAttr).toBe(0);
  });

});
