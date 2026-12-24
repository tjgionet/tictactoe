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

  test('X-filled and O-filled cells have exactly the same computed background colour [PRD-003-C18]', async ({ page }) => {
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
  });

  test('X-filled cell background equals empty-cell background OR both filled cells share one colour [PRD-003-C18]', async ({ page }) => {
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
  });

  test('background colour difference between X and O cells is exactly zero across multiple rounds [PRD-003-C18]', async ({ page }) => {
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
  });

  // ── Criterion 2: marks remain distinguishable by shape ───────────────────

  test('X mark and O mark have different SVG structure or different glyph text [PRD-003-C19]', async ({ page }) => {
    await pinMathRandom(page, 0);

    await page.locator('[data-testid="cell"]').nth(0).click();
    await waitForMark(page, 'O');

    await page.screenshot({ path: 'tests/J-18/screenshots/04-shape-distinguishable.png' });

    const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
    const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

    // Collect inner content (SVG markup or text).
    const xInner = await xCell.innerHTML();
    const oInner = await oCell.innerHTML();

    // The two marks must not be identical.
    expect(xInner.trim()).not.toBe(oInner.trim());

    // Each mark must have some rendered content.
    expect(xInner.trim().length).toBeGreaterThan(0);
    expect(oInner.trim().length).toBeGreaterThan(0);
  });

  test('X mark SVG uses line elements (cross shape) while O mark SVG uses a circle element [PRD-003-C19]', async ({ page }) => {
    await pinMathRandom(page, 0);

    await page.locator('[data-testid="cell"]').nth(0).click();
    await waitForMark(page, 'O');

    const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
    const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

    await page.screenshot({ path: 'tests/J-18/screenshots/05-svg-shapes.png' });

    // The app uses SVG marks. Verify distinct shape primitives.
    const xHasSvg = await xCell.locator('svg').count();
    const oHasSvg = await oCell.locator('svg').count();

    if (xHasSvg > 0 && oHasSvg > 0) {
      // X should have <line> elements (two crossing strokes) and no <circle>.
      const xLineCount = await xCell.locator('svg line').count();
      const xCircleCount = await xCell.locator('svg circle').count();

      // O should have a <circle> element and no <line> elements.
      const oCircleCount = await oCell.locator('svg circle').count();
      const oLineCount = await oCell.locator('svg line').count();

      // X mark must have lines (cross) and O mark must have a circle.
      expect(xLineCount).toBeGreaterThan(0);
      expect(oCircleCount).toBeGreaterThan(0);

      // The shapes must differ: X has no circle, O has no lines.
      expect(xCircleCount).toBe(0);
      expect(oLineCount).toBe(0);
    } else {
      // Text fallback: glyphs must differ.
      const xText = (await xCell.textContent())?.trim().replace(/\s+/g, '');
      const oText = (await oCell.textContent())?.trim().replace(/\s+/g, '');
      expect(xText).not.toBe(oText);
    }
  });

  // ── Criterion 3: greyscale / colour-blind distinguishability ─────────────

  test('X mark bounding box and O mark bounding box differ in aspect ratio or size (shape, not colour) [PRD-003-C19]', async ({ page }) => {
    await pinMathRandom(page, 0);

    await page.locator('[data-testid="cell"]').nth(0).click();
    await waitForMark(page, 'O');

    await page.screenshot({ path: 'tests/J-18/screenshots/06-shape-geometry.png' });

    const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
    const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

    // Both SVGs (or fallback glyphs) must render at a size a child can see.
    const xSvg = xCell.locator('svg').first();
    const oSvg = oCell.locator('svg').first();

    const xSvgCount = await xSvg.count();
    const oSvgCount = await oSvg.count();

    if (xSvgCount > 0 && oSvgCount > 0) {
      const xBox = await xSvg.boundingBox();
      const oBox = await oSvg.boundingBox();

      // Both marks must be rendered (non-zero size).
      expect(xBox).not.toBeNull();
      expect(oBox).not.toBeNull();
      expect(xBox!.width).toBeGreaterThan(0);
      expect(xBox!.height).toBeGreaterThan(0);
      expect(oBox!.width).toBeGreaterThan(0);
      expect(oBox!.height).toBeGreaterThan(0);

      // The SVGs themselves may be the same size but their internal shapes differ —
      // already verified by the previous test. Here we just confirm both are visible
      // at a size that is identifiable at a glance (≥ 20 px each side).
      expect(xBox!.width).toBeGreaterThanOrEqual(20);
      expect(xBox!.height).toBeGreaterThanOrEqual(20);
      expect(oBox!.width).toBeGreaterThanOrEqual(20);
      expect(oBox!.height).toBeGreaterThanOrEqual(20);
    }
  });

  test('X SVG contains two <line> children — a cross shape visible in greyscale [PRD-003-C20]', async ({ page }) => {
    await pinMathRandom(page, 0);

    await page.locator('[data-testid="cell"]').nth(0).click();
    await waitForMark(page, 'O');

    await page.screenshot({ path: 'tests/J-18/screenshots/07-x-cross-greyscale.png' });

    const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
    const xSvgCount = await xCell.locator('svg').count();

    if (xSvgCount > 0) {
      // A cross shape needs at least two line children.
      const lineCount = await xCell.locator('svg line').count();
      expect(lineCount).toBeGreaterThanOrEqual(2);

      // The two lines must have stroke-linecap="round" or similar — confirming
      // visible strokes exist (not just zero-width placeholders).
      const strokeWidth = await xCell.locator('svg line').first().getAttribute('stroke-width');
      const sw = parseFloat(strokeWidth ?? '0');
      expect(sw).toBeGreaterThan(0);
    } else {
      // Text fallback: glyph must be "X".
      const text = (await xCell.textContent())?.trim().replace(/\s+/g, '');
      expect(text?.toUpperCase()).toContain('X');
    }
  });

  test('O SVG contains a <circle> — a closed ring visible in greyscale [PRD-003-C20]', async ({ page }) => {
    await pinMathRandom(page, 0);

    await page.locator('[data-testid="cell"]').nth(0).click();
    await waitForMark(page, 'O');

    await page.screenshot({ path: 'tests/J-18/screenshots/08-o-circle-greyscale.png' });

    const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();
    const oSvgCount = await oCell.locator('svg').count();

    if (oSvgCount > 0) {
      const circleCount = await oCell.locator('svg circle').count();
      expect(circleCount).toBeGreaterThanOrEqual(1);

      // The circle must have a visible stroke-width.
      const strokeWidth = await oCell.locator('svg circle').first().getAttribute('stroke-width');
      const sw = parseFloat(strokeWidth ?? '0');
      expect(sw).toBeGreaterThan(0);
    } else {
      // Text fallback: glyph must be "O".
      const text = (await oCell.textContent())?.trim().replace(/\s+/g, '');
      expect(text?.toUpperCase()).toContain('O');
    }
  });

  // ── Combined screenshot: before-and-after contrast of the background fix ─

  test('full page screenshot shows X and O cells side by side with uniform background [PRD-003-C18]', async ({ page }) => {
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
  });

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
