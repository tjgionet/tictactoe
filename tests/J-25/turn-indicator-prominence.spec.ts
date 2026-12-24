/**
 * Tests for J-25: Turn indicator is visually prominent by size, border, or background
 * — not colour alone — and shows for both child and robot turns.
 *
 * Contract (code under test lives in src/main.ts, src/style.css):
 *   The app is served at http://127.0.0.1:PORT/
 *   - [data-testid="turn-indicator"]  — the turn indicator element
 *   - [data-testid="cell"]            — the 9 board cells
 *   - [data-testid="result-announcement"] — game-over result element
 *   - [data-testid="new-game"]         — play-again button
 *
 * J-25 criteria:
 *  1. The active-turn indicator updates when the robot's turn begins as well
 *     as when the child's turn begins.
 *  2. The active panel is distinguished from inactive panels by at least one of:
 *     larger size, visible border, or contrasting background — not by colour change alone.
 *  3. When colour is stripped (greyscale), the active panel is still
 *     distinguishable from the inactive panel.
 *  4. The indicator is visible during every phase of play including while the
 *     bot is computing its move.
 *  5. After the game ends (win, loss, or draw) the turn indicator is
 *     neutralised so that no panel appears active on the result screen.
 */

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-25/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

const VIEWPORT = { width: 375, height: 667 };
const BOT_TIMEOUT = 2000;

// ── Helpers to reach deterministic game states ───────────────────────────────

/**
 * With Math.random=0 bot always picks first empty cell.
 * X=0 → O=1, X=2 → O=3, X=4 → O=5, X=6 → X wins anti-diagonal [2,4,6].
 */
