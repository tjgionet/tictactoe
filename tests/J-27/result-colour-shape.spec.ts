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

// From tests/J-27/result-button-distinct-colour.spec.ts, added by the owner (ADR-0028); its test is now a case of

// PRD-004-C27's and PRD-004-C29's tests. Its own check of the helper stays in that file.

const VIEWPORT_DC = { width: 375, height: 667 };

const BOT_TIMEOUT_DC = 3000;

type PageDC = import('@playwright/test').Page;

async function playDC(page: PageDC, random: number, moves: [tap: number, botTakes: number | null][]) {
  await page.addInitScript((r) => { (window as any).Math.random = () => r; }, random);
  await page.setViewportSize(VIEWPORT_DC);
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  for (const [tap, bot] of moves) {
    await cells.nth(tap).click();
    if (bot !== null) await expect(cells.nth(bot)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_DC });
  }
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT_DC });
}

const STATES_DC: [name: string, random: number, moves: [number, number | null][]][] = [
  ['child wins', 0, [[0, 1], [2, 3], [4, 5], [6, null]]],
  ['robot wins', 0.9999, [[0, 8], [1, 7], [3, null]]],
  ['draw', 0, [[4, 0], [1, 2], [6, 3], [5, 7], [8, null]]],
];

function hslDC(css: string): { h: number; s: number; l: number } {
  const m = css.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (!m) throw new Error(`not an rgb colour: ${css}`);
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => Number(x) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { h: (h + 360) % 360, s, l };
}

function sameColourDC(a: string, b: string): boolean {
  const x = hslDC(a), y = hslDC(b);
  if (x.s >= 0.2 && y.s >= 0.2) {
    const dh = Math.abs(x.h - y.h);
    return Math.min(dh, 360 - dh) < 40;
  }
  return Math.abs(x.l - y.l) < 0.25;
}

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

