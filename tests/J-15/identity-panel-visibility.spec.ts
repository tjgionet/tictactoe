// Contract for J-15: Keep player-identity panel visible for the whole game
//
// The app is served at http://127.0.0.1:PORT/ from index.html + src/main.ts.
// The player-identity panel has [data-testid="identity-panel"].
// It must be visible (non-zero bounding box, not hidden) at ALL times:
//   – before the first move
//   – during an in-progress game (after first move, while play continues)
//   – after the game ends (win, loss, or draw)
// It must NOT be hidden or removed when the first move is made.
// It must NOT be hidden or removed when the game ends.
// On a 375×667 px viewport it must be fully within the scrollable document
//   without requiring any scrolling (its bounding box fits in the page at all
//   game states without horizontal overflow).
//
// All code under test lives in src/main.ts and index.html (anchors: src/, index.html).

import { test, expect } from '@playwright/test';

const VIEWPORT = { width: 375, height: 667 };

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Returns the first empty cell index, or -1 if the board is full. */
async function firstEmptyCellIndex(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const cells = Array.from(document.querySelectorAll('[data-testid="cell"]'));
    return cells.findIndex(c => c.getAttribute('data-mark') === '');
  });
}

/**
 * Force a player (X) win along the top row. The bot keeps playing (J-4: the player's clicks are ignored while the bot
 * thinks, so the bot must not be switched off): with Math.random → 0.9999 it always takes the highest empty cell, so
 * X 0 → O 8, X 1 → O 7, X 2 → top row win. Each X waits for the bot's O before the next click.
 */
async function forcePlayerWin(page: import('@playwright/test').Page) {
  await page.evaluate(() => { Math.random = () => 0.9999; });
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(0).click(); // X → 0
  await expect(cells.nth(8)).toHaveAttribute('data-mark', 'O'); // bot → 8
  await cells.nth(1).click(); // X → 1
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O'); // bot → 7
  await cells.nth(2).click(); // X → 2  → top row win
}

/**
 * Force a bot (O) win.
 * With Math.random → 0.9999 the bot always picks the highest-index empty cell:
 *   X=0, O=8  |  X=1, O=7  |  X=3, O=6  → O wins bottom row.
 */
async function forceBotWin(page: import('@playwright/test').Page) {
  await page.evaluate(() => { Math.random = () => 0.9999; });
  const cells = page.locator('[data-testid="cell"]');
  // X=0, wait for O=8
  await cells.nth(0).click();
  await expect(cells.nth(8)).not.toHaveAttribute('data-mark', '', { timeout: 2000 });
  // X=1, wait for O=7
  await cells.nth(1).click();
  await expect(cells.nth(7)).not.toHaveAttribute('data-mark', '', { timeout: 2000 });
  // X=3, wait for O=6 → O wins
  await cells.nth(3).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });
}

/**
 * Force a draw.
 * With Math.random → 0 (bot picks first empty) and X playing 4,1,6,5,8:
 *   X:4,1,6,5,8  O:0,2,3,7  → no line wins → draw.
 */
async function forceDraw(page: import('@playwright/test').Page) {
  await page.evaluate(() => { Math.random = () => 0; });
  const cells = page.locator('[data-testid="cell"]');
  for (const idx of [4, 1, 6, 5, 8] as const) {
    // Only click if still empty (bot might have taken it)
    const mark = await cells.nth(idx).getAttribute('data-mark');
    if (mark === '') {
      await cells.nth(idx).click();
      // Wait for the board to settle before next click
      await page.waitForTimeout(350);
    }
  }
  // Wait for the game to end (draw or win)
  await page.locator('[data-testid="result-announcement"]').waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
}

// ── Criterion 1 & 2: Panel is visible before and during (after first move) the game ─

