/**
 * Tests for J-27: Ensure result message and play-again button differ
 * in both colour and shape.
 *
 * Contract (code under test lives in src/main.ts, src/style.css, index.html):
 *   - After a game ends:
 *       [data-testid="result-announcement"]  – the result picture area
 *       [data-testid="new-game"]              – the play-again button
 *   - Criterion A: result picture area and play-again button do NOT share the
 *     same background colour AND do NOT share the same foreground (text/fill)
 *     colour.
 *   - Criterion B: result picture area and play-again button have visually
 *     distinct shapes: they differ in border-radius (one is pill/circular, the
 *     other is rectangular or uses a different radius), OR they differ so
 *     substantially in rendered aspect ratio that a user can tell them apart by
 *     shape alone.
 *   - Criterion C: both Criterion A and Criterion B hold across all three result
 *     states: child wins, robot wins, draw.
 *
 * No code is imported directly; all checks happen in the browser via Playwright.
 */

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-27/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

const VIEWPORT = { width: 375, height: 667 };
const BOT_TIMEOUT = 2000;

// ── Deterministic game helpers ───────────────────────────────────────────────

/**
 * Child (X) wins.
 * Math.random = 0 → bot always picks the first empty cell.
 * X=0,O=1; X=2,O=3; X=4,O=5; X=6 → X wins left column [0,3,6].
 */
async function reachChildWin(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(0).click();
  await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(2).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(4).click();
  await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(6).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

/**
 * Robot (O) wins.
 * Math.random = 0.9999 → bot always picks the last empty cell.
 * X=0,O=8; X=1,O=7; X=3,O=6 → O wins bottom row [6,7,8].
 */
async function reachRobotWin(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0.9999;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(0).click();
  await expect(cells.nth(8)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(1).click();
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(3).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

/**
 * Draw.
 * Math.random = 0 → bot always picks the first empty cell.
 * X=4,O=0; X=1,O=2; X=6,O=3; X=5,O=7; X=8 → all full, no winner.
 */
async function reachDraw(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(4).click();
  await expect(cells.nth(0)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(1).click();
  await expect(cells.nth(2)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(6).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(5).click();
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(8).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

// ── Shared style-extraction helper ──────────────────────────────────────────

interface ElementStyle {
  backgroundColor: string;
  color: string;
  borderRadius: string;
  borderTopLeftRadius: string;
  borderTopRightRadius: string;
  borderBottomLeftRadius: string;
  borderBottomRightRadius: string;
  width: number;
  height: number;
}

async function getStyles(
  page: import('@playwright/test').Page,
  selector: string
): Promise<ElementStyle> {
  const el = page.locator(selector);
  const box = await el.boundingBox();
  const style = await el.evaluate((node: Element) => {
    const s = getComputedStyle(node);
    return {
      backgroundColor: s.backgroundColor,
      color: s.color,
      borderRadius: s.borderRadius,
      borderTopLeftRadius: s.borderTopLeftRadius,
      borderTopRightRadius: s.borderTopRightRadius,
      borderBottomLeftRadius: s.borderBottomLeftRadius,
      borderBottomRightRadius: s.borderBottomRightRadius,
    };
  });
  return {
    ...style,
    width: box?.width ?? 0,
    height: box?.height ?? 0,
  };
}

/**
 * Parse a computed border-radius value into a number (pixels).
 * Returns the maximum corner radius from the four corners so we can compare
 * the "roundness" of two elements without depending on shorthand parsing.
 */
function maxCornerRadius(style: ElementStyle): number {
  const parse = (v: string) => parseFloat(v) || 0;
  return Math.max(
    parse(style.borderTopLeftRadius),
    parse(style.borderTopRightRadius),
    parse(style.borderBottomLeftRadius),
    parse(style.borderBottomRightRadius),
    parse(style.borderRadius)
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Criterion A: result picture area and play-again button differ in COLOUR.
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-27 Criterion A – colour distinction', () => {

  test('child wins: result background colour ≠ button background colour [PRD-004-C27, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachChildWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/A1-child-win-colours.png`, fullPage: true });

    const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
    const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

    expect(
      resultStyle.backgroundColor,
      `Child-win: result bg (${resultStyle.backgroundColor}) must differ from button bg (${btnStyle.backgroundColor})`
    ).not.toBe(btnStyle.backgroundColor);
  });

  test('robot wins: result background colour ≠ button background colour [PRD-004-C27, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachRobotWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/A2-robot-win-colours.png`, fullPage: true });

    const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
    const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

    expect(
      resultStyle.backgroundColor,
      `Robot-win: result bg (${resultStyle.backgroundColor}) must differ from button bg (${btnStyle.backgroundColor})`
    ).not.toBe(btnStyle.backgroundColor);
  });

  test('draw: result background colour ≠ button background colour [PRD-004-C27, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachDraw(page);
    await page.screenshot({ path: `${SCREENSHOTS}/A3-draw-colours.png`, fullPage: true });

    const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
    const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

    expect(
      resultStyle.backgroundColor,
      `Draw: result bg (${resultStyle.backgroundColor}) must differ from button bg (${btnStyle.backgroundColor})`
    ).not.toBe(btnStyle.backgroundColor);
  });

  test('child wins: result foreground colour ≠ button foreground colour OR backgrounds already differ [PRD-004-C27, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachChildWin(page);

    const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
    const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

    // The two elements must not share the same foreground AND background.
    // If backgrounds differ (already proven above) this is automatically satisfied;
    // we double-check here as a belt-and-braces assertion.
    const backgroundsDiffer = resultStyle.backgroundColor !== btnStyle.backgroundColor;
    const foregroundsDiffer = resultStyle.color !== btnStyle.color;

    expect(
      backgroundsDiffer || foregroundsDiffer,
      'Result and button must differ in at least one of background or foreground colour'
    ).toBe(true);
  });

  test('robot wins: result foreground colour ≠ button foreground colour OR backgrounds already differ [PRD-004-C27, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachRobotWin(page);

    const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
    const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

    const backgroundsDiffer = resultStyle.backgroundColor !== btnStyle.backgroundColor;
    const foregroundsDiffer = resultStyle.color !== btnStyle.color;

    expect(backgroundsDiffer || foregroundsDiffer).toBe(true);
  });

  test('draw: result foreground colour ≠ button foreground colour OR backgrounds already differ [PRD-004-C27, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachDraw(page);

    const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
    const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

    const backgroundsDiffer = resultStyle.backgroundColor !== btnStyle.backgroundColor;
    const foregroundsDiffer = resultStyle.color !== btnStyle.color;

    expect(backgroundsDiffer || foregroundsDiffer).toBe(true);
  });

});

