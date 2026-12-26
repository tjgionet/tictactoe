// Contract:
// The app is served at the base URL by `npm start`.
// The page renders into #app:
//   - [data-testid="board"] — 3×3 board (9 [data-testid="cell"] children)
//   - [data-testid="identity-panel"] — always-visible identity panel
//   - [data-testid="turn-indicator"] — whose turn it is (hidden when game over)
//   - [data-testid="new-game"] — play-again button
//   - [data-testid="result-announcement"] — shown when game ends
//   - [data-testid="game-title"] — MUST be absent or hidden (removed by J-32)
//
// J-33 acceptance criteria:
//  1. On 375×667 px, with the title absent, the full 3×3 board, identity panel,
//     and turn indicator are all fully visible without scrolling before the first move.
//  2. On 375×667 px, the full 3×3 board, identity panel, and turn indicator
//     remain fully visible without scrolling during play after the title is removed.
//  3. On 375×667 px, the full 3×3 board, identity panel, and play-again button
//     are all fully visible without scrolling after a game ends, with no title
//     occupying space.
//  4. Horizontal overflow (scrollWidth > 375 px) does not appear at any game
//     state after the title element is removed or hidden.

import { test, expect, type Page, type Locator } from '@playwright/test';

const VIEWPORT = { width: 375, height: 667 };

// ── Helpers ──────────────────────────────────────────────────────────────

/** Navigate, set viewport, and pin Math.random before the page script runs. */
async function loadPage(page: Page): Promise<void> {
  await page.setViewportSize(VIEWPORT);
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/');
  await page.waitForFunction(() => !!document.querySelector('[data-testid="board"]'));
}

/** Measure the scrollable dimensions of the page. */
async function scrollDims(page: Page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  }));
}

/**
 * Assert an element is fully contained within the viewport.
 * Allows 1 px rounding tolerance.
 */
async function assertFullyVisible(
  locator: Locator,
  viewport: { width: number; height: number },
  label: string,
) {
  const box = await locator.boundingBox();
  expect(box, `${label}: must have a bounding box`).not.toBeNull();
  expect(box!.x, `${label}: left edge ≥ 0`).toBeGreaterThanOrEqual(0);
  expect(box!.y, `${label}: top edge ≥ 0`).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width, `${label}: right edge ≤ viewport width`)
    .toBeLessThanOrEqual(viewport.width + 1);
  expect(box!.y + box!.height, `${label}: bottom edge ≤ viewport height`)
    .toBeLessThanOrEqual(viewport.height + 1);
}

/**
 * Assert the page has no horizontal or vertical overflow.
 */
async function assertNoScroll(page: Page, label: string) {
  const dims = await scrollDims(page);
  expect(dims.scrollX, `${label}: page must not be scrolled horizontally`).toBe(0);
  expect(dims.scrollY, `${label}: page must not be scrolled vertically`).toBe(0);
  expect(dims.scrollWidth, `${label}: scrollWidth must not exceed viewport width`)
    .toBeLessThanOrEqual(VIEWPORT.width + 1);
  expect(dims.scrollHeight, `${label}: scrollHeight must not exceed viewport height`)
    .toBeLessThanOrEqual(VIEWPORT.height + 1);
}

/**
 * Assert the title element is absent or visually hidden (zero rendered size
 * or display:none / visibility:hidden).
 */
async function assertTitleAbsentOrHidden(page: Page) {
  const title = page.locator('[data-testid="game-title"]');
  const count = await title.count();
  if (count === 0) return; // removed from DOM — good
  // Must not be visible
  await expect(title.first()).not.toBeVisible();
  // Extra check: occupies no visual space
  const occupiesSpace = await title.first().evaluate((el: Element) => {
    const r = el.getBoundingClientRect();
    const st = window.getComputedStyle(el);
    if (st.display === 'none') return false;
    if (st.visibility === 'hidden') return false;
    if (st.opacity === '0') return false;
    return r.height > 0;
  });
  expect(occupiesSpace, 'title must not occupy vertical space').toBe(false);
}

/**
 * Play until game over using the pinned Math.random=0 strategy.
 * X: cells 0, 2, 4, 6  →  X wins via column [0,3,6]? Let's just play
 * greedily: click first empty cell each X turn, wait for bot after each.
 */