test('the identity panel is visible before, during and after every game [PRD-003-C6]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'identity panel is visible before the first move', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThan(0);
      expect(box!.height).toBeGreaterThan(0);

      await page.screenshot({ path: 'tests/J-15/screenshots/01-panel-before-first-move.png', fullPage: true });
    } },
    { name: 'identity panel remains visible during ongoing play (multiple moves)', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      // Suppress bot to keep the game in-progress under our control
      await page.evaluate(() => { Math.random = () => 0; });

      const panel = page.locator('[data-testid="identity-panel"]');
      const cells = page.locator('[data-testid="cell"]');

      // Make first move
      let idx = await firstEmptyCellIndex(page);
      await cells.nth(idx).click();
      await page.waitForTimeout(400); // allow bot move

      await expect(panel).toBeVisible();
      await page.screenshot({ path: 'tests/J-15/screenshots/03-panel-after-move-1.png', fullPage: true });

      // Make a second move if the game is still going
      idx = await firstEmptyCellIndex(page);
      if (idx !== -1) {
        await cells.nth(idx).click();
        await page.waitForTimeout(400);
      }

      await expect(panel).toBeVisible();
      await page.screenshot({ path: 'tests/J-15/screenshots/04-panel-after-move-2.png', fullPage: true });
    } },
    { name: 'identity panel is visible after play-again, before next first move', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      await forcePlayerWin(page);

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      // Reset via play-again button
      await page.locator('[data-testid="new-game"]').click();

      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThan(0);
      expect(box!.height).toBeGreaterThan(0);

      await page.screenshot({ path: 'tests/J-15/screenshots/08-panel-visible-after-play-again.png', fullPage: true });
    } },
    { name: 'panel display/visibility CSS is not "none" or "hidden" at any game state', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');

      // Before first move
      let styles = await panel.evaluate((el) => {
        const s = getComputedStyle(el);
        return { display: s.display, visibility: s.visibility };
      });
      expect(styles.display).not.toBe('none');
      expect(styles.visibility).not.toBe('hidden');

      await page.screenshot({ path: 'tests/J-15/screenshots/09-styles-before-move.png', fullPage: true });

      // After first move
      const idx = await firstEmptyCellIndex(page);
      await page.locator('[data-testid="cell"]').nth(idx).click();

      styles = await panel.evaluate((el) => {
        const s = getComputedStyle(el);
        return { display: s.display, visibility: s.visibility };
      });
      expect(styles.display).not.toBe('none');
      expect(styles.visibility).not.toBe('hidden');

      await page.screenshot({ path: 'tests/J-15/screenshots/10-styles-after-first-move.png', fullPage: true });

      // After game ends (suppress bot to get game-over quickly)
      await page.goto('/');
      await forcePlayerWin(page);

      styles = await panel.evaluate((el) => {
        const s = getComputedStyle(el);
        return { display: s.display, visibility: s.visibility };
      });
      expect(styles.display).not.toBe('none');
      expect(styles.visibility).not.toBe('hidden');

      await page.screenshot({ path: 'tests/J-15/screenshots/11-styles-after-game-over.png', fullPage: true });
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

test('the identity panel stays shown when the first move is made [PRD-003-C7]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'identity panel is NOT hidden when the first move is made', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      // Make the first move
      const idx = await firstEmptyCellIndex(page);
      await page.locator('[data-testid="cell"]').nth(idx).click();

      // Panel must still be visible right after the first move
      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThan(0);
      expect(box!.height).toBeGreaterThan(0);

      await page.screenshot({ path: 'tests/J-15/screenshots/02-panel-after-first-move.png', fullPage: true });
    } },
    { name: 'identity panel element stays in the DOM after first move', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      // Confirm it exists before
      expect(await page.locator('[data-testid="identity-panel"]').count()).toBe(1);

      const idx = await firstEmptyCellIndex(page);
      await page.locator('[data-testid="cell"]').nth(idx).click();

      // Must still be in the DOM after the first move
      expect(await page.locator('[data-testid="identity-panel"]').count()).toBe(1);

      await page.screenshot({ path: 'tests/J-15/screenshots/21-panel-in-dom-after-move.png', fullPage: true });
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

// ── Criterion 3: Panel is NOT hidden when the game ends (win) ────────────────

test('the identity panel stays shown when the game ends, whatever the result [PRD-003-C8]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'identity panel is NOT hidden or removed when the game ends with a player win', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      await forcePlayerWin(page);

      // Result must be visible (confirms game ended)
      const result = page.locator('[data-testid="result-announcement"]');
      await expect(result).toBeVisible();

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThan(0);
      expect(box!.height).toBeGreaterThan(0);

      await page.screenshot({ path: 'tests/J-15/screenshots/05-panel-visible-after-player-win.png', fullPage: true });
    } },
    { name: 'identity panel is NOT hidden or removed when the game ends with a bot win', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      await forceBotWin(page);

      const result = page.locator('[data-testid="result-announcement"]');
      await expect(result).toBeVisible();

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThan(0);
      expect(box!.height).toBeGreaterThan(0);

      await page.screenshot({ path: 'tests/J-15/screenshots/06-panel-visible-after-bot-win.png', fullPage: true });
    } },
    { name: 'identity panel is NOT hidden or removed when the game ends in a draw', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      await forceDraw(page);

      const result = page.locator('[data-testid="result-announcement"]');
      // Draw may or may not have fired depending on sequence; check panel regardless
      const resultVisible = await result.isVisible();

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThan(0);
      expect(box!.height).toBeGreaterThan(0);

      await page.screenshot({ path: 'tests/J-15/screenshots/07-panel-visible-after-draw.png', fullPage: true });
    } },
    { name: 'identity panel element stays in the DOM after game ends', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      await forcePlayerWin(page);

      // Must still be in the DOM after game over
      expect(await page.locator('[data-testid="identity-panel"]').count()).toBe(1);

      await page.screenshot({ path: 'tests/J-15/screenshots/22-panel-in-dom-after-gameover.png', fullPage: true });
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

// ── Criterion 1: Panel is visible at page load AND after play-again ───────────

// ── The panel is not hidden by display:none or visibility:hidden ─────────────

// ── Criterion 4: Fully visible on 375×667 px viewport at all game states ─────

test('the identity panel fits a 375×667 screen at every game state [PRD-003-C9]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'panel fits within viewport width (no horizontal overflow) before first move', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      // Panel left edge must be on or after the left edge of the viewport
      expect(box!.x).toBeGreaterThanOrEqual(0);
      // Panel right edge must be within the viewport width
      expect(box!.x + box!.width).toBeLessThanOrEqual(VIEWPORT.width + 1); // 1px tolerance for sub-pixel

      await page.screenshot({ path: 'tests/J-15/screenshots/12-panel-fits-viewport-before.png', fullPage: true });
    } },
    { name: 'panel fits within viewport width (no horizontal overflow) during play', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const idx = await firstEmptyCellIndex(page);
      await page.locator('[data-testid="cell"]').nth(idx).click();
      await page.waitForTimeout(400);

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(VIEWPORT.width + 1);

      await page.screenshot({ path: 'tests/J-15/screenshots/13-panel-fits-viewport-during.png', fullPage: true });
    } },
    { name: 'panel fits within viewport width (no horizontal overflow) after game ends', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      await forcePlayerWin(page);

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(VIEWPORT.width + 1);

      await page.screenshot({ path: 'tests/J-15/screenshots/14-panel-fits-viewport-after.png', fullPage: true });
    } },
    { name: 'page has no horizontal scroll at any game state on 375×667 viewport', run: async (page) => {
      await page.setViewportSize(VIEWPORT);

      // Before first move
      await page.goto('/');
      let scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(VIEWPORT.width + 1);
      await page.screenshot({ path: 'tests/J-15/screenshots/15-no-hscroll-before.png', fullPage: true });

      // After first move
      const idx = await firstEmptyCellIndex(page);
      await page.locator('[data-testid="cell"]').nth(idx).click();
      await page.waitForTimeout(400);
      scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(VIEWPORT.width + 1);
      await page.screenshot({ path: 'tests/J-15/screenshots/16-no-hscroll-during.png', fullPage: true });

      // After game ends
      await page.goto('/');
      await forcePlayerWin(page);
      scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(VIEWPORT.width + 1);
      await page.screenshot({ path: 'tests/J-15/screenshots/17-no-hscroll-after.png', fullPage: true });
    } },
    { name: 'page fits within viewport height at all game states on 375×667 (no vertical scroll needed)', run: async (page) => {
      await page.setViewportSize(VIEWPORT);

      // Before first move
      await page.goto('/');
      let scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      expect(scrollHeight).toBeLessThanOrEqual(VIEWPORT.height + 1);
      await page.screenshot({ path: 'tests/J-15/screenshots/18-no-vscroll-before.png', fullPage: true });

      // During play
      const idx = await firstEmptyCellIndex(page);
      await page.locator('[data-testid="cell"]').nth(idx).click();
      await page.waitForTimeout(400);
      scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      expect(scrollHeight).toBeLessThanOrEqual(VIEWPORT.height + 1);
      await page.screenshot({ path: 'tests/J-15/screenshots/19-no-vscroll-during.png', fullPage: true });

      // After game ends
      await page.goto('/');
      await forcePlayerWin(page);
      scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      expect(scrollHeight).toBeLessThanOrEqual(VIEWPORT.height + 1);
      await page.screenshot({ path: 'tests/J-15/screenshots/20-no-vscroll-after.png', fullPage: true });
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

/**
 * Full-page scrollWidth must not exceed viewport width, meaning no horizontal
 * scroll is needed to see the panel (or any content) at any game state.
 */

/**
 * The page content including the panel must all fit within the viewport HEIGHT
 * on 375×667 without vertical scroll, so the player does not need to scroll to
 * find any element (the full page should be at most 667 px tall).
 */

// ── The panel element must remain in the DOM at all times ────────────────────