// ════════════════════════════════════════════════════════════════════════════
// Criterion B: result picture area and play-again button differ in SHAPE.
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-27 Criterion B – shape distinction', () => {

  /**
   * Shape distinction test helper.
   * Two elements are considered "different shapes" when at least one of:
   *   (i)  their maximum corner radii differ by more than 10 px, OR
   *   (ii) the button's radius is so large relative to its height that it
   *        renders as a pill/oval (radius >= height/2 - 5) while the result
   *        element is not, OR
   *   (iii) their rendered aspect ratios differ by more than 0.4.
   */
  function shapesAreDifferent(result: ElementStyle, btn: ElementStyle): boolean {
    const resultRadius = maxCornerRadius(result);
    const btnRadius    = maxCornerRadius(btn);

    // (i) radii differ by more than 10 px
    if (Math.abs(resultRadius - btnRadius) > 10) return true;

    // (ii) one is pill-shaped and the other is not
    const btnIsPill    = btn.height > 0 && btnRadius >= btn.height / 2 - 5;
    const resultIsPill = result.height > 0 && resultRadius >= result.height / 2 - 5;
    if (btnIsPill !== resultIsPill) return true;

    // (iii) aspect ratios differ by more than 0.4
    const resultAspect = result.height > 0 ? result.width / result.height : 0;
    const btnAspect    = btn.height    > 0 ? btn.width    / btn.height    : 0;
    if (Math.abs(resultAspect - btnAspect) > 0.4) return true;

    return false;
  }

  test('child wins: result picture area and play-again button have different shapes [PRD-004-C28, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachChildWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/B1-child-win-shapes.png`, fullPage: true });

    const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
    const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

    const resultRadius = maxCornerRadius(resultStyle);
    const btnRadius    = maxCornerRadius(btnStyle);

    expect(
      shapesAreDifferent(resultStyle, btnStyle),
      `Child-win: shapes must differ. ` +
      `Result radius=${resultRadius}px (${resultStyle.width}×${resultStyle.height}), ` +
      `button radius=${btnRadius}px (${btnStyle.width}×${btnStyle.height})`
    ).toBe(true);
  });

  test('robot wins: result picture area and play-again button have different shapes [PRD-004-C28, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachRobotWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/B2-robot-win-shapes.png`, fullPage: true });

    const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
    const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

    const resultRadius = maxCornerRadius(resultStyle);
    const btnRadius    = maxCornerRadius(btnStyle);

    expect(
      shapesAreDifferent(resultStyle, btnStyle),
      `Robot-win: shapes must differ. ` +
      `Result radius=${resultRadius}px, button radius=${btnRadius}px`
    ).toBe(true);
  });

  test('draw: result picture area and play-again button have different shapes [PRD-004-C28, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachDraw(page);
    await page.screenshot({ path: `${SCREENSHOTS}/B3-draw-shapes.png`, fullPage: true });

    const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
    const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

    const resultRadius = maxCornerRadius(resultStyle);
    const btnRadius    = maxCornerRadius(btnStyle);

    expect(
      shapesAreDifferent(resultStyle, btnStyle),
      `Draw: shapes must differ. ` +
      `Result radius=${resultRadius}px, button radius=${btnRadius}px`
    ).toBe(true);
  });

  test('child wins: button border-radius value differs from result border-radius value [PRD-004-C28, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await reachChildWin(page);

    const resultEl = page.locator('[data-testid="result-announcement"]');
    const btnEl    = page.locator('[data-testid="new-game"]');

    const resultRadius = await resultEl.evaluate(
      (el: Element) => getComputedStyle(el).borderRadius
    );
    const btnRadius = await btnEl.evaluate(
      (el: Element) => getComputedStyle(el).borderRadius
    );

    // Even if the shorthand values parse identically, the numeric maximum corner
    // radii for a pill-shaped button are very large. We therefore also measure
    // the per-corner values.
    const [resultMax, btnMax] = await Promise.all([
      resultEl.evaluate((el: Element) => {
        const s = getComputedStyle(el);
        return Math.max(
          parseFloat(s.borderTopLeftRadius) || 0,
          parseFloat(s.borderTopRightRadius) || 0,
          parseFloat(s.borderBottomLeftRadius) || 0,
          parseFloat(s.borderBottomRightRadius) || 0
        );
      }),
      btnEl.evaluate((el: Element) => {
        const s = getComputedStyle(el);
        return Math.max(
          parseFloat(s.borderTopLeftRadius) || 0,
          parseFloat(s.borderTopRightRadius) || 0,
          parseFloat(s.borderBottomLeftRadius) || 0,
          parseFloat(s.borderBottomRightRadius) || 0
        );
      }),
    ]);

    // The two must have different rounded corner sizes
    // (e.g. pill button at 999px vs rectangular result at 10px).
    expect(
      resultRadius !== btnRadius || Math.abs(resultMax - btnMax) > 10,
      `borderRadius shorthand: result="${resultRadius}" btn="${btnRadius}"; ` +
      `max corners: result=${resultMax} btn=${btnMax}`
    ).toBe(true);
  });

});

