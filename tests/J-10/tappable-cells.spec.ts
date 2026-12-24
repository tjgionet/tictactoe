// Contract:
// The app is served at http://127.0.0.1:PORT (via npm start).
//
// Cells are rendered as [data-testid="cell"] elements inside [data-testid="board"].
// Empty cells (data-mark="") have a CSS class or style that produces a visible
// raised or outlined appearance (box-shadow or outline with non-zero
// dimensions, distinguishable from filled cells and from post-game cells).
// A border alone does not count: every cell has a grid border, so it does not
// tell a tappable cell from a played or finished one.
//
// The implementation uses one or both of:
//   - A CSS class "cell--tappable" added to empty cells during active play
//   - Or inherent styling on .cell[data-mark=""] that provides raise/outline
//
// After game-over (data-result attribute on [data-testid="result-announcement"]
// is set to 'win', 'loss', or 'draw') empty cells lose the tappable style.
//
// When a new game starts (clicking [data-testid="new-game"]) empty cells regain
// the tappable style.

import { test, expect } from '@playwright/test';

const CELL = '[data-testid="cell"]';
const BOARD = '[data-testid="board"]';
const NEW_GAME = '[data-testid="new-game"]';
const RESULT = '[data-testid="result-announcement"]';

/** Returns computed border + box-shadow + outline details as a simple string for comparison */
async function getTappableStyle(page: import('@playwright/test').Page, cellLocator: import('@playwright/test').Locator) {
  return cellLocator.evaluate((el: HTMLElement) => {
    const cs = window.getComputedStyle(el);
    return {
      boxShadow: cs.boxShadow,
      border: cs.border,
      borderWidth: cs.borderWidth,
      outline: cs.outline,
      outlineWidth: cs.outlineWidth,
      outlineStyle: cs.outlineStyle,
      className: el.className,
    };
  });
}

/**
 * Check whether the given cell visually appears "tappable" — it must have
 * a box-shadow, an outline, or a distinguishing class. A border alone does not
 * count, since every cell has a grid border whatever its state.
 * Returns true when the tappable affordance is present.
 */
async function hasTappableStyle(page: import('@playwright/test').Page, cellLocator: import('@playwright/test').Locator): Promise<boolean> {
  const style = await getTappableStyle(page, cellLocator);
  // Acceptable signals of tappable affordance:
  // 1. box-shadow is not 'none'
  // 2. an outline is drawn: outline-style is not 'none' and outline-width > 0
  //    (browsers report a 3px "medium" outline-width on every element, even
  //    with no outline, so the width alone does not mean one is drawn)
  // 3. has a CSS class containing 'tappable'
  if (style.boxShadow && style.boxShadow !== 'none') return true;
  if (style.outlineStyle && style.outlineStyle !== 'none' && style.outlineWidth && style.outlineWidth !== '0px') return true;
  if (typeof style.className === 'string' && style.className.includes('tappable')) return true;
  return false;
}