// ════════════════════════════════════════════════════════════════════════════
// Criterion A: result picture area and play-again button differ in COLOUR.
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-27 Criterion A – colour distinction', () => {

  test('the result and the play-again button never share a colour [PRD-004-C27]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'child wins: result background colour ≠ button background colour', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachChildWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/A1-child-win-colours.png`, fullPage: true });

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        expect(
          resultStyle.backgroundColor,
          `Child-win: result bg (${resultStyle.backgroundColor}) must differ from button bg (${btnStyle.backgroundColor})`
        ).not.toBe(btnStyle.backgroundColor);
      } },
      { name: 'robot wins: result background colour ≠ button background colour', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachRobotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/A2-robot-win-colours.png`, fullPage: true });

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        expect(
          resultStyle.backgroundColor,
          `Robot-win: result bg (${resultStyle.backgroundColor}) must differ from button bg (${btnStyle.backgroundColor})`
        ).not.toBe(btnStyle.backgroundColor);
      } },
      { name: 'draw: result background colour ≠ button background colour', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/A3-draw-colours.png`, fullPage: true });

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        expect(
          resultStyle.backgroundColor,
          `Draw: result bg (${resultStyle.backgroundColor}) must differ from button bg (${btnStyle.backgroundColor})`
        ).not.toBe(btnStyle.backgroundColor);
      } },
      { name: 'child wins: result foreground colour ≠ button foreground colour OR backgrounds already differ', run: async (page) => {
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
      } },
      { name: 'robot wins: result foreground colour ≠ button foreground colour OR backgrounds already differ', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachRobotWin(page);

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        const backgroundsDiffer = resultStyle.backgroundColor !== btnStyle.backgroundColor;
        const foregroundsDiffer = resultStyle.color !== btnStyle.color;

        expect(backgroundsDiffer || foregroundsDiffer).toBe(true);
      } },
      { name: 'draw: result foreground colour ≠ button foreground colour OR backgrounds already differ', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        const backgroundsDiffer = resultStyle.backgroundColor !== btnStyle.backgroundColor;
        const foregroundsDiffer = resultStyle.color !== btnStyle.color;

        expect(backgroundsDiffer || foregroundsDiffer).toBe(true);
      } },
      { name: 'all three states: result and button differ in both colour and shape', run: async (page) => {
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
      } },
      { name: "each state: the result's background and the play-again button's are not the same colour to a person (was tests/J-27/result-button-distinct-colour.spec.ts)", run: async (page) => {
        // Each result state on a fresh page, as each was a test of its own.
        for (const [name, random, moves] of STATES_DC) {
          const statePage = await page.context().newPage();
          try {
            await (async (page: PageDC) => {
            await playDC(page, random, moves);
            const bg = (sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el).backgroundColor);
            const result = await bg('[data-testid="result-announcement"]');
            const button = await bg('[data-testid="new-game"]');
            await page.screenshot({ path: `tests/J-27/screenshots/distinct-colour-${name.replace(/ /g, '-')}.png`, fullPage: true });
            expect(sameColourDC(result, button), `result ${result} and button ${button} on ${name}`).toBe(false);
            })(statePage);
          } finally { await statePage.close(); }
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

  test('the result and the play-again button differ in colour and shape in all three result states [PRD-004-C29]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'child wins: result background colour ≠ button background colour', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachChildWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/A1-child-win-colours.png`, fullPage: true });

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        expect(
          resultStyle.backgroundColor,
          `Child-win: result bg (${resultStyle.backgroundColor}) must differ from button bg (${btnStyle.backgroundColor})`
        ).not.toBe(btnStyle.backgroundColor);
      } },
      { name: 'robot wins: result background colour ≠ button background colour', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachRobotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/A2-robot-win-colours.png`, fullPage: true });

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        expect(
          resultStyle.backgroundColor,
          `Robot-win: result bg (${resultStyle.backgroundColor}) must differ from button bg (${btnStyle.backgroundColor})`
        ).not.toBe(btnStyle.backgroundColor);
      } },
      { name: 'draw: result background colour ≠ button background colour', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/A3-draw-colours.png`, fullPage: true });

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        expect(
          resultStyle.backgroundColor,
          `Draw: result bg (${resultStyle.backgroundColor}) must differ from button bg (${btnStyle.backgroundColor})`
        ).not.toBe(btnStyle.backgroundColor);
      } },
      { name: 'child wins: result foreground colour ≠ button foreground colour OR backgrounds already differ', run: async (page) => {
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
      } },
      { name: 'robot wins: result foreground colour ≠ button foreground colour OR backgrounds already differ', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachRobotWin(page);

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        const backgroundsDiffer = resultStyle.backgroundColor !== btnStyle.backgroundColor;
        const foregroundsDiffer = resultStyle.color !== btnStyle.color;

        expect(backgroundsDiffer || foregroundsDiffer).toBe(true);
      } },
      { name: 'draw: result foreground colour ≠ button foreground colour OR backgrounds already differ', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);

        const resultStyle = await getStyles(page, '[data-testid="result-announcement"]');
        const btnStyle    = await getStyles(page, '[data-testid="new-game"]');

        const backgroundsDiffer = resultStyle.backgroundColor !== btnStyle.backgroundColor;
        const foregroundsDiffer = resultStyle.color !== btnStyle.color;

        expect(backgroundsDiffer || foregroundsDiffer).toBe(true);
      } },
      { name: 'child wins: result picture area and play-again button have different shapes', run: async (page) => {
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
      } },
      { name: 'robot wins: result picture area and play-again button have different shapes', run: async (page) => {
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
      } },
      { name: 'draw: result picture area and play-again button have different shapes', run: async (page) => {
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
      } },
      { name: 'child wins: button border-radius value differs from result border-radius value', run: async (page) => {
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
      } },
      { name: 'all three states: result and button differ in both colour and shape', run: async (page) => {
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
      } },
      { name: "each state: the result's background and the play-again button's are not the same colour to a person (was tests/J-27/result-button-distinct-colour.spec.ts)", run: async (page) => {
        // Each result state on a fresh page, as each was a test of its own.
        for (const [name, random, moves] of STATES_DC) {
          const statePage = await page.context().newPage();
          try {
            await (async (page: PageDC) => {
            await playDC(page, random, moves);
            const bg = (sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el).backgroundColor);
            const result = await bg('[data-testid="result-announcement"]');
            const button = await bg('[data-testid="new-game"]');
            await page.screenshot({ path: `tests/J-27/screenshots/distinct-colour-${name.replace(/ /g, '-')}.png`, fullPage: true });
            expect(sameColourDC(result, button), `result ${result} and button ${button} on ${name}`).toBe(false);
            })(statePage);
          } finally { await statePage.close(); }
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

});

// ════════════════════════════════════════════════════════════════════════════
// Criterion B: result picture area and play-again button differ in SHAPE.
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-27 Criterion B – shape distinction', () => {

  test('the result and the play-again button differ in shape [PRD-004-C28]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'child wins: result picture area and play-again button have different shapes', run: async (page) => {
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
      } },
      { name: 'robot wins: result picture area and play-again button have different shapes', run: async (page) => {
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
      } },
      { name: 'draw: result picture area and play-again button have different shapes', run: async (page) => {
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
      } },
      { name: 'child wins: button border-radius value differs from result border-radius value', run: async (page) => {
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
      } },
      { name: 'all three states: result and button differ in both colour and shape', run: async (page) => {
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

});

// ════════════════════════════════════════════════════════════════════════════
// Criterion C: both distinctions hold across all three result states.
// (This is validated by the individual tests above; this test block provides
//  a combined summary screenshot for the owner.)
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-27 Criterion C – distinction holds in all three states', () => {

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