async function reachPlayerWin(page: import('@playwright/test').Page) {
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
 * With Math.random=0.9999 bot always picks last empty cell.
 * X=0 → O=8, X=1 → O=7, X=3 → O=6 → O wins bottom row [6,7,8].
 */
async function reachBotWin(page: import('@playwright/test').Page) {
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
 * With Math.random=0, X plays 4,1,6,5,8  →  draw.
 * Board: O,X,O,O,X,X,X,O,X — no winner.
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

// ── Utilities ────────────────────────────────────────────────────────────────

interface PanelVisuals {
  borderTopWidth: string;
  borderRightWidth: string;
  borderBottomWidth: string;
  borderLeftWidth: string;
  borderStyle: string;
  borderColor: string;
  backgroundColor: string;
  width: number;
  height: number;
  outlineStyle: string;
  outlineWidth: string;
  boxShadow: string;
  transform: string;
}

async function getIndicatorVisuals(
  page: import('@playwright/test').Page
): Promise<PanelVisuals> {
  return page.locator('[data-testid="turn-indicator"]').evaluate((el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      borderTopWidth: s.borderTopWidth,
      borderRightWidth: s.borderRightWidth,
      borderBottomWidth: s.borderBottomWidth,
      borderLeftWidth: s.borderLeftWidth,
      borderStyle: s.borderStyle,
      borderColor: s.borderColor,
      backgroundColor: s.backgroundColor,
      width: r.width,
      height: r.height,
      outlineStyle: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      boxShadow: s.boxShadow,
      transform: s.transform,
    };
  });
}

/**
 * Returns true when the active panel is distinguished by at least one
 * NON-COLOUR structural property (border width/style present, size larger,
 * box-shadow, outline drawn) — OR any colour contrast (background/border-colour
 * change, which is acceptable; we just need something beyond colour alone
 * per criterion 2 which says "at least one of: larger size, visible border,
 * or contrasting background").
 *
 * For the greyscale criterion (3) we additionally check structural properties.
 */
function hasBorderDrawn(v: PanelVisuals): boolean {
  const topPx = parseFloat(v.borderTopWidth);
  return (
    (v.borderStyle !== 'none' && v.borderStyle !== '') &&
    topPx > 0
  );
}

function hasNonColourDistinction(active: PanelVisuals, inactive: PanelVisuals): boolean {
  // Larger size
  if (active.width > inactive.width + 1 || active.height > inactive.height + 1) return true;
  // Visible border width change
  if (
    parseFloat(active.borderTopWidth) !== parseFloat(inactive.borderTopWidth) ||
    parseFloat(active.borderRightWidth) !== parseFloat(inactive.borderRightWidth) ||
    parseFloat(active.borderBottomWidth) !== parseFloat(inactive.borderBottomWidth) ||
    parseFloat(active.borderLeftWidth) !== parseFloat(inactive.borderLeftWidth)
  ) return true;
  // Outline drawn
  if (active.outlineStyle !== 'none' && active.outlineStyle !== inactive.outlineStyle) return true;
  // Box-shadow added
  if (active.boxShadow !== 'none' && active.boxShadow !== inactive.boxShadow) return true;
  // Transform (scale)
  if (active.transform !== inactive.transform) return true;
  return false;
}

// ════════════════════════════════════════════════════════════════════════════
// Criterion 1 — indicator updates when robot's turn begins AND child's turn begins
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-25 criterion 1 — indicator updates on both turns', () => {

  test("the turn indicator updates when either player's turn begins [PRD-004-C17]", async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'indicator shows child-player mark (SVG X lines) before first move', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        const indicator = page.locator('[data-testid="turn-indicator"]');
        await expect(indicator).toBeVisible();

        // X mark is two crossing lines
        const lineCount = await indicator.locator('svg line').count();
        expect(lineCount).toBeGreaterThanOrEqual(2);
        // No circle (O mark) in indicator
        const circleCount = await indicator.locator('svg circle').count();
        expect(circleCount).toBe(0);

        await page.screenshot({ path: `${SCREENSHOTS}/01-child-turn-initial.png` });
      } },
      { name: 'indicator updates to robot mark (SVG O circle) immediately after child taps a cell', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        const cells = page.locator('[data-testid="cell"]');
        const indicator = page.locator('[data-testid="turn-indicator"]');

        // Child taps cell 0
        await cells.nth(0).click();

        // Immediately after the tap — before the bot has moved — the indicator must
        // show the robot's turn (O mark)
        await page.screenshot({ path: `${SCREENSHOTS}/02-robot-turn-immediately-after-tap.png` });

        // Indicator must show O (circle) now — robot's turn
        const circleCount = await indicator.locator('svg circle').count();
        expect(circleCount).toBeGreaterThanOrEqual(1);
        // No X lines from the mark indicator (the board's cell still has them, but indicator shows O)
        const lineCountInIndicator = await indicator.locator('svg line').count();
        expect(lineCountInIndicator).toBe(0);
      } },
      { name: 'indicator updates back to child mark (SVG X lines) after bot places O', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');
        const cells = page.locator('[data-testid="cell"]');
        const indicator = page.locator('[data-testid="turn-indicator"]');
        const result = page.locator('[data-testid="result-announcement"]');

        // Child taps cell 0, then wait for bot to place O at cell 1
        await cells.nth(0).click();
        await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });

        await page.screenshot({ path: `${SCREENSHOTS}/03-child-turn-after-bot-move.png` });

        // If game is not over, indicator must have reverted to X (child's turn)
        const gameOver = await result.isVisible();
        if (!gameOver) {
          const lineCount = await indicator.locator('svg line').count();
          expect(lineCount).toBeGreaterThanOrEqual(2);
          const circleCount = await indicator.locator('svg circle').count();
          expect(circleCount).toBe(0);
        }
      } },
      { name: 'indicator shows robot content while bot timer is pending (between child tap and bot placement)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        // We DON'T pin Math.random here — we just check the indicator immediately after the tap
        await page.goto('/');
        const cells = page.locator('[data-testid="cell"]');
        const indicator = page.locator('[data-testid="turn-indicator"]');

        // Intercept the timer so bot never fires — we just check the indicator state
        await page.evaluate(() => {
          // override setTimeout to do nothing — bot's deferred move won't run
          (window as any).__origSetTimeout = (window as any).setTimeout;
          (window as any).setTimeout = (fn: unknown, delay: unknown, ...args: unknown[]) => {
            // suppress the bot timer (delay ~200ms)
            if (typeof delay === 'number' && delay >= 100 && delay <= 600) {
              return 0; // return dummy id, don't schedule
            }
            return (window as any).__origSetTimeout(fn, delay, ...args);
          };
        });

        await cells.nth(0).click();

        // Bot timer is suppressed — indicator must show robot's turn
        await page.screenshot({ path: `${SCREENSHOTS}/04-robot-turn-during-bot-delay.png` });

        const circleCount = await indicator.locator('svg circle').count();
        expect(circleCount).toBeGreaterThanOrEqual(1);
        const lineCount = await indicator.locator('svg line').count();
        expect(lineCount).toBe(0);
      } },
      { name: 'after pressing new-game following a win, indicator reactivates showing child turn', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);

        // Press new-game
        await page.locator('[data-testid="new-game"]').click();
        await page.waitForTimeout(200);

        await page.screenshot({ path: `${SCREENSHOTS}/25-reactivated-after-new-game.png` });

        const indicator = page.locator('[data-testid="turn-indicator"]');
        await expect(indicator).toBeVisible();

        // Must now show child's turn (X mark — SVG lines)
        const lineCount = await indicator.locator('svg line').count();
        const circleCount = await indicator.locator('svg circle').count();
        expect(lineCount).toBeGreaterThanOrEqual(2);
        expect(circleCount).toBe(0);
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
// Criterion 2 — active panel distinguished by size, border, or background
// (not by colour change alone)
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-25 criterion 2 — active panel distinguished non-colour', () => {

  /**
   * The identity panel ([data-testid="identity-panel"]) is the reference
   * "inactive" panel — it is always visible alongside the turn indicator
   * but is NOT the active-turn indicator.  The turn indicator ([data-testid="turn-indicator"])
   * is the "active" panel during play.
   *
   * We compare: active turn-indicator vs identity-panel (inactive reference).
   */
  test('the active turn indicator stands out by border, background or size, not colour alone [PRD-004-C18]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'active turn-indicator has a visible border or contrasting background vs identity panel', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        // Capture visuals of the active turn indicator
        const indicatorVis = await getIndicatorVisuals(page);

        // Capture visuals of the identity panel (inactive reference)
        const identityVis = await page.locator('[data-testid="identity-panel"]').evaluate((el) => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return {
            borderTopWidth: s.borderTopWidth,
            borderRightWidth: s.borderRightWidth,
            borderBottomWidth: s.borderBottomWidth,
            borderLeftWidth: s.borderLeftWidth,
            borderStyle: s.borderStyle,
            borderColor: s.borderColor,
            backgroundColor: s.backgroundColor,
            width: r.width,
            height: r.height,
            outlineStyle: s.outlineStyle,
            outlineWidth: s.outlineWidth,
            boxShadow: s.boxShadow,
            transform: s.transform,
          };
        });

        await page.screenshot({ path: `${SCREENSHOTS}/05-active-vs-inactive.png` });

        // The active indicator must have at least one of:
        // a) a visible border (border-style not none and border-width > 0)
        // b) a background colour that differs from the page background
        // c) a larger rendered size than the identity panel
        const hasVisibleBorder = hasBorderDrawn(indicatorVis);
        const hasDifferentBackground = indicatorVis.backgroundColor !== identityVis.backgroundColor;
        const isLarger = indicatorVis.width > identityVis.width + 1 || indicatorVis.height > identityVis.height + 1;

        expect(
          hasVisibleBorder || hasDifferentBackground || isLarger,
          'Active turn indicator must have a visible border, contrasting background, or larger size vs identity panel'
        ).toBe(true);
      } },
      { name: 'active turn-indicator border width is greater than 0 (a drawn border is present)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const v = await getIndicatorVisuals(page);
        await page.screenshot({ path: `${SCREENSHOTS}/06-indicator-border.png` });

        // The indicator must have a drawn border (border-width > 0 AND border-style not none)
        const borderIsDrawn = hasBorderDrawn(v);
        expect(borderIsDrawn, 'Turn indicator must have a drawn border (border-style not none and border-width > 0)').toBe(true);
      } },
      { name: 'active turn-indicator has a background colour that is not transparent', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const v = await getIndicatorVisuals(page);
        await page.screenshot({ path: `${SCREENSHOTS}/07-indicator-background.png` });

        // Background must not be transparent — a coloured or white background
        // provides the "contrasting background" criterion
        const bgIsNotTransparent =
          v.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
          v.backgroundColor !== 'transparent' &&
          v.backgroundColor !== '';
        expect(bgIsNotTransparent, 'Turn indicator background must not be transparent').toBe(true);
      } },
      { name: 'the x-turn indicator and the identity panel are visually different elements (not identical style)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const indicatorVis = await getIndicatorVisuals(page);
        const identityVis = await page.locator('[data-testid="identity-panel"]').evaluate((el) => {
          const s = getComputedStyle(el);
          return {
            borderTopWidth: s.borderTopWidth,
            borderStyle: s.borderStyle,
            backgroundColor: s.backgroundColor,
            boxShadow: s.boxShadow,
            outlineStyle: s.outlineStyle,
          };
        });

        // The two panels must differ in at least one computed style
        const differInSomething =
          indicatorVis.borderTopWidth !== identityVis.borderTopWidth ||
          indicatorVis.borderStyle !== identityVis.borderStyle ||
          indicatorVis.backgroundColor !== identityVis.backgroundColor ||
          indicatorVis.boxShadow !== identityVis.boxShadow ||
          indicatorVis.outlineStyle !== identityVis.outlineStyle;

        await page.screenshot({ path: `${SCREENSHOTS}/08-panel-style-diff.png` });
        expect(differInSomething, 'Turn indicator must differ in computed style from identity panel').toBe(true);
      } },
      { name: 'child-turn indicator and robot-turn indicator both have a visible border or background (not just colour swap)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        const cells = page.locator('[data-testid="cell"]');

        // Child turn (X)
        const xVis = await getIndicatorVisuals(page);
        expect(hasBorderDrawn(xVis), 'Child-turn indicator must have drawn border').toBe(true);

        await page.screenshot({ path: `${SCREENSHOTS}/09-child-turn-border.png` });

        // Switch to robot turn
        await cells.nth(0).click();

        const oVis = await getIndicatorVisuals(page);
        expect(hasBorderDrawn(oVis), 'Robot-turn indicator must have drawn border').toBe(true);

        await page.screenshot({ path: `${SCREENSHOTS}/10-robot-turn-border.png` });
      } },
      { name: 'turn indicator has a structural/spatial non-colour difference from the identity panel', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const indicatorVis = await getIndicatorVisuals(page);
        const identityVis: PanelVisuals = await page.locator('[data-testid="identity-panel"]').evaluate((el) => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return {
            borderTopWidth: s.borderTopWidth,
            borderRightWidth: s.borderRightWidth,
            borderBottomWidth: s.borderBottomWidth,
            borderLeftWidth: s.borderLeftWidth,
            borderStyle: s.borderStyle,
            borderColor: s.borderColor,
            backgroundColor: s.backgroundColor,
            width: r.width,
            height: r.height,
            outlineStyle: s.outlineStyle,
            outlineWidth: s.outlineWidth,
            boxShadow: s.boxShadow,
            transform: s.transform,
          };
        });

        await page.screenshot({ path: `${SCREENSHOTS}/11-greyscale-structural.png` });

        // Check content differs structurally between the indicator and the identity panel:
        // The indicator shows a player-picture + mark and must have at minimum a drawn border
        // or distinct size/shadow to differentiate it in greyscale.
        const structuralDiff = hasNonColourDistinction(indicatorVis, identityVis);

        // If structural props are the same, they must at least have different content shapes
        // (SVG X mark vs VS divider) — verify by checking that the indicator has SVG lines
        const hasXLines = await page.locator('[data-testid="turn-indicator"] svg line').count();

        // At minimum: the border is drawn AND the SVG content inside is distinct (X vs VS divider)
        expect(
          structuralDiff || (hasBorderDrawn(indicatorVis) && hasXLines >= 2),
          'Turn indicator must have a structural/spatial non-colour difference from the identity panel'
        ).toBe(true);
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
// Criterion 3 — greyscale distinguishability
// The active panel must differ from inactive panels by shape/size/border
// (structural changes that survive greyscale conversion), not by colour alone.
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-25 criterion 3 — distinguishable in greyscale', () => {

  test("the turn indicator's states differ in shape, so greyscale still tells them apart [PRD-004-C19]", async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'the child-turn and robot-turn indicator states differ in SVG content shape (greyscale-safe)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        const cells = page.locator('[data-testid="cell"]');
        const indicator = page.locator('[data-testid="turn-indicator"]');

        // Child turn — X mark (lines)
        const xSvgHTML = await indicator.locator('svg').first().innerHTML();
        const xLineCount = await indicator.locator('svg line').count();
        const xCircleCount = await indicator.locator('svg circle').count();

        await page.screenshot({ path: `${SCREENSHOTS}/12-greyscale-x-mark.png` });

        // Robot turn — O mark (circle)
        await cells.nth(0).click();
        const oSvgHTML = await indicator.locator('svg').first().innerHTML();
        const oCircleCount = await indicator.locator('svg circle').count();
        const oLineCount = await indicator.locator('svg line').count();

        await page.screenshot({ path: `${SCREENSHOTS}/13-greyscale-o-mark.png` });

        // X turn: lines present, no circles
        expect(xLineCount).toBeGreaterThanOrEqual(2);
        expect(xCircleCount).toBe(0);

        // O turn: circle present, no lines
        expect(oCircleCount).toBeGreaterThanOrEqual(1);
        expect(oLineCount).toBe(0);

        // The two SVG shapes must be different — this is the greyscale-safe distinction
        expect(xSvgHTML).not.toBe(oSvgHTML);
      } },
      { name: 'the player-picture emoji differs between child and robot turns (greyscale-safe shape)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        const cells = page.locator('[data-testid="cell"]');
        const indicator = page.locator('[data-testid="turn-indicator"]');

        const xText = await indicator.innerText();
        await cells.nth(0).click();
        const oText = await indicator.innerText();

        await page.screenshot({ path: `${SCREENSHOTS}/14-greyscale-player-pictures.png` });

        // The two texts must differ (child emoji vs robot emoji)
        expect(xText).not.toBe(oText);
        // Both must contain some non-whitespace content
        expect(xText.trim().length).toBeGreaterThan(0);
        expect(oText.trim().length).toBeGreaterThan(0);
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
// Criterion 4 — indicator visible during every phase of play, including
// while the bot is computing its move
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-25 criterion 4 — indicator visible throughout all play phases', () => {

  test('the turn indicator is visible in every phase of play [PRD-004-C20]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'indicator is visible at game start (before any move)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        const indicator = page.locator('[data-testid="turn-indicator"]');

        await expect(indicator).toBeVisible();
        const box = await indicator.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);

        await page.screenshot({ path: `${SCREENSHOTS}/15-visible-at-start.png` });
      } },
      { name: 'indicator is visible immediately after child taps a cell (before bot moves)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        // Suppress bot timer so we can observe the indicator during bot's "computing" phase
        await page.goto('/');
        await page.evaluate(() => {
          (window as any).__origSetTimeout = (window as any).setTimeout;
          (window as any).setTimeout = (fn: unknown, delay: unknown, ...args: unknown[]) => {
            if (typeof delay === 'number' && delay >= 100 && delay <= 600) return 0;
            return (window as any).__origSetTimeout(fn, delay, ...args);
          };
        });

        const cells = page.locator('[data-testid="cell"]');
        const indicator = page.locator('[data-testid="turn-indicator"]');

        await cells.nth(0).click();

        // Indicator must still be visible during bot delay
        await expect(indicator).toBeVisible();
        const box = await indicator.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);

        await page.screenshot({ path: `${SCREENSHOTS}/16-visible-during-bot-delay.png` });
      } },
      { name: 'indicator is visible during bot-turn phase (immediately after child tap, before O placed)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        // Use a delayed bot: extend the bot timer by patching setTimeout to slow it down
        await page.goto('/');
        // We intercept setTimeout to give us a window to check the indicator
        await page.evaluate(() => {
          (window as any).__origSetTimeout = (window as any).setTimeout;
          let captured = false;
          (window as any).setTimeout = (fn: unknown, delay: unknown, ...args: unknown[]) => {
            if (!captured && typeof delay === 'number' && delay >= 100 && delay <= 600) {
              captured = true;
              // Schedule with a 1200ms delay so we can observe mid-bot-thinking state
              return (window as any).__origSetTimeout(fn, 1200, ...args);
            }
            return (window as any).__origSetTimeout(fn, delay, ...args);
          };
        });

        const cells = page.locator('[data-testid="cell"]');
        const indicator = page.locator('[data-testid="turn-indicator"]');

        await cells.nth(0).click();

        // 300ms after tap — bot has not yet fired (delayed to 1200ms)
        await page.waitForTimeout(300);

        await expect(indicator).toBeVisible();
        const box = await indicator.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);

        // Must still show robot's turn
        const circleCount = await indicator.locator('svg circle').count();
        expect(circleCount).toBeGreaterThanOrEqual(1);

        await page.screenshot({ path: `${SCREENSHOTS}/17-visible-mid-bot-thinking.png` });
      } },
      { name: 'indicator is visible after bot places O and game continues', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');
        const cells = page.locator('[data-testid="cell"]');
        const indicator = page.locator('[data-testid="turn-indicator"]');
        const result = page.locator('[data-testid="result-announcement"]');

        await cells.nth(0).click();
        await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });

        await page.screenshot({ path: `${SCREENSHOTS}/18-visible-after-bot-move.png` });

        const gameOver = await result.isVisible();
        if (!gameOver) {
          await expect(indicator).toBeVisible();
          const box = await indicator.boundingBox();
          expect(box).not.toBeNull();
          expect(box!.width).toBeGreaterThan(0);
          expect(box!.height).toBeGreaterThan(0);
        }
      } },
      { name: 'indicator is visible after multiple rounds of play', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');
        const cells = page.locator('[data-testid="cell"]');
        const indicator = page.locator('[data-testid="turn-indicator"]');
        const result = page.locator('[data-testid="result-announcement"]');

        // Play two full rounds and check indicator is visible each time
        for (let round = 0; round < 2; round++) {
          const emptyIdx = await page.evaluate(() => {
            const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
            return cs.findIndex(c => c.getAttribute('data-mark') === '');
          });
          if (emptyIdx === -1) break;

          await cells.nth(emptyIdx).click();

          // Check indicator is visible immediately after tap
          const over = await result.isVisible();
          if (!over) {
            await expect(indicator).toBeVisible();
          }

          // Wait for bot
          await page.waitForTimeout(400);

          const over2 = await result.isVisible();
          if (!over2) {
            await expect(indicator).toBeVisible();
          }
        }

        await page.screenshot({ path: `${SCREENSHOTS}/19-visible-multiple-rounds.png` });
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
// Criterion 5 — after game ends, indicator is neutralised
// (no panel appears active on the result screen)
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-25 criterion 5 — indicator neutralised on result screen', () => {

  test('after the game ends no panel looks active [PRD-004-C21]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'turn indicator is hidden or emptied after player wins', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);

        await page.screenshot({ path: `${SCREENSHOTS}/20-neutralised-after-win.png` });

        const indicator = page.locator('[data-testid="turn-indicator"]');

        // The indicator must be visually neutralised:
        // either hidden (display:none / visibility:hidden / zero size) or
        // emptied (no SVG mark or player picture visible)
        const isHidden = !(await indicator.isVisible());
        if (!isHidden) {
          // If still in DOM and visible, it must have no active-turn SVG content
          const svgCount = await indicator.locator('svg').count();
          expect(svgCount, 'After game ends, indicator must have no SVG mark (neutralised)').toBe(0);
          // And no non-whitespace text content (no player picture emoji)
          const text = await indicator.innerText();
          expect(text.trim(), 'After game ends, indicator text must be empty').toBe('');
        }
        // If hidden, the criterion is satisfied
      } },
      { name: 'turn indicator is hidden or emptied after bot wins', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachBotWin(page);

        await page.screenshot({ path: `${SCREENSHOTS}/21-neutralised-after-bot-win.png` });

        const indicator = page.locator('[data-testid="turn-indicator"]');

        const isHidden = !(await indicator.isVisible());
        if (!isHidden) {
          const svgCount = await indicator.locator('svg').count();
          expect(svgCount, 'After bot wins, indicator must have no SVG mark').toBe(0);
          const text = await indicator.innerText();
          expect(text.trim(), 'After bot wins, indicator text must be empty').toBe('');
        }
      } },
      { name: 'turn indicator is hidden or emptied after a draw', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);

        await page.screenshot({ path: `${SCREENSHOTS}/22-neutralised-after-draw.png` });

        const indicator = page.locator('[data-testid="turn-indicator"]');

        const isHidden = !(await indicator.isVisible());
        if (!isHidden) {
          const svgCount = await indicator.locator('svg').count();
          expect(svgCount, 'After draw, indicator must have no SVG mark').toBe(0);
          const text = await indicator.innerText();
          expect(text.trim(), 'After draw, indicator text must be empty').toBe('');
        }
      } },
      { name: 'after game ends (win), no panel actively shows whose turn it is', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);

        await page.screenshot({ path: `${SCREENSHOTS}/23-no-active-panel-on-result.png` });

        // The turn indicator must NOT still be pointing at a player
        const indicator = page.locator('[data-testid="turn-indicator"]');
        const isVisible = await indicator.isVisible();

        if (isVisible) {
          // If visible, it must NOT contain the X-mark SVG (lines) or O-mark SVG (circle)
          // that would indicate an "active" turn
          const lineCount = await indicator.locator('svg line').count();
          const circleCount = await indicator.locator('svg circle').count();
          expect(
            lineCount + circleCount,
            'After game ends, turn indicator must not show any mark SVG (X lines or O circle)'
          ).toBe(0);
        }
      } },
      { name: 'after game ends (bot win), indicator does not show robot as the active turn', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachBotWin(page);

        await page.screenshot({ path: `${SCREENSHOTS}/24-no-active-after-bot-win.png` });

        const indicator = page.locator('[data-testid="turn-indicator"]');
        const isVisible = await indicator.isVisible();

        if (isVisible) {
          const lineCount = await indicator.locator('svg line').count();
          const circleCount = await indicator.locator('svg circle').count();
          expect(
            lineCount + circleCount,
            'After bot wins, turn indicator must not show any active-turn mark SVG'
          ).toBe(0);
        }
      } },
      { name: 'result announcement is visible at the same time indicator is neutralised', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);

        await page.screenshot({ path: `${SCREENSHOTS}/26-result-visible-indicator-neutralised.png` });

        const result = page.locator('[data-testid="result-announcement"]');
        await expect(result).toBeVisible();

        const indicator = page.locator('[data-testid="turn-indicator"]');
        const indicatorIsVisible = await indicator.isVisible();

        if (indicatorIsVisible) {
          // If the indicator is still in the DOM while result is shown,
          // it must be empty / contain no active-player mark
          const svgCount = await indicator.locator('svg').count();
          const text = await indicator.innerText();
          const hasActiveMark = svgCount > 0 || text.trim().length > 0;
          expect(
            hasActiveMark,
            'When result is shown, indicator must be empty (no active mark or player picture)'
          ).toBe(false);
        }
        // Result must remain visible
        await expect(result).toBeVisible();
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
// Combined screenshot — owner review of all states
// ════════════════════════════════════════════════════════════════════════════

test('owner review screenshots — child turn, robot turn, bot-thinking, game-over states', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');

  // 1. Child turn (X)
  await page.screenshot({ path: `${SCREENSHOTS}/27-owner-child-turn.png` });

  // 2. Robot turn — immediately after child taps
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(0).click();
  await page.screenshot({ path: `${SCREENSHOTS}/28-owner-robot-turn.png` });

  // 3. After bot moves
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SCREENSHOTS}/29-owner-after-bot.png` });

  // 4. Win state
  await page.addInitScript(() => { (window as any).Math.random = () => 0; });
  await reachPlayerWin(page);
  await page.screenshot({ path: `${SCREENSHOTS}/30-owner-win-state.png` });

  // 5. Bot win state
  await reachBotWin(page);
  await page.screenshot({ path: `${SCREENSHOTS}/31-owner-bot-win-state.png` });

  // 6. Draw state
  await reachDraw(page);
  await page.screenshot({ path: `${SCREENSHOTS}/32-owner-draw-state.png` });

  expect(true).toBe(true);
});