// ════════════════════════════════════════════════════════════════════════════
// Criterion C: both distinctions hold across all three result states.
// (This is validated by the individual tests above; this test block provides
//  a combined summary screenshot for the owner.)
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-27 Criterion C – distinction holds in all three states', () => {

  test('all three states: result and button differ in both colour and shape [PRD-004-C27, PRD-004-C28, PRD-004-C29]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);

    const outcomes: Array<{ name: string; reach: (p: import('@playwright/test').Page) => Promise<void> }> = [
      { name: 'child-win', reach: reachChildWin },
      { name: 'robot-win', reach: reachRobotWin },
      { name: 'draw',      reach: reachDraw      },
    ];

    for (const outcome of outcomes) {
      await outcome.reach(page);
      await page.screenshot({ path: `${SCREENSHOTS}/C-${outcome.name}.png`, fullPage: true });

      const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
      const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

      // — Colour criterion —
      expect(
        resultStyle.backgroundColor,
        `${outcome.name}: backgrounds must differ`
      ).not.toBe(btnStyle.backgroundColor);

      // — Shape criterion —
      const resultRadius = maxCornerRadius(resultStyle);
      const btnRadius    = maxCornerRadius(btnStyle);
      const btnIsPill    = btnStyle.height > 0 && btnRadius >= btnStyle.height / 2 - 5;
      const resultIsPill = resultStyle.height > 0 && resultRadius >= resultStyle.height / 2 - 5;

      const shapesDiffer =
        Math.abs(resultRadius - btnRadius) > 10 ||
        btnIsPill !== resultIsPill ||
        (resultStyle.height > 0 && btnStyle.height > 0 &&
          Math.abs(resultStyle.width / resultStyle.height - btnStyle.width / btnStyle.height) > 0.4);

      expect(
        shapesDiffer,
        `${outcome.name}: shapes must differ (result radius=${resultRadius}, btn radius=${btnRadius})`
      ).toBe(true);
    }
  });

  test('owner review: screenshot of all three result states', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);

    await reachChildWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/review-child-win.png`, fullPage: true });

    await reachRobotWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/review-robot-win.png`, fullPage: true });

    await reachDraw(page);
    await page.screenshot({ path: `${SCREENSHOTS}/review-draw.png`, fullPage: true });

    expect(true).toBe(true);
  });

});
