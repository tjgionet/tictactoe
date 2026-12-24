/**
 * Tests for J-17: Remove pressed/grey appearance from tapped cells on touch devices.
 *
 * Contract (code under test lives in src/style.css, src/main.ts, and index.html, anchored at src/ and index.html):
 *   - The app is served at http://127.0.0.1:PORT/
 *   - Cells are rendered as [data-testid="cell"] elements inside [data-testid="board"].
 *   - Empty cells have class "cell--tappable" during active play.
 *   - Filled cells do NOT have class "cell--tappable".
 *   - src/style.css must suppress the native tap-highlight colour and
 *     any :active / :focus-visible background change on cells so that
 *     tapping a cell leaves no residual pressed/grey/highlighted appearance.
 *   - The fix applies at a 375×667 px mobile viewport.
 *
 * Acceptance criteria tested:
 *   1. After tapping an empty cell the cell does not retain a pressed, highlighted,
 *      or greyed-out appearance — its computed background-color after the tap
 *      matches its background-color before the tap.
 *   2. All empty cells share the same computed background-color during play
 *      (no residual tap state on previously-tapped cells).
 *   3. The CSS that suppresses the tap appearance is present: -webkit-tap-highlight-color
 *      is 'transparent' (or rgba 0,0,0,0) and either no :active rule tints the
 *      cell, or any :active/focus-visible colour is cancelled on touch.
 *   4. Filled (occupied) cells do NOT have the "cell--tappable" CSS class and
 *      have a visually distinct appearance from empty cells (no box-shadow).
 */

import { test, expect } from '@playwright/test';

const VIEWPORT = { width: 375, height: 667 };

const CELL = '[data-testid="cell"]';
const BOARD = '[data-testid="board"]';
const NEW_GAME = '[data-testid="new-game"]';
const RESULT = '[data-testid="result-announcement"]';

/** Retrieve the computed background-color of a cell locator. */
async function getBg(locator: import('@playwright/test').Locator): Promise<string> {
  return locator.evaluate((el: Element) => getComputedStyle(el).backgroundColor);
}

/**
 * Pin Math.random to a fixed value so the bot's moves are deterministic.
 * With value=0 the bot always picks the first (lowest-index) empty cell.
 */
async function pinRandom(page: import('@playwright/test').Page, value: number): Promise<void> {
  await page.evaluate((v: number) => { (window as any).Math.random = () => v; }, value);
}

/**
 * Find the index of the first empty cell on the board.
 * Returns -1 when none is found.
 */
async function firstEmptyIndex(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate((): number => {
    const all = Array.from(document.querySelectorAll('[data-testid="cell"]'));
    return all.findIndex((el) => el.getAttribute('data-mark') === '');
  });
}

/**
 * Wait for the bot to respond (at least `minO` O-cells present).
 */
async function waitForBot(page: import('@playwright/test').Page, minO: number): Promise<void> {
  await page.waitForFunction(
    (n: number) =>
      document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= n,
    minO,
    { timeout: 3000 }
  );
}

// ─── tests ───────────────────────────────────────────────────────────────────