test.describe('J-10: Tappable cell styles', () => {

  test('Criterion 1 – empty cells have a visible raised/outlined style during play [PRD-002-C15]', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector(CELL);

    const cells = page.locator(CELL);
    const count = await cells.count();
    expect(count).toBe(9);

    // All cells start empty; every one must show tappable style
    let tappableCount = 0;
    for (let i = 0; i < count; i++) {
      const cell = cells.nth(i);
      const mark = await cell.getAttribute('data-mark');
      if (mark === '' || mark === null) {
        const tappable = await hasTappableStyle(page, cell);
        if (tappable) tappableCount++;
      }
    }
    await page.screenshot({ path: 'tests/J-10/screenshots/01-initial-empty-cells.png' });
    expect(tappableCount).toBe(9);
  });

  test('after the game ends all cells lose the tappable style [PRD-002-C16]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'Criterion 2 – after game ends all cells lose the tappable style', run: async (page) => {
        await page.goto('/');
        await page.waitForSelector(CELL);

        // Force a quick win for X: fill three cells in first row quickly
        // We click the cells and wait for bot to respond then continue
        // Strategy: click 0, wait for bot, click 1, wait for bot, click 2 → X wins
        // But bot might pick 1 or 2, so we use a deterministic approach:
        // We'll play enough to reach a game-over state.
        // Approach: repeatedly click until result is announced.
        const cells = page.locator(CELL);

        // Helper: click first available empty cell
        async function clickFirstEmpty() {
          const count = await cells.count();
          for (let i = 0; i < count; i++) {
            const cell = cells.nth(i);
            const mark = await cell.getAttribute('data-mark');
            if (mark === '') {
              await cell.click();
              return true;
            }
          }
          return false;
        }

        // Play until game over (result-announcement appears)
        let attempts = 0;
        while (attempts < 10) {
          const result = page.locator(RESULT);
          const resultDataAttr = await result.getAttribute('data-result').catch(() => null);
          if (resultDataAttr && ['win', 'loss', 'draw'].includes(resultDataAttr)) break;
          const resultVisible = await result.isVisible().catch(() => false);
          if (resultVisible) {
            const text = await result.textContent();
            if (text && text.trim().length > 0) break;
          }
          await clickFirstEmpty();
          // Wait for bot move
          await page.waitForTimeout(1300); // past the bot's turn of about 1 s (owner, 2026-12-22)
          attempts++;
        }

        // Confirm game is over
        const result = page.locator(RESULT);
        await expect(result).toBeVisible({ timeout: 3000 });
        await page.screenshot({ path: 'tests/J-10/screenshots/02-game-over-state.png' });

        // Now check every cell: none should have tappable style
        const count = await cells.count();
        let tappableAfterGameOver = 0;
        for (let i = 0; i < count; i++) {
          const cell = cells.nth(i);
          // A cell is considered to show tappable style only if it's empty AND has affordance
          const mark = await cell.getAttribute('data-mark');
          if (mark === '' || mark === null) {
            const tappable = await hasTappableStyle(page, cell);
            if (tappable) tappableAfterGameOver++;
          }
        }

        await page.screenshot({ path: 'tests/J-10/screenshots/03-game-over-no-tappable.png' });
        expect(tappableAfterGameOver).toBe(0);
      } },
      { name: 'Criterion 2 – game-over cells lack the tappable CSS class', run: async (page) => {
        await page.goto('/');
        await page.waitForSelector(CELL);

        const cells = page.locator(CELL);

        async function clickFirstEmpty() {
          const count = await cells.count();
          for (let i = 0; i < count; i++) {
            const cell = cells.nth(i);
            const mark = await cell.getAttribute('data-mark');
            if (mark === '') {
              await cell.click();
              return true;
            }
          }
          return false;
        }

        let attempts = 0;
        while (attempts < 10) {
          const result = page.locator(RESULT);
          const resultVisible = await result.isVisible().catch(() => false);
          if (resultVisible) {
            const text = await result.textContent();
            if (text && text.trim().length > 0) break;
          }
          await clickFirstEmpty();
          await page.waitForTimeout(1300); // past the bot's turn of about 1 s (owner, 2026-12-22)
          attempts++;
        }

        await expect(page.locator(RESULT)).toBeVisible({ timeout: 3000 });
        await page.screenshot({ path: 'tests/J-10/screenshots/09-game-over-class-check.png' });

        // All cells (empty or filled) must not have the tappable class after game over
        const count = await cells.count();
        for (let i = 0; i < count; i++) {
          const cell = cells.nth(i);
          const hasTappableClass = await cell.evaluate((el: HTMLElement) =>
            el.className.includes('tappable')
          );
          expect(hasTappableClass).toBe(false);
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

  test('already-filled cells do not show the tappable style during play [PRD-002-C17]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'Criterion 3 – already-filled cells do not show tappable style during play', run: async (page) => {
        await page.goto('/');
        await page.waitForSelector(CELL);

        const cells = page.locator(CELL);

        // Click first cell (player places X)
        await cells.nth(0).click();
        // Wait for bot to move
        await page.waitForTimeout(400);

        await page.screenshot({ path: 'tests/J-10/screenshots/04-after-first-move.png' });

        const count = await cells.count();
        for (let i = 0; i < count; i++) {
          const cell = cells.nth(i);
          const mark = await cell.getAttribute('data-mark');
          if (mark === 'X' || mark === 'O') {
            // Filled cells must NOT show the tappable style
            // We check that filled cells don't have the tappable class/affordance
            // They should visually look different from empty tappable cells
            const hasTappable = await cell.evaluate((el: HTMLElement) => {
              return el.className.includes('tappable');
            });
            expect(hasTappable).toBe(false);
          }
        }
      } },
      { name: 'Criterion 1+3 combined – tappable style is visually distinct from filled cells', run: async (page) => {
        await page.goto('/');
        await page.waitForSelector(CELL);

        const cells = page.locator(CELL);

        // Capture style of an empty cell before any move
        const emptyStyle = await getTappableStyle(page, cells.nth(0));

        // Click cell 0
        await cells.nth(0).click();
        // Wait for the bot's mark, not a fixed time: since v6 the board is dimmed during the bot's turn (owner, 2026-12-23).
        await expect(page.locator('[data-testid="cell"][data-mark="O"]')).toHaveCount(1, { timeout: 3000 });

        // Now cell 0 is filled with X. The bot has also moved, possibly into the
        // centre, so find a cell that is still empty rather than assuming one.
        let emptyIndex = -1;
        for (let i = 1; i < 9; i++) {
          if ((await cells.nth(i).getAttribute('data-mark')) === '') { emptyIndex = i; break; }
        }
        expect(emptyIndex).toBeGreaterThan(0);
        const filledStyle = await getTappableStyle(page, cells.nth(0));
        const stillEmptyStyle = await getTappableStyle(page, cells.nth(emptyIndex));

        await page.screenshot({ path: 'tests/J-10/screenshots/08-filled-vs-empty-style.png' });

        // The empty cell's tappable affordance must be present
        const emptyIsTappable = await hasTappableStyle(page, cells.nth(emptyIndex));
        expect(emptyIsTappable).toBe(true);

        // The filled cell must NOT have the tappable class
        const filledHasTappableClass = await cells.nth(0).evaluate((el: HTMLElement) =>
          el.className.includes('tappable')
        );
        expect(filledHasTappableClass).toBe(false);

        // Optionally: the visual properties of the empty cell during play should
        // show some affordance (box-shadow, outline or tappable class present)
        const hasAnyAffordance =
          (emptyStyle.boxShadow && emptyStyle.boxShadow !== 'none') ||
          (emptyStyle.outlineStyle && emptyStyle.outlineStyle !== 'none' && emptyStyle.outlineWidth && emptyStyle.outlineWidth !== '0px') ||
          (emptyStyle.className && emptyStyle.className.includes('tappable'));
        expect(hasAnyAffordance).toBeTruthy();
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

  test('Criterion 4 – after rematch (new game) empty cells regain the tappable style [PRD-002-C18]', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector(CELL);

    const cells = page.locator(CELL);

    // Play until game over
    async function clickFirstEmpty() {
      const count = await cells.count();
      for (let i = 0; i < count; i++) {
        const cell = cells.nth(i);
        const mark = await cell.getAttribute('data-mark');
        if (mark === '') {
          await cell.click();
          return true;
        }
      }
      return false;
    }

    let attempts = 0;
    while (attempts < 10) {
      const result = page.locator(RESULT);
      const resultVisible = await result.isVisible().catch(() => false);
      if (resultVisible) {
        const text = await result.textContent();
        if (text && text.trim().length > 0) break;
      }
      await clickFirstEmpty();
      await page.waitForTimeout(1300); // past the bot's turn of about 1 s (owner, 2026-12-22)
      attempts++;
    }

    const result = page.locator(RESULT);
    await expect(result).toBeVisible({ timeout: 3000 });
    await page.screenshot({ path: 'tests/J-10/screenshots/05-before-rematch.png' });

    // Start new game
    await page.locator(NEW_GAME).click();
    await page.waitForTimeout(100);
    await page.screenshot({ path: 'tests/J-10/screenshots/06-after-rematch.png' });

    // All 9 cells should be empty and have tappable style again
    const count = await cells.count();
    expect(count).toBe(9);

    let tappableCount = 0;
    for (let i = 0; i < count; i++) {
      const cell = cells.nth(i);
      const mark = await cell.getAttribute('data-mark');
      expect(mark).toBe('');
      const tappable = await hasTappableStyle(page, cell);
      if (tappable) tappableCount++;
    }

    await page.screenshot({ path: 'tests/J-10/screenshots/07-rematch-all-tappable.png' });
    expect(tappableCount).toBe(9);
  });

});