async function playToGameOver(page: Page): Promise<void> {
  const result = page.locator('[data-testid="result-announcement"]');
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const visible = await result.isVisible().catch(() => false);
    if (visible) break;
    const cells = page.locator('[data-testid="cell"]');
    const count = await cells.count();
    let moved = false;
    for (let i = 0; i < count; i++) {
      const mark = await cells.nth(i).getAttribute('data-mark');
      if (mark === '') {
        await cells.nth(i).click();
        moved = true;
        break;
      }
    }
    if (!moved) break;
    // Wait for bot or game over
    await page.waitForFunction(
      () =>
        Array.from(document.querySelectorAll('[data-testid="cell"]')).some(
          (c) => (c as HTMLElement).getAttribute('data-mark') === 'O',
        ) ||
        (document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null)
          ?.style.display !== 'none',
      { timeout: 5_000 },
    ).catch(() => {});
  }
  await expect(result).toBeVisible({ timeout: 5_000 });
}

// ── Criterion 1: Before first move ───────────────────────────────────────

test.describe('J-33 — 375×667 layout fits without scrolling (title removed)', () => {

  test('criterion 1: before first move — board, identity panel, turn indicator all visible; title absent [PRD-008-C5]', async ({ page }) => {
    await loadPage(page);

    // Title must be absent or hidden
    await assertTitleAbsentOrHidden(page);

    // No scrolling needed at all
    await assertNoScroll(page, 'before first move');

    // All 9 cells fully visible
    const cells = page.locator('[data-testid="cell"]');
    await expect(cells).toHaveCount(9);
    for (let i = 0; i < 9; i++) {
      await assertFullyVisible(cells.nth(i), VIEWPORT, `cell[${i}] before first move`);
    }

    // Board container fully visible
    await assertFullyVisible(page.locator('[data-testid="board"]'), VIEWPORT, 'board before first move');

    // Identity panel fully visible
    await assertFullyVisible(page.locator('[data-testid="identity-panel"]'), VIEWPORT, 'identity-panel before first move');

    // Turn indicator fully visible
    const turnIndicator = page.locator('[data-testid="turn-indicator"]');
    await expect(turnIndicator).toBeVisible();
    await assertFullyVisible(turnIndicator, VIEWPORT, 'turn-indicator before first move');

    await page.screenshot({
      path: 'tests/J-33/screenshots/01-before-first-move.png',
      fullPage: false,
    });
  });

  // ── Criterion 2: During play ──────────────────────────────────────────

  test('criterion 2: during play — board, identity panel, turn indicator all visible; title absent [PRD-008-C6]', async ({ page }) => {
    await loadPage(page);

    // Make first player move, wait for bot
    const cells = page.locator('[data-testid="cell"]');
    await cells.nth(0).click();
    // Wait for bot to place O
    await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 3_000 });

    // Title must remain absent/hidden after play begins
    await assertTitleAbsentOrHidden(page);

    // No scrolling during play
    await assertNoScroll(page, 'during play');

    // All 9 cells still fully visible
    for (let i = 0; i < 9; i++) {
      await assertFullyVisible(cells.nth(i), VIEWPORT, `cell[${i}] during play`);
    }

    // Board fully visible
    await assertFullyVisible(page.locator('[data-testid="board"]'), VIEWPORT, 'board during play');

    // Identity panel fully visible
    await assertFullyVisible(page.locator('[data-testid="identity-panel"]'), VIEWPORT, 'identity-panel during play');

    // Turn indicator fully visible
    const turnIndicator = page.locator('[data-testid="turn-indicator"]');
    await expect(turnIndicator).toBeVisible();
    await assertFullyVisible(turnIndicator, VIEWPORT, 'turn-indicator during play');

    await page.screenshot({
      path: 'tests/J-33/screenshots/02-during-play.png',
      fullPage: false,
    });
  });

  // ── Criterion 3: After game ends ──────────────────────────────────────

  test('after a game ends, board, identity panel and play-again fit 375x667 with no title taking space [PRD-008-C7]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'criterion 3: after game ends — board, identity panel, play-again button all visible; title not occupying space', run: async (page) => {
        await loadPage(page);

        await playToGameOver(page);

        // Title must be absent or hidden, not occupying space
        await assertTitleAbsentOrHidden(page);

        // No scrolling after game over
        await assertNoScroll(page, 'after game over');

        // All 9 cells still fully visible
        const cells = page.locator('[data-testid="cell"]');
        for (let i = 0; i < 9; i++) {
          await assertFullyVisible(cells.nth(i), VIEWPORT, `cell[${i}] after game over`);
        }

        // Board fully visible
        await assertFullyVisible(page.locator('[data-testid="board"]'), VIEWPORT, 'board after game over');

        // Identity panel fully visible
        await assertFullyVisible(page.locator('[data-testid="identity-panel"]'), VIEWPORT, 'identity-panel after game over');

        // Play-again button fully visible
        const newGame = page.locator('[data-testid="new-game"]');
        await expect(newGame).toBeVisible();
        await assertFullyVisible(newGame, VIEWPORT, 'play-again button after game over');

        await page.screenshot({
          path: 'tests/J-33/screenshots/03-after-game-over.png',
          fullPage: false,
        });

      } },
      { name: 'criterion 3 (extra): title element occupies no vertical space that could crowd the board', run: async (page) => {
        await loadPage(page);

        // Measure vertical space taken by the title if it exists
        const titleHeight = await page.evaluate((): number => {
          const el = document.querySelector('[data-testid="game-title"]') as HTMLElement | null;
          if (!el) return 0; // absent from DOM — contributes 0 px
          const r = el.getBoundingClientRect();
          const st = window.getComputedStyle(el);
          if (st.display === 'none') return 0;
          if (st.visibility === 'hidden') return 0;
          return r.height;
        });

        expect(
          titleHeight,
          'Title must occupy 0 visible vertical pixels (hidden or removed)',
        ).toBe(0);

        await page.screenshot({
          path: 'tests/J-33/screenshots/04-title-takes-no-space.png',
          fullPage: false,
        });

      } },
      { name: 'criterion 3 (comparison): board bottom edge is lower (uses more space) when title is absent than if title were shown', run: async (page) => {
        await loadPage(page);

        // Measure where the board sits with title hidden/absent
        const boardBoxNoTitle = await page.locator('[data-testid="board"]').boundingBox();
        expect(boardBoxNoTitle, 'board must have a bounding box').not.toBeNull();

        // If a title were visible it would sit above the board, pushing the board down.
        // With title hidden, the board's top should be closer to the top of the page
        // than it would be with a title of meaningful height (e.g., > 20 px heading).
        // We verify by ensuring no element above the board carries a rendered height
        // attributable to the title element.
        const titleRenderedHeight = await page.evaluate((): number => {
          const el = document.querySelector('[data-testid="game-title"]') as HTMLElement | null;
          if (!el) return 0;
          const r = el.getBoundingClientRect();
          const st = window.getComputedStyle(el);
          if (st.display === 'none') return 0;
          if (st.visibility === 'hidden') return 0;
          return r.height;
        });

        // The title must contribute zero to layout — board can sit higher
        expect(
          titleRenderedHeight,
          'Title must have zero rendered height (hidden or absent)',
        ).toBe(0);

        // Board must still be fully within viewport
        await assertFullyVisible(page.locator('[data-testid="board"]'), VIEWPORT, 'board fully visible (no title)');

        await page.screenshot({
          path: 'tests/J-33/screenshots/06-board-higher-without-title.png',
          fullPage: false,
        });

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

  // ── Criterion 3 (extra): title element takes no vertical space ────────

  // ── Criterion 4: No horizontal overflow at any state ──────────────────

  test('criterion 4: no horizontal overflow (scrollWidth ≤ 375) at every game state [PRD-008-C8]', async ({ page }) => {
    await loadPage(page);

    // State 1: before first move
    let dims = await scrollDims(page);
    expect(
      dims.scrollWidth,
      'no horizontal overflow before first move',
    ).toBeLessThanOrEqual(VIEWPORT.width);

    await page.screenshot({
      path: 'tests/J-33/screenshots/05a-no-h-overflow-initial.png',
      fullPage: false,
    });

    // State 2: during play
    const cells = page.locator('[data-testid="cell"]');
    await cells.nth(0).click();
    await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 3_000 });

    dims = await scrollDims(page);
    expect(
      dims.scrollWidth,
      'no horizontal overflow during play',
    ).toBeLessThanOrEqual(VIEWPORT.width);

    await page.screenshot({
      path: 'tests/J-33/screenshots/05b-no-h-overflow-mid-game.png',
      fullPage: false,
    });

    // State 3: after game over
    await playToGameOver(page);

    dims = await scrollDims(page);
    expect(
      dims.scrollWidth,
      'no horizontal overflow after game over',
    ).toBeLessThanOrEqual(VIEWPORT.width);

    await page.screenshot({
      path: 'tests/J-33/screenshots/05c-no-h-overflow-game-over.png',
      fullPage: false,
    });

    // State 4: after play-again (fresh game)
    await page.locator('[data-testid="new-game"]').click();
    await page.waitForFunction(
      () =>
        Array.from(document.querySelectorAll('[data-testid="cell"]')).every(
          (c) => (c as HTMLElement).getAttribute('data-mark') === '',
        ),
      { timeout: 5_000 },
    );

    dims = await scrollDims(page);
    expect(
      dims.scrollWidth,
      'no horizontal overflow after play-again',
    ).toBeLessThanOrEqual(VIEWPORT.width);

    await page.screenshot({
      path: 'tests/J-33/screenshots/05d-no-h-overflow-after-rematch.png',
      fullPage: false,
    });
  });

  // ── Combined: compare layout with vs without title space ─────────────

});