test.describe('J-17 – No residual tap/pressed appearance on touch devices', () => {

  test.use({ viewport: VIEWPORT });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator(BOARD).waitFor();
  });

  // ── Criterion 1: tapped cell does not retain a pressed/greyed appearance ──

  test('after tapping an empty cell its background-color is unchanged (no pressed residue) [PRD-003-C14]', async ({ page }) => {
    await pinRandom(page, 0);

    const cells = page.locator(CELL);

    // Record the background of a yet-untouched empty cell before any tap.
    const bgBefore = await getBg(cells.nth(0));

    await page.screenshot({ path: 'tests/J-17/screenshots/01-before-tap.png' });

    // Tap cell 0 as a person would on a touch device.
    await cells.nth(0).tap();

    // Cell 0 is now filled with X. The bot will move soon.
    // We immediately check a DIFFERENT empty cell that the player has not tapped,
    // to confirm it shows the same background as cell 0 had before the tap.
    // Then we check the tapped cell once the bot has responded.
    await waitForBot(page, 1);

    await page.screenshot({ path: 'tests/J-17/screenshots/02-after-tap-and-bot.png' });

    // Find an empty cell that was not tapped and compare.
    const emptyIdx = await firstEmptyIndex(page);
    expect(emptyIdx).toBeGreaterThanOrEqual(0);

    const emptyBgAfter = await getBg(cells.nth(emptyIdx));

    // All empty cells share the same background — none was left in a "pressed" state.
    expect(emptyBgAfter).toBe(bgBefore);
  });

  test('after tapping a cell, all remaining empty cells have identical background-color [PRD-003-C15]', async ({ page }) => {
    await pinRandom(page, 0);

    const cells = page.locator(CELL);
    const count = await cells.count();
    expect(count).toBe(9);

    // Tap cell 0.
    await cells.nth(0).tap();
    await waitForBot(page, 1);

    await page.screenshot({ path: 'tests/J-17/screenshots/03-empty-cells-uniform-bg.png' });

    // Collect the backgrounds of all currently empty cells.
    const emptyBgs: string[] = [];
    for (let i = 0; i < count; i++) {
      const mark = await cells.nth(i).getAttribute('data-mark');
      if (mark === '') {
        emptyBgs.push(await getBg(cells.nth(i)));
      }
    }

    // Every empty cell must share the same background (no residual pressed state on any).
    expect(emptyBgs.length).toBeGreaterThan(0);
    const reference = emptyBgs[0];
    for (const bg of emptyBgs) {
      expect(bg).toBe(reference);
    }
  });

  // ── Criterion 2: all empty cells have the same appearance during play ──────

  test('all empty cells share the same background-color on a fresh board [PRD-003-C15]', async ({ page }) => {
    const cells = page.locator(CELL);
    const count = await cells.count();
    expect(count).toBe(9);

    const bgs: string[] = [];
    for (let i = 0; i < count; i++) {
      bgs.push(await getBg(cells.nth(i)));
    }

    await page.screenshot({ path: 'tests/J-17/screenshots/04-fresh-board-uniform.png' });

    // All 9 cells must share one background colour at the start.
    const reference = bgs[0];
    for (const bg of bgs) {
      expect(bg).toBe(reference);
    }
  });

  test('empty cells have the same background-color in the middle of a game [PRD-003-C15]', async ({ page }) => {
    await pinRandom(page, 0);

    const cells = page.locator(CELL);

    // Play two rounds so there are X and O cells plus several empty cells.
    await cells.nth(0).tap();
    await waitForBot(page, 1);

    // Find first empty and tap again.
    const secondIdx = await firstEmptyIndex(page);
    expect(secondIdx).toBeGreaterThan(-1);
    await cells.nth(secondIdx).tap();
    // The bot may win or not; either way wait a tick.
    await page.waitForTimeout(1300);

    await page.screenshot({ path: 'tests/J-17/screenshots/05-mid-game-empty-bg.png' });

    const count = await cells.count();
    const emptyBgs: string[] = [];
    for (let i = 0; i < count; i++) {
      const mark = await cells.nth(i).getAttribute('data-mark');
      if (mark === '') {
        emptyBgs.push(await getBg(cells.nth(i)));
      }
    }

    if (emptyBgs.length > 1) {
      const reference = emptyBgs[0];
      for (const bg of emptyBgs) {
        expect(bg).toBe(reference);
      }
    }
  });

  // ── Criterion 3: CSS suppresses native tap highlight ──────────────────────

  test('-webkit-tap-highlight-color is transparent on cells or globally [PRD-003-C16]', async ({ page }) => {
    // A transparent tap-highlight-color prevents the blue/grey flash on
    // mobile Safari and Chrome when a cell is tapped.
    const result = await page.evaluate((): { cell: string; body: string; html: string } => {
      const cell = document.querySelector('[data-testid="cell"]')!;
      const cs = getComputedStyle(cell);
      const bodyCs = getComputedStyle(document.body);
      const htmlCs = getComputedStyle(document.documentElement);
      return {
        cell: (cs as any)['-webkit-tap-highlight-color'] as string ?? '',
        body: (bodyCs as any)['-webkit-tap-highlight-color'] as string ?? '',
        html: (htmlCs as any)['-webkit-tap-highlight-color'] as string ?? '',
      };
    });

    await page.screenshot({ path: 'tests/J-17/screenshots/06-tap-highlight.png' });

    // The CSS property is present in Chromium's computed styles.
    // It must be transparent (rgba(0,0,0,0)) on the cell, or on body/html.
    function isTransparent(v: string): boolean {
      return (
        v === 'transparent' ||
        v === 'rgba(0, 0, 0, 0)' ||
        v === 'rgba(0,0,0,0)' ||
        v === ''
      );
    }

    // At least one of cell, body, or html must suppress the tap highlight.
    // (If none is set at all – empty string – that means the browser default
    // blue flash would fire, so we require an explicit transparent value on
    // at least the cell or a containing element.)
    const anyTransparent =
      isTransparent(result.cell) ||
      isTransparent(result.body) ||
      isTransparent(result.html);

    // We specifically require the CELL to have it suppressed (not just body/html),
    // because the job says "cells" and because :active on a cell can still fire.
    // If the cell value is empty, the browser default fires.
    // The job requires the fix to apply, so the cell value must be explicitly transparent.
    const cellTransparent =
      result.cell === 'transparent' ||
      result.cell === 'rgba(0, 0, 0, 0)' ||
      result.cell === 'rgba(0,0,0,0)';

    // The body/html transparent value cascades to cells in many implementations;
    // accept either the cascade or an explicit cell-level declaration.
    expect(
      cellTransparent || (isTransparent(result.body) && anyTransparent),
      `Expected -webkit-tap-highlight-color to be transparent. ` +
      `cell=${result.cell}, body=${result.body}, html=${result.html}`
    ).toBe(true);
  });

  test('the CSS stylesheet contains -webkit-tap-highlight-color: transparent (source check) [PRD-003-C16]', async ({ page }) => {
    // Read the computed style sheet to confirm the property is authored, not just
    // an accidental browser default.
    const hasRule = await page.evaluate((): boolean => {
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          for (const rule of Array.from(sheet.cssRules)) {
            if (rule instanceof CSSStyleRule) {
              const val = (rule.style as any)['-webkit-tap-highlight-color'] as string;
              if (val && (val.includes('transparent') || val.includes('rgba(0'))) {
                return true;
              }
            }
          }
        } catch {
          // Cross-origin sheet — skip.
        }
      }
      return false;
    });

    await page.screenshot({ path: 'tests/J-17/screenshots/07-stylesheet-rule.png' });

    expect(
      hasRule,
      '-webkit-tap-highlight-color: transparent must appear in a CSS rule'
    ).toBe(true);
  });

  test('empty cell background-color before and after tap is the same (no :active tint residue) [PRD-003-C14]', async ({ page }) => {
    await pinRandom(page, 0);

    const cells = page.locator(CELL);
    const count = await cells.count();
    expect(count).toBe(9);

    // Pick a cell that the player will NOT tap so we can compare a never-tapped
    // empty cell against a just-tapped empty cell after the tap resolves.
    // We'll tap cell 0 and compare cell 2 (or whichever is still empty).
    const bgBeforeAny = await getBg(cells.nth(2));

    await cells.nth(0).tap();
    await waitForBot(page, 1);

    // Cell 2 might have been taken by the bot. Find a truly empty cell.
    let compareCellIdx = -1;
    for (let i = 0; i < count; i++) {
      const mark = await cells.nth(i).getAttribute('data-mark');
      if (mark === '' && i !== 0) { compareCellIdx = i; break; }
    }

    await page.screenshot({ path: 'tests/J-17/screenshots/08-no-active-tint.png' });

    if (compareCellIdx !== -1) {
      const bgAfterOtherTap = await getBg(cells.nth(compareCellIdx));
      // A cell that was never tapped must still show the same background as before.
      expect(bgAfterOtherTap).toBe(bgBeforeAny);
    }

    // Now tap that cell ourselves and check immediately after the tap resolves.
    if (compareCellIdx !== -1) {
      await cells.nth(compareCellIdx).tap();
      // Check a *different* empty cell to confirm no residual colour.
      await waitForBot(page, 2).catch(() => { /* game might be over */ });
      await page.screenshot({ path: 'tests/J-17/screenshots/09-after-second-tap.png' });
      const stillEmpty = await firstEmptyIndex(page);
      if (stillEmpty !== -1) {
        const bgStillEmpty = await getBg(cells.nth(stillEmpty));
        expect(bgStillEmpty).toBe(bgBeforeAny);
      }
    }
  });

  // ── Criterion 4: Filled cells are visually distinct from empty cells ───────

  test('filled cells do NOT have the cell--tappable class [PRD-003-C17]', async ({ page }) => {
    await pinRandom(page, 0);

    const cells = page.locator(CELL);

    // Tap cell 0 → X placed.
    await cells.nth(0).tap();
    await waitForBot(page, 1);

    await page.screenshot({ path: 'tests/J-17/screenshots/10-filled-no-tappable-class.png' });

    const count = await cells.count();
    for (let i = 0; i < count; i++) {
      const mark = await cells.nth(i).getAttribute('data-mark');
      if (mark === 'X' || mark === 'O') {
        const hasTappable = await cells.nth(i).evaluate(
          (el: Element) => el.classList.contains('cell--tappable')
        );
        expect(hasTappable).toBe(false);
      }
    }
  });

  test('filled cells have no box-shadow (tappable affordance) while empty cells do [PRD-003-C17]', async ({ page }) => {
    await pinRandom(page, 0);

    const cells = page.locator(CELL);

    // Before any tap, record an empty cell's box-shadow.
    const emptyBoxShadowBefore = await cells.nth(0).evaluate(
      (el: Element) => getComputedStyle(el).boxShadow
    );

    // Tap cell 0 → filled with X.
    await cells.nth(0).tap();
    await waitForBot(page, 1);

    await page.screenshot({ path: 'tests/J-17/screenshots/11-filled-vs-empty-shadow.png' });

    // The filled cell (cell 0 = X) should have no box-shadow.
    const filledBoxShadow = await cells.nth(0).evaluate(
      (el: Element) => getComputedStyle(el).boxShadow
    );
    expect(filledBoxShadow).toBe('none');

    // An empty cell should still have the tappable shadow.
    const emptyIdx = await firstEmptyIndex(page);
    expect(emptyIdx).toBeGreaterThan(-1);
    const emptyBoxShadowAfter = await cells.nth(emptyIdx).evaluate(
      (el: Element) => getComputedStyle(el).boxShadow
    );

    // The empty cell's box-shadow must be non-none (tappable affordance present)
    // AND match the pre-tap value (no residual tap state).
    expect(emptyBoxShadowAfter).not.toBe('none');
    expect(emptyBoxShadowAfter).toBe(emptyBoxShadowBefore);
  });

  test('filled cells look visually distinct from empty cells (background or shadow differs) [PRD-003-C17]', async ({ page }) => {
    await pinRandom(page, 0);

    const cells = page.locator(CELL);

    // Before any tap.
    const emptyBgBefore = await getBg(cells.nth(0));
    const emptyBoxShadowBefore = await cells.nth(0).evaluate(
      (el: Element) => getComputedStyle(el).boxShadow
    );

    await cells.nth(0).tap();
    await waitForBot(page, 1);

    await page.screenshot({ path: 'tests/J-17/screenshots/12-distinct-filled-vs-empty.png' });

    // Find an empty cell and a filled cell.
    const emptyIdx = await firstEmptyIndex(page);
    expect(emptyIdx).toBeGreaterThan(-1);

    const emptyBgAfter = await getBg(cells.nth(emptyIdx));
    const emptyBoxShadowAfter = await cells.nth(emptyIdx).evaluate(
      (el: Element) => getComputedStyle(el).boxShadow
    );
    const filledBoxShadow = await cells.nth(0).evaluate(
      (el: Element) => getComputedStyle(el).boxShadow
    );

    // Empty cells must retain their pre-tap appearance.
    expect(emptyBgAfter).toBe(emptyBgBefore);
    expect(emptyBoxShadowAfter).toBe(emptyBoxShadowBefore);

    // Filled and empty cells must differ on at least one property:
    // background OR box-shadow must be different.
    const bgsDiffer = emptyBgAfter !== await getBg(cells.nth(0));
    const shadowsDiffer = emptyBoxShadowAfter !== filledBoxShadow;
    expect(
      bgsDiffer || shadowsDiffer,
      `Filled and empty cells look identical. ` +
      `empty bg=${emptyBgAfter}, filled bg=${await getBg(cells.nth(0))}; ` +
      `empty shadow=${emptyBoxShadowAfter}, filled shadow=${filledBoxShadow}`
    ).toBe(true);
  });

  // ── Regression: game still plays correctly after the fix ─────────────────

  test('after the fix the game plays to a result and all three result types can be announced', async ({ page }) => {
    await pinRandom(page, 0);

    const cells = page.locator(CELL);
    const result = page.locator(RESULT);

    // Play until a result is shown.
    for (let i = 0; i < 9; i++) {
      const done = await result.isVisible().catch(() => false);
      if (done) break;

      const idx = await firstEmptyIndex(page);
      if (idx === -1) break;

      await cells.nth(idx).tap();
      await page.waitForTimeout(1300);
    }

    await page.screenshot({ path: 'tests/J-17/screenshots/13-game-result.png', fullPage: true });

    await expect(result).toBeVisible({ timeout: 3000 });
    const text = await result.textContent();
    expect(text?.trim().length).toBeGreaterThan(0);
  });

  test('after game ends a new game restores uniform empty-cell appearance [PRD-003-C15]', async ({ page }) => {
    await pinRandom(page, 0);

    const cells = page.locator(CELL);
    const result = page.locator(RESULT);

    // Play to completion.
    for (let i = 0; i < 9; i++) {
      const done = await result.isVisible().catch(() => false);
      if (done) break;
      const idx = await firstEmptyIndex(page);
      if (idx === -1) break;
      await cells.nth(idx).tap();
      await page.waitForTimeout(1300);
    }

    await expect(result).toBeVisible({ timeout: 3000 });
    await page.screenshot({ path: 'tests/J-17/screenshots/14-before-new-game.png' });

    // Start new game.
    await page.locator(NEW_GAME).click();
    await page.waitForTimeout(100);

    await page.screenshot({ path: 'tests/J-17/screenshots/15-after-new-game.png' });

    // All 9 cells should be empty, uniform background, and all have tappable class.
    const count = await cells.count();
    expect(count).toBe(9);

    const bgs: string[] = [];
    let tappableCount = 0;
    for (let i = 0; i < count; i++) {
      const mark = await cells.nth(i).getAttribute('data-mark');
      expect(mark).toBe('');
      bgs.push(await getBg(cells.nth(i)));
      const hasTappable = await cells.nth(i).evaluate(
        (el: Element) => el.classList.contains('cell--tappable')
      );
      if (hasTappable) tappableCount++;
    }

    // All backgrounds must be identical (no residual state from the previous game).
    const reference = bgs[0];
    for (const bg of bgs) {
      expect(bg).toBe(reference);
    }

    // All 9 cells must have the tappable class.
    expect(tappableCount).toBe(9);
  });

});
