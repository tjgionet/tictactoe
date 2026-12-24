// Contract:
// The app is served at the base URL by `npm start`.
// The page renders a 3×3 board: [data-testid="board"] containing 9 [data-testid="cell"] elements.
// The play-again button: [data-testid="new-game"]
// The result announcement: [data-testid="result-announcement"]
// The identity panel: [data-testid="identity-panel"]
// The turn indicator: [data-testid="turn-indicator"]
//
// J-19: Fit the full board and play-again button on a 375×667 px screen without scrolling
// at all game states.
//
// Tests verify that on a 375×667 viewport:
//  - The board (all 9 cells), identity panel, and turn indicator are fully visible
//    before the first move.
//  - All of the above remain visible during play (after some moves).
//  - After a game ends, the board, play-again button, identity panel are all visible
//    without scrolling.
//  - Scrollable dimensions of the page do not exceed viewport dimensions.

import { test, expect } from '@playwright/test';

const VIEWPORT = { width: 375, height: 667 };

/** Returns the page's total scrollable dimensions (scrollWidth, scrollHeight). */
async function getScrollDimensions(page: import('@playwright/test').Page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  }));
}

/** Check a locator is fully within the 375×667 viewport (no scrolling). */
async function expectFullyInViewport(
  locator: import('@playwright/test').Locator,
  viewport: { width: number; height: number },
  label: string,
) {
  const box = await locator.boundingBox();
  expect(box, `${label}: boundingBox must not be null`).not.toBeNull();
  expect(box!.x, `${label}: left edge >= 0`).toBeGreaterThanOrEqual(0);
  expect(box!.y, `${label}: top edge >= 0`).toBeGreaterThanOrEqual(0);
  expect(
    box!.x + box!.width,
    `${label}: right edge <= viewport width`,
  ).toBeLessThanOrEqual(viewport.width + 1); // +1 pixel rounding tolerance
  expect(
    box!.y + box!.height,
    `${label}: bottom edge <= viewport height`,
  ).toBeLessThanOrEqual(viewport.height + 1);
}

/** Reach a finished game state by pinning Math.random=0, then playing moves. */
async function reachGameOver(page: import('@playwright/test').Page) {
  // Math.random = 0 → bot always picks the lowest-index empty cell.
  // With X also picking lowest available:
  // X→0, O→1, X→2, O→3, X→4, O→5, X→6 → X wins via column [0,3,6].
  await page.evaluate(() => { (window as any).Math.random = () => 0; });

  const cells = page.locator('[data-testid="cell"]');

  await cells.nth(0).click(); // X
  await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  await cells.nth(2).click(); // X
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  await cells.nth(4).click(); // X
  await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  await cells.nth(6).click(); // X wins [0,3,6]
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });
}

