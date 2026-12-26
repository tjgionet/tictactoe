/**
 * Tests for J-30: Empty cells look visually different during the robot's turn
 * — dimmed and without their raised, tappable appearance.
 *
 * Contract (code under test lives in src/main.ts, src/style.css):
 *   The app is served at http://127.0.0.1:PORT/ (npm start / src/serve.ts).
 *
 *   DOM elements:
 *     [data-testid="board"]              — the game board container
 *     [data-testid="cell"]               — 9 board cells (in order 0–8)
 *     [data-testid="result-announcement"] — game-over result element
 *     [data-testid="new-game"]           — play-again button
 *
 *   During the bot's 0.8–1.2 s delay:
 *     • Every empty cell MUST NOT have the class "cell--tappable".
 *     • Every empty cell MUST have a visual dimming treatment:
 *         either reduced opacity (< 1) OR a class that the CSS uses to
 *         overlay a grey/dark tint (e.g. "cell--bot-turn" or similar).
 *     • The box-shadow on empty cells during bot-turn MUST be absent or
 *       structurally different (e.g. inset) compared to child-turn.
 *     • Filled (marked) cells MUST NOT be affected by the bot-turn treatment.
 *
 *   The CSS class applied during bot-turn:
 *     In the absence of a spec'd name, the implementation is expected to use
 *     a class such as "cell--bot-turn" OR to remove "cell--tappable" AND set
 *     a reduced opacity / overlay.  Tests check observable CSS outcomes rather
 *     than specific class names where possible, but also verify that the class
 *     "cell--tappable" is absent during the bot's turn.
 *
 *   After the bot places its mark:
 *     • All remaining empty cells immediately regain "cell--tappable" and
 *       their normal (raised) box-shadow; dimming is removed.
 *
 *   After play-again:
 *     • All empty cells immediately show the normal tappable style (no dimming).
 *
 * Criteria tested (from J-30 acceptance criteria):
 *   1. During robot delay: empty cells lose cell--tappable and gain dimmed appearance
 *      distinct from child-turn (box-shadow removed/changed, opacity/overlay added).
 *   2. The visual change is detectable in greyscale — structural affordance difference
 *      (box-shadow present vs absent, or opacity change) distinguishes states.
 *   3. Filled (marked) cells are unaffected by the bot-delay treatment.
 *   4. As soon as bot places its mark, remaining empty cells immediately regain
 *      raised/tappable appearance (box-shadow restored, dimming removed).
 *   5. After play-again, empty cells show normal tappable style from the first moment.
 */

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-30/screenshots';
const BOT_TIMEOUT = 2000;

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

const VIEWPORT = { width: 375, height: 667 };

// ── Helpers ───────────────────────────────────────────────────────────────

function cells(page: import('@playwright/test').Page) {
  return page.locator('[data-testid="cell"]');
}

async function firstEmptyIndex(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
    return cs.findIndex(c => c.getAttribute('data-mark') === '');
  });
}

/**
 * Suppress the bot timer so the bot never fires, letting us inspect mid-delay state.
 */
async function suppressBotTimer(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const origST = window.setTimeout.bind(window);
    (window as any).setTimeout = (
      fn: TimerHandler,
      delay?: number,
      ...args: unknown[]
    ): any => {
      if (typeof delay === 'number' && delay >= 500 && delay <= 1500) {
        // Swallow the bot timer
        return 0;
      }
      return origST(fn, delay, ...args);
    };
  });
}

/**
 * Get the visual "tappable" properties of a cell: box-shadow, opacity,
 * className, and computed opacity.
 */
async function getCellVisualState(
  page: import('@playwright/test').Page,
  cellLocator: import('@playwright/test').Locator
) {
  return cellLocator.evaluate((el: HTMLElement) => {
    const cs = window.getComputedStyle(el);
    return {
      boxShadow: cs.boxShadow,
      opacity: cs.opacity,
      className: el.className,
      outlineStyle: cs.outlineStyle,
    };
  });
}

/**
 * Returns true when the cell's visual state indicates it has the raised/tappable
 * affordance: box-shadow is present and cell--tappable class is present.
 */
async function isTappableStyle(
  page: import('@playwright/test').Page,
  cellLocator: import('@playwright/test').Locator
): Promise<boolean> {
  const state = await getCellVisualState(page, cellLocator);
  const hasBoxShadow = state.boxShadow !== 'none' && state.boxShadow !== '';
  const hasTappableClass = state.className.includes('cell--tappable');
  return hasBoxShadow && hasTappableClass;
}