test.describe('J-19: Fit board and play-again on 375×667 without scrolling', () => {

  test('before the first move the whole board fits a 375×667 screen [PRD-003-C21]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: '1. Before first move: board, identity panel, and turn indicator are fully visible without scrolling', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        // Pin Math.random before navigation so the page script picks it up.
        await page.addInitScript(() => { Math.random = () => 0; });
        await page.goto('/');

        // No scrolling should be needed.
        const dims = await getScrollDimensions(page);
        expect(dims.scrollX, 'page must not be scrolled horizontally').toBe(0);
        expect(dims.scrollY, 'page must not be scrolled vertically').toBe(0);
        expect(
          dims.scrollWidth,
          'page content width must not exceed viewport width',
        ).toBeLessThanOrEqual(VIEWPORT.width + 1);
        expect(
          dims.scrollHeight,
          'page content height must not exceed viewport height',
        ).toBeLessThanOrEqual(VIEWPORT.height + 1);

        // All 9 cells of the board are visible.
        const cells = page.locator('[data-testid="cell"]');
        await expect(cells).toHaveCount(9);
        for (let i = 0; i < 9; i++) {
          await expectFullyInViewport(cells.nth(i), VIEWPORT, `cell ${i}`);
        }

        // Board itself is visible.
        const board = page.locator('[data-testid="board"]');
        await expectFullyInViewport(board, VIEWPORT, 'board');

        // Identity panel is visible.
        const identityPanel = page.locator('[data-testid="identity-panel"]');
        await expectFullyInViewport(identityPanel, VIEWPORT, 'identity-panel');

        // Turn indicator is visible.
        const turnIndicator = page.locator('[data-testid="turn-indicator"]');
        await expectFullyInViewport(turnIndicator, VIEWPORT, 'turn-indicator');

        await page.screenshot({ path: 'tests/J-19/screenshots/01-before-first-move.png', fullPage: false });
      } },
      { name: '5. Horizontal overflow does not exist at any game state', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { Math.random = () => 0; });
        await page.goto('/');

        // Check initial state.
        let dims = await getScrollDimensions(page);
        expect(dims.scrollWidth, 'no horizontal overflow (initial)').toBeLessThanOrEqual(VIEWPORT.width + 1);

        await page.screenshot({ path: 'tests/J-19/screenshots/05a-no-h-overflow-initial.png', fullPage: false });

        // Check during play.
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

        dims = await getScrollDimensions(page);
        expect(dims.scrollWidth, 'no horizontal overflow (during play)').toBeLessThanOrEqual(VIEWPORT.width + 1);

        await page.screenshot({ path: 'tests/J-19/screenshots/05b-no-h-overflow-during-play.png', fullPage: false });

        // Check after game over.
        await cells.nth(2).click();
        await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
        await cells.nth(4).click();
        await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
        await cells.nth(6).click();
        await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });

        dims = await getScrollDimensions(page);
        expect(dims.scrollWidth, 'no horizontal overflow (after game over)').toBeLessThanOrEqual(VIEWPORT.width + 1);

        await page.screenshot({ path: 'tests/J-19/screenshots/05c-no-h-overflow-after-game-over.png', fullPage: false });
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

  test('the identity panel and turn indicator fit a 375×667 screen at every game state [PRD-003-C24]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: '1. Before first move: board, identity panel, and turn indicator are fully visible without scrolling', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        // Pin Math.random before navigation so the page script picks it up.
        await page.addInitScript(() => { Math.random = () => 0; });
        await page.goto('/');

        // No scrolling should be needed.
        const dims = await getScrollDimensions(page);
        expect(dims.scrollX, 'page must not be scrolled horizontally').toBe(0);
        expect(dims.scrollY, 'page must not be scrolled vertically').toBe(0);
        expect(
          dims.scrollWidth,
          'page content width must not exceed viewport width',
        ).toBeLessThanOrEqual(VIEWPORT.width + 1);
        expect(
          dims.scrollHeight,
          'page content height must not exceed viewport height',
        ).toBeLessThanOrEqual(VIEWPORT.height + 1);

        // All 9 cells of the board are visible.
        const cells = page.locator('[data-testid="cell"]');
        await expect(cells).toHaveCount(9);
        for (let i = 0; i < 9; i++) {
          await expectFullyInViewport(cells.nth(i), VIEWPORT, `cell ${i}`);
        }

        // Board itself is visible.
        const board = page.locator('[data-testid="board"]');
        await expectFullyInViewport(board, VIEWPORT, 'board');

        // Identity panel is visible.
        const identityPanel = page.locator('[data-testid="identity-panel"]');
        await expectFullyInViewport(identityPanel, VIEWPORT, 'identity-panel');

        // Turn indicator is visible.
        const turnIndicator = page.locator('[data-testid="turn-indicator"]');
        await expectFullyInViewport(turnIndicator, VIEWPORT, 'turn-indicator');

        await page.screenshot({ path: 'tests/J-19/screenshots/01-before-first-move.png', fullPage: false });
      } },
      { name: '2. During play: board, identity panel, and turn indicator remain fully visible without scrolling', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { Math.random = () => 0; });
        await page.goto('/');

        // Make one player move and wait for the bot to respond.
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click(); // X plays
        // Wait for bot's O move (it picks the next empty cell).
        await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

        // Now mid-game: verify no scrolling needed.
        const dims = await getScrollDimensions(page);
        expect(dims.scrollX, 'no horizontal scroll during play').toBe(0);
        expect(dims.scrollY, 'no vertical scroll during play').toBe(0);
        expect(
          dims.scrollWidth,
          'content width must not exceed viewport width during play',
        ).toBeLessThanOrEqual(VIEWPORT.width + 1);
        expect(
          dims.scrollHeight,
          'content height must not exceed viewport height during play',
        ).toBeLessThanOrEqual(VIEWPORT.height + 1);

        // All 9 cells still fully visible.
        for (let i = 0; i < 9; i++) {
          await expectFullyInViewport(cells.nth(i), VIEWPORT, `cell ${i} during play`);
        }

        // Board is visible.
        const board = page.locator('[data-testid="board"]');
        await expectFullyInViewport(board, VIEWPORT, 'board during play');

        // Identity panel is visible.
        const identityPanel = page.locator('[data-testid="identity-panel"]');
        await expectFullyInViewport(identityPanel, VIEWPORT, 'identity-panel during play');

        // Turn indicator is visible.
        const turnIndicator = page.locator('[data-testid="turn-indicator"]');
        await expectFullyInViewport(turnIndicator, VIEWPORT, 'turn-indicator during play');

        await page.screenshot({ path: 'tests/J-19/screenshots/02-during-play.png', fullPage: false });
      } },
      { name: '4. After game ends: player-identity panel and turn indicator both fully visible without scrolling', run: async (page) => {
        // The turn indicator hides when game is over (per src/main.ts), so we
        // also check the state before the game ends where it must be visible,
        // and verify the identity panel is always visible (both game states).

        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { Math.random = () => 0; });
        await page.goto('/');

        // Check identity panel before game starts.
        const identityPanel = page.locator('[data-testid="identity-panel"]');
        await expectFullyInViewport(identityPanel, VIEWPORT, 'identity-panel (initial)');

        // Check turn indicator before game starts.
        const turnIndicator = page.locator('[data-testid="turn-indicator"]');
        await expectFullyInViewport(turnIndicator, VIEWPORT, 'turn-indicator (initial)');

        await page.screenshot({ path: 'tests/J-19/screenshots/04a-initial-identity-and-turn.png', fullPage: false });

        // Make a move to start the game, check during play.
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

        await expectFullyInViewport(identityPanel, VIEWPORT, 'identity-panel (during play)');
        await expectFullyInViewport(turnIndicator, VIEWPORT, 'turn-indicator (during play)');

        await page.screenshot({ path: 'tests/J-19/screenshots/04b-during-play-identity-and-turn.png', fullPage: false });

        // Now reach game over and check identity panel is still visible.
        // (Turn indicator hides on game over per design; we do not assert it visible then.)
        await cells.nth(2).click();
        await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
        await cells.nth(4).click();
        await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
        await cells.nth(6).click();
        await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });

        // Identity panel must remain visible after game over.
        await expectFullyInViewport(identityPanel, VIEWPORT, 'identity-panel (after game over)');

        await page.screenshot({ path: 'tests/J-19/screenshots/04c-after-game-over-identity.png', fullPage: false });

        // Check no scrolling required.
        const dims = await getScrollDimensions(page);
        expect(dims.scrollX, 'no horizontal scroll (identity check)').toBe(0);
        expect(dims.scrollY, 'no vertical scroll (identity check)').toBe(0);
        expect(dims.scrollHeight, 'content height <= viewport height').toBeLessThanOrEqual(VIEWPORT.height + 1);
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

  test('during play the whole board fits a 375×667 screen [PRD-003-C22]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: '2. During play: board, identity panel, and turn indicator remain fully visible without scrolling', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { Math.random = () => 0; });
        await page.goto('/');

        // Make one player move and wait for the bot to respond.
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click(); // X plays
        // Wait for bot's O move (it picks the next empty cell).
        await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

        // Now mid-game: verify no scrolling needed.
        const dims = await getScrollDimensions(page);
        expect(dims.scrollX, 'no horizontal scroll during play').toBe(0);
        expect(dims.scrollY, 'no vertical scroll during play').toBe(0);
        expect(
          dims.scrollWidth,
          'content width must not exceed viewport width during play',
        ).toBeLessThanOrEqual(VIEWPORT.width + 1);
        expect(
          dims.scrollHeight,
          'content height must not exceed viewport height during play',
        ).toBeLessThanOrEqual(VIEWPORT.height + 1);

        // All 9 cells still fully visible.
        for (let i = 0; i < 9; i++) {
          await expectFullyInViewport(cells.nth(i), VIEWPORT, `cell ${i} during play`);
        }

        // Board is visible.
        const board = page.locator('[data-testid="board"]');
        await expectFullyInViewport(board, VIEWPORT, 'board during play');

        // Identity panel is visible.
        const identityPanel = page.locator('[data-testid="identity-panel"]');
        await expectFullyInViewport(identityPanel, VIEWPORT, 'identity-panel during play');

        // Turn indicator is visible.
        const turnIndicator = page.locator('[data-testid="turn-indicator"]');
        await expectFullyInViewport(turnIndicator, VIEWPORT, 'turn-indicator during play');

        await page.screenshot({ path: 'tests/J-19/screenshots/02-during-play.png', fullPage: false });
      } },
      { name: '5. Horizontal overflow does not exist at any game state', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { Math.random = () => 0; });
        await page.goto('/');

        // Check initial state.
        let dims = await getScrollDimensions(page);
        expect(dims.scrollWidth, 'no horizontal overflow (initial)').toBeLessThanOrEqual(VIEWPORT.width + 1);

        await page.screenshot({ path: 'tests/J-19/screenshots/05a-no-h-overflow-initial.png', fullPage: false });

        // Check during play.
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

        dims = await getScrollDimensions(page);
        expect(dims.scrollWidth, 'no horizontal overflow (during play)').toBeLessThanOrEqual(VIEWPORT.width + 1);

        await page.screenshot({ path: 'tests/J-19/screenshots/05b-no-h-overflow-during-play.png', fullPage: false });

        // Check after game over.
        await cells.nth(2).click();
        await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
        await cells.nth(4).click();
        await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
        await cells.nth(6).click();
        await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });

        dims = await getScrollDimensions(page);
        expect(dims.scrollWidth, 'no horizontal overflow (after game over)').toBeLessThanOrEqual(VIEWPORT.width + 1);

        await page.screenshot({ path: 'tests/J-19/screenshots/05c-no-h-overflow-after-game-over.png', fullPage: false });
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

  test('3. After game ends: board, play-again button, and identity panel are all visible without scrolling [PRD-003-C23]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.goto('/');

    await reachGameOver(page);

    // No scrolling needed.
    const dims = await getScrollDimensions(page);
    expect(dims.scrollX, 'no horizontal scroll after game over').toBe(0);
    expect(dims.scrollY, 'no vertical scroll after game over').toBe(0);
    expect(
      dims.scrollWidth,
      'content width must not exceed viewport width after game over',
    ).toBeLessThanOrEqual(VIEWPORT.width + 1);
    expect(
      dims.scrollHeight,
      'content height must not exceed viewport height after game over',
    ).toBeLessThanOrEqual(VIEWPORT.height + 1);

    // All 9 cells still fully visible after game over.
    const cells = page.locator('[data-testid="cell"]');
    for (let i = 0; i < 9; i++) {
      await expectFullyInViewport(cells.nth(i), VIEWPORT, `cell ${i} after game over`);
    }

    // Board is visible.
    const board = page.locator('[data-testid="board"]');
    await expectFullyInViewport(board, VIEWPORT, 'board after game over');

    // Play-again button is visible.
    const newGameBtn = page.locator('[data-testid="new-game"]');
    await expect(newGameBtn).toBeVisible();
    await expectFullyInViewport(newGameBtn, VIEWPORT, 'play-again button after game over');

    // Identity panel is visible.
    const identityPanel = page.locator('[data-testid="identity-panel"]');
    await expectFullyInViewport(identityPanel, VIEWPORT, 'identity-panel after game over');

    await page.screenshot({ path: 'tests/J-19/screenshots/03-after-game-over.png', fullPage: false });
  });

});