/**
 * Returns true when the cell is visually dimmed: either opacity < 1,
 * or has a CSS class indicating bot-turn treatment (the class must NOT be
 * cell--tappable, since that is the normal-turn class).
 */
async function isDimmedStyle(
  page: import('@playwright/test').Page,
  cellLocator: import('@playwright/test').Locator
): Promise<{ dimmed: boolean; tappableClassAbsent: boolean }> {
  const state = await getCellVisualState(page, cellLocator);
  const opacity = parseFloat(state.opacity);
  const dimmedByOpacity = opacity < 1;
  const tappableClassAbsent = !state.className.includes('cell--tappable');
  return { dimmed: dimmedByOpacity, tappableClassAbsent };
}

// ════════════════════════════════════════════════════════════════════════════
// Criterion 1 — during robot delay: empty cells lose cell--tappable and gain
// a dimmed appearance distinct from child-turn
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-30 criterion 1 — empty cells dimmed during bot delay', () => {

  test('during the bot delay every empty cell loses its raised, tappable look and is dimmed [PRD-006-C1]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'before child tap, empty cells have cell--tappable and normal box-shadow', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        // All 9 cells are empty at start; check each one
        for (let i = 0; i < 9; i++) {
          const mark = await cells(page).nth(i).getAttribute('data-mark');
          expect(mark).toBe('');
          const tappable = await isTappableStyle(page, cells(page).nth(i));
          expect(tappable, `cell ${i} should be tappable at start`).toBe(true);
        }

        await page.screenshot({ path: `${SCREENSHOTS}/01-child-turn-tappable.png` });

      } },
      { name: 'during bot delay, every empty cell loses cell--tappable class', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await suppressBotTimer(page);
        await page.goto('/');

        // Child taps first empty cell
        const idx0 = await firstEmptyIndex(page);
        await cells(page).nth(idx0).click();
        await expect(cells(page).nth(idx0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        await page.screenshot({ path: `${SCREENSHOTS}/02-bot-delay-state.png` });

        // Now during bot delay: every empty cell must NOT have cell--tappable
        const emptyIndices: number[] = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-testid="cell"]'))
            .map((c, i) => ({ i, m: c.getAttribute('data-mark') ?? '' }))
            .filter(({ m }) => m === '')
            .map(({ i }) => i)
        );

        expect(emptyIndices.length).toBeGreaterThan(0);

        for (const idx of emptyIndices) {
          const hasTappable = await cells(page).nth(idx).evaluate(
            (el: HTMLElement) => el.classList.contains('cell--tappable')
          );
          expect(hasTappable, `cell ${idx} must NOT have cell--tappable during bot delay`).toBe(false);
        }

      } },
      { name: 'during bot delay, empty cells have dimmed visual state (opacity < 1 or structural change)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await suppressBotTimer(page);
        await page.goto('/');

        const idx0 = await firstEmptyIndex(page);

        // Capture before state: normal child-turn box-shadow on first empty cell
        const beforeState = await getCellVisualState(page, cells(page).nth(0));
        const beforeBoxShadow = beforeState.boxShadow;
        const beforeOpacity = parseFloat(beforeState.opacity);

        // Child taps
        await cells(page).nth(idx0).click();
        await expect(cells(page).nth(idx0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        await page.screenshot({ path: `${SCREENSHOTS}/03-bot-delay-dimmed.png` });

        // Find an empty cell that was not the one tapped
        const firstEmpty: number = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-testid="cell"]'))
            .findIndex(c => c.getAttribute('data-mark') === '')
        );
        expect(firstEmpty).toBeGreaterThanOrEqual(0);

        const afterState = await getCellVisualState(page, cells(page).nth(firstEmpty));
        const afterOpacity = parseFloat(afterState.opacity);
        const afterBoxShadow = afterState.boxShadow;

        // The dimming treatment must be detectable: either opacity decreased,
        // or box-shadow changed (removed or made inset).
        const opacityReduced = afterOpacity < beforeOpacity;
        const boxShadowChanged = afterBoxShadow !== beforeBoxShadow;

        expect(
          opacityReduced || boxShadowChanged,
          `Empty cells during bot delay must show visual change: ` +
          `opacity ${beforeOpacity} -> ${afterOpacity}, ` +
          `box-shadow "${beforeBoxShadow}" -> "${afterBoxShadow}"`
        ).toBe(true);

      } },
      { name: 'during bot delay, empty cells have no box-shadow (tappable affordance removed)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await suppressBotTimer(page);
        await page.goto('/');

        // Confirm all cells start with box-shadow (tappable)
        const beforeBoxShadow = await cells(page).nth(0).evaluate(
          (el: HTMLElement) => window.getComputedStyle(el).boxShadow
        );
        expect(beforeBoxShadow, 'cells should start with a box-shadow').not.toBe('none');

        const idx0 = await firstEmptyIndex(page);
        await cells(page).nth(idx0).click();
        await expect(cells(page).nth(idx0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        await page.screenshot({ path: `${SCREENSHOTS}/04-bot-delay-no-shadow.png` });

        // Check every remaining empty cell has no box-shadow during bot delay
        const emptyIndices: number[] = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-testid="cell"]'))
            .map((c, i) => ({ i, m: c.getAttribute('data-mark') ?? '' }))
            .filter(({ m }) => m === '')
            .map(({ i }) => i)
        );

        for (const idx of emptyIndices) {
          const shadow = await cells(page).nth(idx).evaluate(
            (el: HTMLElement) => window.getComputedStyle(el).boxShadow
          );
          expect(
            shadow,
            `cell ${idx} box-shadow must be 'none' during bot delay`
          ).toBe('none');
        }

      } },
      { name: 'during bot delay, the dimmed state is distinct from normal child-turn — multiple cells confirmed', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await suppressBotTimer(page);
        await page.goto('/');

        // Capture child-turn state for cells 1 and 2 before any tap
        const childTurnStates = await Promise.all(
          [1, 2, 3].map(i => getCellVisualState(page, cells(page).nth(i)))
        );

        // Child taps cell 0
        await cells(page).nth(0).click();
        await expect(cells(page).nth(0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        await page.screenshot({ path: `${SCREENSHOTS}/05-bot-turn-multi-cell.png` });

        // Compare bot-delay state to child-turn state for cells 1–3
        for (let rel = 0; rel < 3; rel++) {
          const idx = rel + 1;
          const botState = await getCellVisualState(page, cells(page).nth(idx));

          const childBoxShadow = childTurnStates[rel].boxShadow;
          const botBoxShadow = botState.boxShadow;
          const childOpacity = parseFloat(childTurnStates[rel].opacity);
          const botOpacity = parseFloat(botState.opacity);
          const childTappable = childTurnStates[rel].className.includes('cell--tappable');
          const botTappable = botState.className.includes('cell--tappable');

          // At least one structural property must differ between child-turn and bot-turn
          const structuralChange =
            (childBoxShadow !== botBoxShadow) ||
            (childOpacity !== botOpacity) ||
            (childTappable !== botTappable);

          expect(
            structuralChange,
            `cell ${idx}: bot-delay state must differ from child-turn ` +
            `(shadow: "${childBoxShadow}"->"${botBoxShadow}", ` +
            `opacity: ${childOpacity}->${botOpacity}, ` +
            `tappable: ${childTappable}->${botTappable})`
          ).toBe(true);
        }

      } },
      { name: 'the same empty cell looks structurally different between child-turn and bot-delay', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await suppressBotTimer(page);
        await page.goto('/');

        // Pick cell 2 — it starts empty and will remain empty through the bot delay
        const targetCell = cells(page).nth(2);

        // State in child turn (before any move)
        const childState = await getCellVisualState(page, targetCell);

        // Child taps cell 0 — enters bot delay, cell 2 stays empty
        await cells(page).nth(0).click();
        await expect(cells(page).nth(0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        // State in bot delay
        const botState = await getCellVisualState(page, targetCell);

        await page.screenshot({ path: `${SCREENSHOTS}/20-cell2-child-vs-bot.png` });

        // At least one structural property must differ
        const shadowDiffers = childState.boxShadow !== botState.boxShadow;
        const opacityDiffers = childState.opacity !== botState.opacity;
        const classDiffers = childState.className !== botState.className;

        expect(
          shadowDiffers || opacityDiffers || classDiffers,
          `Cell 2 must look structurally different in child-turn vs bot-delay:\n` +
          `  child: shadow="${childState.boxShadow}" opacity=${childState.opacity} class="${childState.className}"\n` +
          `  bot:   shadow="${botState.boxShadow}" opacity=${botState.opacity} class="${botState.className}"`
        ).toBe(true);

        // Child turn must have cell--tappable, bot delay must not
        expect(childState.className.includes('cell--tappable'), 'child-turn: cell--tappable present').toBe(true);
        expect(botState.className.includes('cell--tappable'), 'bot-delay: cell--tappable absent').toBe(false);

      } },
      { name: 'full lifecycle: child-turn → bot-delay → child-turn styles for a single empty cell', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        // Check cell 2: empty throughout first round (bot takes cell 1 with Math.random=0)
        const targetIdx = 2;
        const target = cells(page).nth(targetIdx);

        // Phase 1: child-turn
        const phase1 = await getCellVisualState(page, target);
        expect(phase1.className.includes('cell--tappable'), 'phase1: cell--tappable').toBe(true);
        expect(phase1.boxShadow, 'phase1: has box-shadow').not.toBe('none');

        await page.screenshot({ path: `${SCREENSHOTS}/21-lifecycle-phase1-child.png` });

        // Child taps cell 0 → enters bot delay
        await cells(page).nth(0).click();
        await expect(cells(page).nth(0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        // Phase 2: bot-delay (observed synchronously after the click)
        const phase2 = await getCellVisualState(page, target);
        expect(phase2.className.includes('cell--tappable'), 'phase2: cell--tappable absent').toBe(false);

        await page.screenshot({ path: `${SCREENSHOTS}/22-lifecycle-phase2-bot.png` });

        // Wait for bot to fire (places O at cell 1)
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );

        const isOver = await page.evaluate(() => {
          const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
          return r !== null && r.style.display !== 'none';
        });

        if (!isOver) {
          // Phase 3: child-turn again
          const phase3 = await getCellVisualState(page, target);
          expect(phase3.className.includes('cell--tappable'), 'phase3: cell--tappable restored').toBe(true);
          expect(phase3.boxShadow, 'phase3: box-shadow restored').not.toBe('none');

          await page.screenshot({ path: `${SCREENSHOTS}/23-lifecycle-phase3-child-again.png` });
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
// Criterion 2 — visual change detectable in greyscale (structural, not colour)
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-30 criterion 2 — greyscale-detectable structural difference', () => {

  test('the bot-delay look of empty cells differs by shadow or opacity, not colour alone [PRD-006-C2]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'the distinguishing cue between child-turn and bot-turn is box-shadow or opacity — not colour alone', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await suppressBotTimer(page);
        await page.goto('/');

        // Capture child-turn state
        const childShadow = await cells(page).nth(1).evaluate(
          (el: HTMLElement) => window.getComputedStyle(el).boxShadow
        );
        const childOpacity = await cells(page).nth(1).evaluate(
          (el: HTMLElement) => parseFloat(window.getComputedStyle(el).opacity)
        );

        // Child taps cell 0, entering bot delay
        await cells(page).nth(0).click();
        await expect(cells(page).nth(0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        const botShadow = await cells(page).nth(1).evaluate(
          (el: HTMLElement) => window.getComputedStyle(el).boxShadow
        );
        const botOpacity = await cells(page).nth(1).evaluate(
          (el: HTMLElement) => parseFloat(window.getComputedStyle(el).opacity)
        );

        await page.screenshot({ path: `${SCREENSHOTS}/06-greyscale-cue.png` });

        // box-shadow removed (child had shadow, bot-delay has none)
        // OR opacity reduced (greyscale-visible dimming)
        const shadowDiffers = childShadow !== botShadow;
        const opacityDiffers = Math.abs(childOpacity - botOpacity) > 0.01;

        expect(
          shadowDiffers || opacityDiffers,
          `Greyscale-detectable structural change required: ` +
          `shadow child="${childShadow}" bot="${botShadow}", ` +
          `opacity child=${childOpacity} bot=${botOpacity}`
        ).toBe(true);

        // If using opacity: bot opacity must be < 1
        if (opacityDiffers) {
          expect(botOpacity, 'bot-delay opacity must be less than 1 (dimmed)').toBeLessThan(1);
        }
        // If using shadow: bot shadow must be none (or inset, structurally different)
        if (shadowDiffers && !opacityDiffers) {
          // The child-turn shadow must be a raised shadow (not none)
          expect(childShadow, 'child-turn must have a box-shadow').not.toBe('none');
          // The bot-delay shadow should be none or inset
          const isNone = botShadow === 'none' || botShadow === '';
          const isInset = botShadow.startsWith('inset');
          expect(
            isNone || isInset,
            `bot-delay box-shadow must be none or inset: "${botShadow}"`
          ).toBe(true);
        }

      } },
      { name: 'the cell--tappable class absent during bot-delay confirms structural affordance removal', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await suppressBotTimer(page);
        await page.goto('/');

        // Confirm child-turn has cell--tappable
        const childHasTappable = await cells(page).nth(1).evaluate(
          (el: HTMLElement) => el.classList.contains('cell--tappable')
        );
        expect(childHasTappable, 'child-turn: cell--tappable must be present').toBe(true);

        // Enter bot delay
        await cells(page).nth(0).click();
        await expect(cells(page).nth(0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        // bot-delay: cell--tappable must be absent
        const botHasTappable = await cells(page).nth(1).evaluate(
          (el: HTMLElement) => el.classList.contains('cell--tappable')
        );
        expect(botHasTappable, 'bot-delay: cell--tappable must be absent').toBe(false);

        await page.screenshot({ path: `${SCREENSHOTS}/07-tappable-absent-bot.png` });

      } },
      { name: 'the same empty cell looks structurally different between child-turn and bot-delay', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await suppressBotTimer(page);
        await page.goto('/');

        // Pick cell 2 — it starts empty and will remain empty through the bot delay
        const targetCell = cells(page).nth(2);

        // State in child turn (before any move)
        const childState = await getCellVisualState(page, targetCell);

        // Child taps cell 0 — enters bot delay, cell 2 stays empty
        await cells(page).nth(0).click();
        await expect(cells(page).nth(0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        // State in bot delay
        const botState = await getCellVisualState(page, targetCell);

        await page.screenshot({ path: `${SCREENSHOTS}/20-cell2-child-vs-bot.png` });

        // At least one structural property must differ
        const shadowDiffers = childState.boxShadow !== botState.boxShadow;
        const opacityDiffers = childState.opacity !== botState.opacity;
        const classDiffers = childState.className !== botState.className;

        expect(
          shadowDiffers || opacityDiffers || classDiffers,
          `Cell 2 must look structurally different in child-turn vs bot-delay:\n` +
          `  child: shadow="${childState.boxShadow}" opacity=${childState.opacity} class="${childState.className}"\n` +
          `  bot:   shadow="${botState.boxShadow}" opacity=${botState.opacity} class="${botState.className}"`
        ).toBe(true);

        // Child turn must have cell--tappable, bot delay must not
        expect(childState.className.includes('cell--tappable'), 'child-turn: cell--tappable present').toBe(true);
        expect(botState.className.includes('cell--tappable'), 'bot-delay: cell--tappable absent').toBe(false);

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
// Criterion 3 — filled (marked) cells are unaffected by bot-delay treatment
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-30 criterion 3 — filled cells unaffected during bot delay', () => {

  test('filled cells look the same during the bot delay as during the child turn [PRD-006-C3]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'the X cell the child just placed looks the same during and after bot delay', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        const idx0 = await firstEmptyIndex(page);
        await cells(page).nth(idx0).click();
        await expect(cells(page).nth(idx0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        // State of the X cell during bot delay
        const duringDelay = await getCellVisualState(page, cells(page).nth(idx0));

        await page.screenshot({ path: `${SCREENSHOTS}/08-x-cell-during-delay.png` });

        // The X cell must NOT have cell--tappable
        expect(
          duringDelay.className.includes('cell--tappable'),
          'X cell must not have cell--tappable (it was always absent for filled cells)'
        ).toBe(false);

        // Wait for bot to place O
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );

        // State of the X cell after bot places O
        const afterBot = await getCellVisualState(page, cells(page).nth(idx0));

        await page.screenshot({ path: `${SCREENSHOTS}/09-x-cell-after-bot.png` });

        // The filled X cell's visual properties must not have changed between
        // during-delay and after-bot.
        expect(duringDelay.boxShadow, 'X cell box-shadow unchanged').toBe(afterBot.boxShadow);
        expect(duringDelay.opacity, 'X cell opacity unchanged').toBe(afterBot.opacity);

      } },
      { name: 'during bot delay, filled cells do not gain opacity reduction or overlay', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await suppressBotTimer(page);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        // Play round 1 so we have both X and O cells
        const idx0 = await firstEmptyIndex(page);
        await cells(page).nth(idx0).click();
        await expect(cells(page).nth(idx0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        // Now in bot delay: X cell must have full opacity
        const xOpacity = await cells(page).nth(idx0).evaluate(
          (el: HTMLElement) => parseFloat(window.getComputedStyle(el).opacity)
        );
        expect(xOpacity, 'X cell must have opacity=1 during bot delay').toBe(1);

        // X cell must not have cell--tappable (it never should for filled cells)
        const xTappable = await cells(page).nth(idx0).evaluate(
          (el: HTMLElement) => el.classList.contains('cell--tappable')
        );
        expect(xTappable, 'X cell must not have cell--tappable').toBe(false);

        await page.screenshot({ path: `${SCREENSHOTS}/10-filled-unaffected-delay.png` });

      } },
      { name: 'after a second round: previously placed O cell looks the same during next bot delay', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        // Round 1: child taps 0, bot places at 1 (Math.random=0 → first empty)
        const idx0 = await firstEmptyIndex(page);
        await cells(page).nth(idx0).click();
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );

        const isOver = await page.evaluate(() => {
          const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
          return r !== null && r.style.display !== 'none';
        });
        if (isOver) return; // skip if game ended

        // Find the O cell index
        const oCellIdx: number = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-testid="cell"]'))
            .findIndex(c => c.getAttribute('data-mark') === 'O')
        );
        expect(oCellIdx).toBeGreaterThanOrEqual(0);

        // Round 2: child taps next empty cell, entering second bot delay
        const idx2 = await firstEmptyIndex(page);
        await cells(page).nth(idx2).click();
        await expect(cells(page).nth(idx2)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        // O cell from round 1 must have opacity=1 during second bot delay
        const oOpacity = await cells(page).nth(oCellIdx).evaluate(
          (el: HTMLElement) => parseFloat(window.getComputedStyle(el).opacity)
        );
        expect(oOpacity, 'O cell must have opacity=1 during bot delay').toBe(1);

        // O cell must not have cell--tappable
        const oTappable = await cells(page).nth(oCellIdx).evaluate(
          (el: HTMLElement) => el.classList.contains('cell--tappable')
        );
        expect(oTappable, 'O cell must not have cell--tappable').toBe(false);

        await page.screenshot({ path: `${SCREENSHOTS}/11-o-cell-unaffected-round2.png` });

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
// Criterion 4 — as soon as bot places mark, remaining empty cells immediately
// regain raised/tappable appearance
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-30 criterion 4 — tappable style restored immediately after bot places mark', () => {

  test('as soon as the bot places its mark, empty cells look tappable again [PRD-006-C4]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'immediately after bot places O, all remaining empty cells have cell--tappable', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        const idx0 = await firstEmptyIndex(page);
        await cells(page).nth(idx0).click();

        // Wait for bot to place O
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );

        const isOver = await page.evaluate(() => {
          const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
          return r !== null && r.style.display !== 'none';
        });

        await page.screenshot({ path: `${SCREENSHOTS}/12-after-bot-move.png` });

        if (!isOver) {
          // Every remaining empty cell must have cell--tappable immediately
          const emptyIndices: number[] = await page.evaluate(() =>
            Array.from(document.querySelectorAll('[data-testid="cell"]'))
              .map((c, i) => ({ i, m: c.getAttribute('data-mark') ?? '' }))
              .filter(({ m }) => m === '')
              .map(({ i }) => i)
          );

          expect(emptyIndices.length, 'must have empty cells after first round').toBeGreaterThan(0);

          for (const idx of emptyIndices) {
            const hasTappable = await cells(page).nth(idx).evaluate(
              (el: HTMLElement) => el.classList.contains('cell--tappable')
            );
            expect(
              hasTappable,
              `cell ${idx} must have cell--tappable immediately after bot places O`
            ).toBe(true);
          }
        }

      } },
      { name: 'immediately after bot places O, remaining empty cells have box-shadow restored', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        // Capture box-shadow of an empty cell during child turn (baseline)
        const baselineShadow = await cells(page).nth(1).evaluate(
          (el: HTMLElement) => window.getComputedStyle(el).boxShadow
        );
        expect(baselineShadow, 'baseline: empty cells should have box-shadow').not.toBe('none');

        const idx0 = await firstEmptyIndex(page);
        await cells(page).nth(idx0).click();

        // Wait for bot
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );

        const isOver = await page.evaluate(() => {
          const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
          return r !== null && r.style.display !== 'none';
        });

        await page.screenshot({ path: `${SCREENSHOTS}/13-shadow-restored-after-bot.png` });

        if (!isOver) {
          // Pick an empty cell
          const emptyIdx: number = await page.evaluate(() =>
            Array.from(document.querySelectorAll('[data-testid="cell"]'))
              .findIndex(c => c.getAttribute('data-mark') === '')
          );
          expect(emptyIdx).toBeGreaterThanOrEqual(0);

          const restoredShadow = await cells(page).nth(emptyIdx).evaluate(
            (el: HTMLElement) => window.getComputedStyle(el).boxShadow
          );

          expect(
            restoredShadow,
            `box-shadow must be restored after bot places mark: got "${restoredShadow}"`
          ).not.toBe('none');
        }

      } },
      { name: 'after bot places O, dimming (reduced opacity) is removed from empty cells', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        const idx0 = await firstEmptyIndex(page);
        await cells(page).nth(idx0).click();

        // Wait for bot
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );

        const isOver = await page.evaluate(() => {
          const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
          return r !== null && r.style.display !== 'none';
        });

        if (!isOver) {
          const emptyIdx: number = await page.evaluate(() =>
            Array.from(document.querySelectorAll('[data-testid="cell"]'))
              .findIndex(c => c.getAttribute('data-mark') === '')
          );

          const opacity = await cells(page).nth(emptyIdx).evaluate(
            (el: HTMLElement) => parseFloat(window.getComputedStyle(el).opacity)
          );

          expect(opacity, 'opacity must be 1 (not dimmed) after bot places mark').toBe(1);
        }

        await page.screenshot({ path: `${SCREENSHOTS}/14-opacity-restored-after-bot.png` });

      } },
      { name: 'no extra interaction needed: style restores as a direct result of bot placing its mark', run: async (page) => {
        // We verify that the style is restored without us clicking anything.
        // After bot fires, we do NOT click anything, just observe.
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        const idx0 = await firstEmptyIndex(page);
        await cells(page).nth(idx0).click();

        // Wait for bot to place O
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );

        // We deliberately do NOT perform any extra interaction.
        // If the style is restored, we should see cell--tappable on empty cells.
        const isOver = await page.evaluate(() => {
          const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
          return r !== null && r.style.display !== 'none';
        });

        await page.screenshot({ path: `${SCREENSHOTS}/15-auto-restored-no-extra-tap.png` });

        if (!isOver) {
          const emptyWithTappable: number = await page.evaluate(() =>
            Array.from(document.querySelectorAll('[data-testid="cell"]'))
              .filter(c => c.getAttribute('data-mark') === '' && (c as HTMLElement).classList.contains('cell--tappable'))
              .length
          );
          expect(
            emptyWithTappable,
            'at least one empty cell must have cell--tappable without any extra tap'
          ).toBeGreaterThan(0);
        }

      } },
      { name: 'full lifecycle: child-turn → bot-delay → child-turn styles for a single empty cell', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        // Check cell 2: empty throughout first round (bot takes cell 1 with Math.random=0)
        const targetIdx = 2;
        const target = cells(page).nth(targetIdx);

        // Phase 1: child-turn
        const phase1 = await getCellVisualState(page, target);
        expect(phase1.className.includes('cell--tappable'), 'phase1: cell--tappable').toBe(true);
        expect(phase1.boxShadow, 'phase1: has box-shadow').not.toBe('none');

        await page.screenshot({ path: `${SCREENSHOTS}/21-lifecycle-phase1-child.png` });

        // Child taps cell 0 → enters bot delay
        await cells(page).nth(0).click();
        await expect(cells(page).nth(0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        // Phase 2: bot-delay (observed synchronously after the click)
        const phase2 = await getCellVisualState(page, target);
        expect(phase2.className.includes('cell--tappable'), 'phase2: cell--tappable absent').toBe(false);

        await page.screenshot({ path: `${SCREENSHOTS}/22-lifecycle-phase2-bot.png` });

        // Wait for bot to fire (places O at cell 1)
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );

        const isOver = await page.evaluate(() => {
          const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
          return r !== null && r.style.display !== 'none';
        });

        if (!isOver) {
          // Phase 3: child-turn again
          const phase3 = await getCellVisualState(page, target);
          expect(phase3.className.includes('cell--tappable'), 'phase3: cell--tappable restored').toBe(true);
          expect(phase3.boxShadow, 'phase3: box-shadow restored').not.toBe('none');

          await page.screenshot({ path: `${SCREENSHOTS}/23-lifecycle-phase3-child-again.png` });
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
// Criterion 5 — after play-again, empty cells show tappable style immediately
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-30 criterion 5 — normal tappable style from first moment after play-again', () => {

  test('after play-again, empty cells look tappable from the first moment [PRD-006-C5]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'after play-again tap, all 9 cells immediately have cell--tappable', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');
        const c = cells(page);
        const result = page.locator('[data-testid="result-announcement"]');
        const newGameBtn = page.locator('[data-testid="new-game"]');

        // Drive game to conclusion
        // Math.random=0 → bot picks first empty.
        // X:0, O:1, X:2, O:3, X:4, O:5, X:6 → X wins [2,4,6]
        await c.nth(0).click();
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );
        const over1 = await result.isVisible();
        if (!over1) {
          await c.nth(2).click();
          await page.waitForFunction(
            () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 2,
            { timeout: BOT_TIMEOUT }
          );
        }
        const over2 = await result.isVisible();
        if (!over2) {
          await c.nth(4).click();
          await page.waitForFunction(
            () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 3,
            { timeout: BOT_TIMEOUT }
          );
        }
        const over3 = await result.isVisible();
        if (!over3) {
          await c.nth(6).click();
          await expect(result).toBeVisible({ timeout: BOT_TIMEOUT });
        }

        await page.screenshot({ path: `${SCREENSHOTS}/16-before-play-again.png` });

        // Press play-again
        await newGameBtn.click();

        // Immediately after: all 9 cells must be empty AND have cell--tappable
        const count = await c.count();
        expect(count).toBe(9);

        for (let i = 0; i < 9; i++) {
          const mark = await c.nth(i).getAttribute('data-mark');
          expect(mark, `cell ${i} must be empty`).toBe('');

          const hasTappable = await c.nth(i).evaluate(
            (el: HTMLElement) => el.classList.contains('cell--tappable')
          );
          expect(
            hasTappable,
            `cell ${i} must have cell--tappable immediately after play-again`
          ).toBe(true);
        }

        await page.screenshot({ path: `${SCREENSHOTS}/17-after-play-again.png` });

      } },
      { name: 'after play-again, all 9 cells immediately have box-shadow (no dimming)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');
        const c = cells(page);
        const result = page.locator('[data-testid="result-announcement"]');
        const newGameBtn = page.locator('[data-testid="new-game"]');

        // Drive to game over
        await c.nth(0).click();
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT }
        );
        const over1 = await result.isVisible();
        if (!over1) {
          await c.nth(2).click();
          await page.waitForFunction(
            () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 2,
            { timeout: BOT_TIMEOUT }
          );
        }
        const over2 = await result.isVisible();
        if (!over2) {
          await c.nth(4).click();
          await page.waitForFunction(
            () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 3,
            { timeout: BOT_TIMEOUT }
          );
        }
        const over3 = await result.isVisible();
        if (!over3) {
          await c.nth(6).click();
          await expect(result).toBeVisible({ timeout: BOT_TIMEOUT });
        }

        await newGameBtn.click();

        // All 9 empty cells must have box-shadow immediately
        for (let i = 0; i < 9; i++) {
          const shadow = await c.nth(i).evaluate(
            (el: HTMLElement) => window.getComputedStyle(el).boxShadow
          );
          expect(
            shadow,
            `cell ${i} box-shadow must be present (not none) immediately after play-again`
          ).not.toBe('none');
        }

        // All 9 empty cells must have opacity=1 (no dimming)
        for (let i = 0; i < 9; i++) {
          const opacity = await c.nth(i).evaluate(
            (el: HTMLElement) => parseFloat(window.getComputedStyle(el).opacity)
          );
          expect(opacity, `cell ${i} opacity must be 1 after play-again`).toBe(1);
        }

        await page.screenshot({ path: `${SCREENSHOTS}/18-play-again-no-dimming.png` });

      } },
      { name: 'after play-again, the board is NOT in bot-delay visual state before any tap', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');
        const c = cells(page);
        const result = page.locator('[data-testid="result-announcement"]');
        const newGameBtn = page.locator('[data-testid="new-game"]');

        // Drive the game to a real end: tap the first empty cell, wait for the bot, until the result shows (owner,
        // 2026-12-23: the earlier version expected a result after two of the child's moves, which no game reaches).
        const deadline = Date.now() + 30_000;
        while (!(await result.isVisible()) && Date.now() < deadline) {
          const marks = await c.evaluateAll((els) => els.map((el) => el.getAttribute('data-mark')));
          const empty = marks.indexOf('');
          if (empty === -1) break;
          const os = marks.filter((m) => m === 'O').length;
          await c.nth(empty).click();
          await page.waitForFunction(
            (n) => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length > n
              || !!document.querySelector('[data-testid="result-announcement"]')?.textContent?.trim(),
            os, { timeout: BOT_TIMEOUT + 1000 },
          );
        }
        await expect(result).toBeVisible({ timeout: BOT_TIMEOUT + 1000 });

        await newGameBtn.click();

        // All cells must have cell--tappable (not bot-delay state)
        // Check that none have the dimming / no-shadow state
        let allTappable = true;
        for (let i = 0; i < 9; i++) {
          const hasTappable = await c.nth(i).evaluate(
            (el: HTMLElement) => el.classList.contains('cell--tappable')
          );
          if (!hasTappable) allTappable = false;
        }

        expect(allTappable, 'all cells must have cell--tappable before first tap after play-again').toBe(true);

        await page.screenshot({ path: `${SCREENSHOTS}/19-play-again-not-bot-state.png` });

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
// Combined: compare empty cell across its two states (child-turn vs bot-delay)
// for a holistic affordance-removal check
// ════════════════════════════════════════════════════════════════════════════

// Each combined test named two criteria; it is now a case in each one's test above (one test per criterion, kit 0.19.0).
