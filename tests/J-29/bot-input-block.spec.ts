/**
 * Tests for J-29: Block child board input during the bot's delay turn and show
 * the robot's turn indicator for the full wait.
 *
 * Contract (code under test lives in src/main.ts, src/style.css, src/gameLogic.ts):
 *   The app is served at http://127.0.0.1:PORT/ (npm start / src/serve.ts).
 *
 *   DOM elements:
 *     [data-testid="board"]                — the game board container
 *     [data-testid="cell"]                 — 9 board cells (in order 0–8)
 *     [data-testid="turn-indicator"]       — whose-turn panel
 *     [data-testid="result-announcement"] — game-over result element
 *     [data-testid="new-game"]             — play-again button
 *
 *   The bot fires after a delay of 0.8–1.2 s.  While it is pending:
 *     • boardDisabled = true  → clicking any empty cell is a no-op
 *     • turn indicator shows the robot picture + O SVG (circle)
 *   After the bot places its mark:
 *     • boardDisabled = false → child can tap again
 *     • turn indicator reverts to child picture + X SVG (lines)
 *   Win / loss / draw detection continues to run correctly.
 *
 * Criteria tested:
 *   1. Tapping any board cell during bot delay does not place a mark and
 *      does not shorten the delay.
 *   2. The turn indicator shows the robot's picture and O mark for the ENTIRE
 *      delay period (from the moment the child's mark lands until the bot places).
 *   3. After the bot places its mark the indicator reverts to child and the
 *      board accepts taps again.
 *   4. Win, loss, and draw detection still runs correctly after the delayed
 *      bot move.
 *   5. All PRD-001–PRD-004 behaviour (player move, bot move, win detection,
 *      turn indicator, picture-only UI, accessibility) continues to work.
 */

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-29/screenshots';
const BOT_TIMEOUT = 2000; // generous — bot fires within 0.8–1.2 s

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

async function countMark(
  page: import('@playwright/test').Page,
  mark: string
): Promise<number> {
  return page
    .locator(`[data-testid="cell"][data-mark="${mark}"]`)
    .count();
}

/** Suppress the bot timer so the bot never fires, letting us inspect mid-delay state. */
async function suppressBotTimer(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const origST = (window as any).setTimeout.bind(window);
    (window as any).__origSetTimeout = origST;
    // Replace setTimeout globally BEFORE any script runs.
    // Bot timers are created with delay ~1000 ms (800–1200 ms range).
    (window as any).setTimeout = (
      fn: TimerHandler,
      delay?: number,
      ...args: unknown[]
    ): ReturnType<typeof setTimeout> => {
      if (typeof delay === 'number' && delay >= 500 && delay <= 1500) {
        // Swallow the bot timer — return a dummy id
        return 0 as unknown as ReturnType<typeof setTimeout>;
      }
      return origST(fn, delay, ...args);
    };
  });
}

/** Wait for the bot to place its O mark (or the game to end). */
async function waitForBotOrGameOver(page: import('@playwright/test').Page, prevOCount: number) {
  await page.waitForFunction(
    (expected: number) => {
      const oCount = document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length;
      const result = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
      const hasResult = result !== null && result.style.display !== 'none';
      return oCount > expected || hasResult;
    },
    prevOCount,
    { timeout: BOT_TIMEOUT }
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Criterion 1 — tapping during bot delay does NOT place a mark
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-29 criterion 1 — board input blocked during bot delay', () => {

  test('tapping any empty cell immediately after child move does not place a second X [PRD-005-C4]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    const idx0 = await firstEmptyIndex(page);
    await cells(page).nth(idx0).click();
    await expect(cells(page).nth(idx0)).toHaveAttribute('data-mark', 'X');

    // Immediately try every other empty cell — none should accept a tap
    const emptyIndices: number[] = await page.evaluate(() => {
      const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
      return cs
        .map((c, i) => ({ i, mark: c.getAttribute('data-mark') }))
        .filter(({ mark }) => mark === '')
        .map(({ i }) => i);
    });

    for (const idx of emptyIndices) {
      await cells(page).nth(idx).click({ force: false }).catch(() => {});
    }

    // X count must still be exactly 1
    const xCount = await countMark(page, 'X');
    expect(xCount).toBe(1);

    await page.screenshot({ path: `${SCREENSHOTS}/01-no-extra-x-during-delay.png` });
  });

  test('tapping the same cell multiple times during delay still places only one mark [PRD-005-C4]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    const idx0 = await firstEmptyIndex(page);
    await cells(page).nth(idx0).click();

    // Spam-click the same (now-X) cell; also click other empty cells
    for (let attempt = 0; attempt < 5; attempt++) {
      await cells(page).nth(idx0).click({ force: false }).catch(() => {});
    }

    const xCount = await countMark(page, 'X');
    expect(xCount).toBe(1);

    // Wait for bot so we know the round completed cleanly
    const prevO = await countMark(page, 'O');
    await waitForBotOrGameOver(page, prevO);

    await page.screenshot({ path: `${SCREENSHOTS}/02-spam-click-only-one-x.png` });
  });

  test('tapping during delay does NOT shorten the delay (bot fires no sooner than 0.8 s) [PRD-005-C4]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    const idx0 = await firstEmptyIndex(page);
    const t0 = Date.now();
    await cells(page).nth(idx0).click();

    // Spam all empty cells during the delay
    const empties: number[] = await page.evaluate(() => {
      const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
      return cs
        .map((c, i) => ({ i, m: c.getAttribute('data-mark') ?? '' }))
        .filter(({ m }) => m === '')
        .map(({ i }) => i);
    });
    for (const idx of empties) {
      await cells(page).nth(idx).click({ force: false }).catch(() => {});
    }

    // Wait for bot to place O
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
      { timeout: BOT_TIMEOUT }
    );
    const elapsed = Date.now() - t0;

    // Bot must not have fired before 0.8 s even with extra taps
    expect(elapsed).toBeGreaterThanOrEqual(800);

    await page.screenshot({ path: `${SCREENSHOTS}/03-delay-not-shortened.png` });
  });

  test('after bot fires, next tap places X (board re-enabled) [PRD-005-C6]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.goto('/');

    // Round 1
    const idx0 = await firstEmptyIndex(page);
    await cells(page).nth(idx0).click();
    // Wait for bot O
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
      { timeout: BOT_TIMEOUT }
    );

    // Check if game is over (might be a win/draw)
    const isOver = await page.evaluate(() => {
      const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
      return r ? r.style.display !== 'none' : false;
    });
    if (isOver) return;

    // Now the board should accept taps again — click the next empty cell
    const idx1 = await firstEmptyIndex(page);
    expect(idx1).toBeGreaterThanOrEqual(0);
    await cells(page).nth(idx1).click();
    await expect(cells(page).nth(idx1)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

    await page.screenshot({ path: `${SCREENSHOTS}/04-board-re-enabled-after-bot.png` });
  });

  test('during bot delay the cell the child tapped is marked X and no second X appears [PRD-005-C4]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    // Suppress bot timer so we have full control of mid-delay state
    await suppressBotTimer(page);
    await page.goto('/');

    const idx0 = await firstEmptyIndex(page);
    await cells(page).nth(idx0).click();

    // X should land immediately
    await expect(cells(page).nth(idx0)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

    // Try tapping all remaining empty cells
    const empties: number[] = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('[data-testid="cell"]'))
        .map((c, i) => ({ i, m: c.getAttribute('data-mark') ?? '' }))
        .filter(({ m }) => m === '')
        .map(({ i }) => i);
    });
    for (const idx of empties) {
      await cells(page).nth(idx).click({ force: false }).catch(() => {});
    }

    // Board state: exactly 1 X, 0 O
    const xCount = await countMark(page, 'X');
    const oCount = await countMark(page, 'O');
    expect(xCount).toBe(1);
    expect(oCount).toBe(0);

    await page.screenshot({ path: `${SCREENSHOTS}/05-mid-delay-state.png` });
  });

});

// ════════════════════════════════════════════════════════════════════════════
// Criterion 2 — indicator shows robot picture + O mark for the ENTIRE delay
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-29 criterion 2 — robot indicator shown for full delay', () => {

  test('indicator switches to robot (circle SVG) the instant the child tap is processed [PRD-005-C5]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    const idx0 = await firstEmptyIndex(page);
    const indicator = page.locator('[data-testid="turn-indicator"]');

    // Before tap: indicator shows X (lines)
    const linesBefore = await indicator.locator('svg line').count();
    const circlesBefore = await indicator.locator('svg circle').count();
    expect(linesBefore).toBeGreaterThanOrEqual(2);
    expect(circlesBefore).toBe(0);

    await cells(page).nth(idx0).click();
    // No await here — check state immediately (synchronous React-like DOM update)

    await page.screenshot({ path: `${SCREENSHOTS}/06-indicator-switches-to-robot-instantly.png` });

    // Indicator must already show O (circle), not X (lines)
    const circlesAfter = await indicator.locator('svg circle').count();
    const linesAfter = await indicator.locator('svg line').count();
    expect(circlesAfter).toBeGreaterThanOrEqual(1);
    expect(linesAfter).toBe(0);
  });

  test('indicator shows robot (circle SVG) throughout the bot delay (not just at start) [PRD-005-C5]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    // Slow the bot timer way down so we can sample mid-delay
    await page.addInitScript(() => {
      const origST = window.setTimeout.bind(window);
      (window as any).setTimeout = (
        fn: TimerHandler,
        delay?: number,
        ...args: unknown[]
      ): any => { // the browser's setTimeout returns a number, not Node's Timeout (owner, 2026-12-22)
        // Bot timer: replace its delay with 1500 ms so we have a 600 ms window to sample
        if (typeof delay === 'number' && delay >= 500 && delay <= 1500) {
          return origST(fn, 1500, ...args);
        }
        return origST(fn, delay, ...args);
      };
    });
    await page.goto('/');

    const idx0 = await firstEmptyIndex(page);
    const indicator = page.locator('[data-testid="turn-indicator"]');

    await cells(page).nth(idx0).click();

    // Sample the indicator at ~200 ms and ~700 ms into the delay
    // The bot fires at 1500 ms, so both samples should still show O
    const deadline = Date.now() + 1200;
    const checkRobot = async (label: string) => {
      const circles = await indicator.locator('svg circle').count();
      const lines = await indicator.locator('svg line').count();
      expect(circles, `${label}: indicator must show O circle`).toBeGreaterThanOrEqual(1);
      expect(lines, `${label}: indicator must not show X lines`).toBe(0);
    };

    // Sample 1 — early in delay
    await page.waitForFunction(
      () => Date.now() > (window as any).__sample1Time,
      undefined,
      { timeout: 500 }
    ).catch(() => {});
    await page.evaluate(() => { (window as any).__sample1Time = Date.now() + 300; });
    await page.waitForTimeout(300);
    await checkRobot('sample-1 (300ms into delay)');
    await page.screenshot({ path: `${SCREENSHOTS}/07-indicator-robot-early-delay.png` });

    // Sample 2 — if still before deadline
    if (Date.now() < deadline) {
      await page.waitForTimeout(300);
      const stillPending = await page.evaluate(() =>
        document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length === 0
      );
      if (stillPending) {
        await checkRobot('sample-2 (600ms into delay)');
        await page.screenshot({ path: `${SCREENSHOTS}/08-indicator-robot-mid-delay.png` });
      }
    }
  });

  test('indicator shows robot picture (robot emoji) during bot delay [PRD-005-C5]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    // Suppress bot timer
    await suppressBotTimer(page);
    await page.goto('/');

    const idx0 = await firstEmptyIndex(page);
    const indicator = page.locator('[data-testid="turn-indicator"]');

    await cells(page).nth(idx0).click();

    // During suppressed delay, indicator must show robot content
    // The robot picture is a span with emoji text — check it's present
    const pictureSpan = indicator.locator('.turn-indicator-picture');
    await expect(pictureSpan).toBeVisible({ timeout: 500 });
    const pictureText = await pictureSpan.textContent();
    // Robot emoji: 🤖 (U+1F916)
    expect(pictureText).toContain('\u{1F916}');

    // O circle must be in the indicator
    const circles = await indicator.locator('svg circle').count();
    expect(circles).toBeGreaterThanOrEqual(1);

    await page.screenshot({ path: `${SCREENSHOTS}/09-robot-picture-during-delay.png` });
  });

  test('indicator is visible (not hidden) throughout the bot delay [PRD-005-C5]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await suppressBotTimer(page);
    await page.goto('/');

    const idx0 = await firstEmptyIndex(page);
    const indicator = page.locator('[data-testid="turn-indicator"]');

    await cells(page).nth(idx0).click();

    await expect(indicator).toBeVisible({ timeout: 500 });
    const box = await indicator.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);

    await page.screenshot({ path: `${SCREENSHOTS}/10-indicator-visible-during-delay.png` });
  });

});

// ════════════════════════════════════════════════════════════════════════════
// Criterion 3 — after bot places mark: indicator reverts to child, board
//               accepts taps again
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-29 criterion 3 — revert to child after bot moves', () => {

  test('indicator shows child picture + X mark after bot places O [PRD-005-C6]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.goto('/');

    const indicator = page.locator('[data-testid="turn-indicator"]');
    const result = page.locator('[data-testid="result-announcement"]');

    // Child taps cell 0
    const idx0 = await firstEmptyIndex(page);
    await cells(page).nth(idx0).click();

    // During delay: indicator shows O (we won't assert here, just get to post-bot state)
    // With Math.random=0, bot places at first empty cell (index 1)
    await expect(cells(page).nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });

    await page.screenshot({ path: `${SCREENSHOTS}/11-indicator-after-bot-move.png` });

    const isOver = await result.isVisible();
    if (!isOver) {
      // Indicator must show X (child's turn)
      const lines = await indicator.locator('svg line').count();
      const circles = await indicator.locator('svg circle').count();
      expect(lines).toBeGreaterThanOrEqual(2);
      expect(circles).toBe(0);

      // Child picture emoji: 🧒 (U+1F9D2)
      const pictureSpan = indicator.locator('.turn-indicator-picture');
      await expect(pictureSpan).toBeVisible();
      const text = await pictureSpan.textContent();
      expect(text).toContain('\u{1F9D2}');
    }
  });

  test('board accepts child tap after bot places O [PRD-005-C6]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.goto('/');

    const result = page.locator('[data-testid="result-announcement"]');

    // Child taps cell 0, bot places at 1
    const idx0 = await firstEmptyIndex(page);
    await cells(page).nth(idx0).click();
    await expect(cells(page).nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });

    const isOver = await result.isVisible();
    if (isOver) return; // game ended after one round — no second tap possible

    // Board must now accept child tap
    const idx2 = await firstEmptyIndex(page);
    expect(idx2).toBeGreaterThanOrEqual(0);
    await cells(page).nth(idx2).click();
    await expect(cells(page).nth(idx2)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

    await page.screenshot({ path: `${SCREENSHOTS}/12-child-can-tap-after-bot.png` });
  });

  test('board is blocked again during second bot delay [PRD-005-C4]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.goto('/');

    const result = page.locator('[data-testid="result-announcement"]');

    // Round 1
    const idx0 = await firstEmptyIndex(page);
    await cells(page).nth(idx0).click();
    await expect(cells(page).nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });

    if (await result.isVisible()) return;

    // Round 2: child taps
    const xCount1 = await countMark(page, 'X');
    const idx2 = await firstEmptyIndex(page);
    await cells(page).nth(idx2).click();
    // X count must have increased by 1
    await expect(
      page.locator('[data-testid="cell"][data-mark="X"]')
    ).toHaveCount(xCount1 + 1, { timeout: 500 });

    // Now during second bot delay, all taps are ignored
    const empties: number[] = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="cell"]'))
        .map((c, i) => ({ i, m: c.getAttribute('data-mark') ?? '' }))
        .filter(({ m }) => m === '')
        .map(({ i }) => i)
    );
    for (const idx of empties) {
      await cells(page).nth(idx).click({ force: false }).catch(() => {});
    }

    // X count must not have increased beyond xCount1 + 1
    const xCountNow = await countMark(page, 'X');
    expect(xCountNow).toBe(xCount1 + 1);

    await page.screenshot({ path: `${SCREENSHOTS}/13-blocked-during-second-delay.png` });
  });

});

// ════════════════════════════════════════════════════════════════════════════
// Criterion 4 — win / loss / draw detection still works after delayed bot move
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-29 criterion 4 — game outcome detection after delayed moves', () => {

  test('child win (X) is detected and announced after the delayed sequence of moves [PRD-005-C7]', async ({ page }) => {
    // With Math.random=0, bot picks the first empty cell.
    // X: 0 → bot: 1
    // X: 2 → bot: 3
    // X: 4 → bot: 5
    // X: 6 → X wins anti-diagonal [2,4,6] …wait, that's not column.
    // Actually with bot at 1,3,5 and X at 0,2,4,6:
    // After X:0, O:1, X:2, O:3, X:4, O:5, X:6 → X has 0,2,4,6 — not a standard line.
    // Let's check: lines = [0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]
    // X: 0,2,4,6 — does [2,4,6] match? yes! anti-diagonal.
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
    const c = cells(page);
    const result = page.locator('[data-testid="result-announcement"]');

    await c.nth(0).click();
    await expect(c.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(2).click();
    await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(4).click();
    await expect(c.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(6).click();

    await expect(result).toBeVisible({ timeout: BOT_TIMEOUT });
    const dataResult = await result.getAttribute('data-result');
    expect(dataResult).toBe('win');

    await page.screenshot({ path: `${SCREENSHOTS}/14-child-win-detected.png` });
  });

  test('bot win (O) is detected and announced after the delayed sequence of moves [PRD-005-C7]', async ({ page }) => {
    // With Math.random=0.9999, bot picks the last empty cell.
    // X:0 → O:8, X:1 → O:7, X:3 → O:6 → O wins bottom row [6,7,8].
    await page.addInitScript(() => { (window as any).Math.random = () => 0.9999; });
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
    const c = cells(page);
    const result = page.locator('[data-testid="result-announcement"]');

    await c.nth(0).click();
    await expect(c.nth(8)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(1).click();
    await expect(c.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(3).click();

    await expect(result).toBeVisible({ timeout: BOT_TIMEOUT });
    const dataResult = await result.getAttribute('data-result');
    expect(dataResult).toBe('loss');

    await page.screenshot({ path: `${SCREENSHOTS}/15-bot-win-detected.png` });
  });

  test('draw is detected and announced correctly after delayed bot moves [PRD-005-C7]', async ({ page }) => {
    // With Math.random=0 and X plays: 4,1,6,5,8 → draw
    // O gets: 0,2,3,7
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
    const c = cells(page);
    const result = page.locator('[data-testid="result-announcement"]');

    await c.nth(4).click();
    await expect(c.nth(0)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(1).click();
    await expect(c.nth(2)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(6).click();
    await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(5).click();
    await expect(c.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(8).click();

    await expect(result).toBeVisible({ timeout: BOT_TIMEOUT });
    const dataResult = await result.getAttribute('data-result');
    expect(dataResult).toBe('draw');

    await page.screenshot({ path: `${SCREENSHOTS}/16-draw-detected.png` });
  });

  test('after child wins, no further O is placed by the bot [PRD-005-C7]', async ({ page }) => {
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
    const c = cells(page);
    const result = page.locator('[data-testid="result-announcement"]');

    await c.nth(0).click();
    await expect(c.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(2).click();
    await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(4).click();
    await expect(c.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });

    const oCountBeforeWin = await countMark(page, 'O');
    await c.nth(6).click();
    await expect(result).toBeVisible({ timeout: BOT_TIMEOUT });

    // Wait a generous extra second — bot must NOT place another O
    await page.waitForTimeout(1300);
    const oCountAfterWin = await countMark(page, 'O');
    expect(oCountAfterWin).toBe(oCountBeforeWin);

    await page.screenshot({ path: `${SCREENSHOTS}/17-no-o-after-win.png` });
  });

  test('after game ends, board input remains blocked (no new marks can be placed) [PRD-005-C7]', async ({ page }) => {
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
    const c = cells(page);
    const result = page.locator('[data-testid="result-announcement"]');

    // Drive to win
    await c.nth(0).click();
    await expect(c.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(2).click();
    await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(4).click();
    await expect(c.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(6).click();
    await expect(result).toBeVisible({ timeout: BOT_TIMEOUT });

    const xBefore = await countMark(page, 'X');
    const oBefore = await countMark(page, 'O');

    // Try tapping all empty cells — none should accept a mark
    const empties: number[] = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="cell"]'))
        .map((c, i) => ({ i, m: c.getAttribute('data-mark') ?? '' }))
        .filter(({ m }) => m === '')
        .map(({ i }) => i)
    );
    for (const idx of empties) {
      await c.nth(idx).click({ force: false }).catch(() => {});
    }

    const xAfter = await countMark(page, 'X');
    const oAfter = await countMark(page, 'O');
    expect(xAfter).toBe(xBefore);
    expect(oAfter).toBe(oBefore);

    await page.screenshot({ path: `${SCREENSHOTS}/18-no-moves-after-game-over.png` });
  });

});

// ════════════════════════════════════════════════════════════════════════════
// Criterion 5 — PRD-001–004 behaviour continues unchanged
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-29 criterion 5 — PRD-001–004 baseline behaviour preserved', () => {

  test('child tap places X in the tapped cell (PRD-001 player move) [PRD-005-C8]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    const idx = await firstEmptyIndex(page);
    await cells(page).nth(idx).click();
    await expect(cells(page).nth(idx)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

    await page.screenshot({ path: `${SCREENSHOTS}/19-prd001-player-move.png` });
  });

  test('bot places O after delay (PRD-002 bot move) [PRD-005-C8]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    const idx = await firstEmptyIndex(page);
    const t0 = Date.now();
    await cells(page).nth(idx).click();

    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
      { timeout: BOT_TIMEOUT }
    );
    const elapsed = Date.now() - t0;
    // Bot fires within the 0.8–1.2 s window (with slack)
    expect(elapsed).toBeGreaterThanOrEqual(800);
    expect(elapsed).toBeLessThanOrEqual(1350);

    const oCount = await countMark(page, 'O');
    expect(oCount).toBe(1);

    await page.screenshot({ path: `${SCREENSHOTS}/20-prd002-bot-move.png` });
  });

  test('turn indicator shows child picture (PRD-003 turn indicator) [PRD-005-C8]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    const indicator = page.locator('[data-testid="turn-indicator"]');
    await expect(indicator).toBeVisible();

    // X mark (lines) in indicator at start
    const lines = await indicator.locator('svg line').count();
    expect(lines).toBeGreaterThanOrEqual(2);

    await page.screenshot({ path: `${SCREENSHOTS}/21-prd003-turn-indicator.png` });
  });

  test('identity panel is visible at all times (PRD-004 picture-only UI) [PRD-005-C8]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.goto('/');

    const identityPanel = page.locator('[data-testid="identity-panel"]');
    await expect(identityPanel).toBeVisible();

    // During bot delay
    const idx = await firstEmptyIndex(page);
    await cells(page).nth(idx).click();
    await expect(identityPanel).toBeVisible();

    // After bot move
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
      { timeout: BOT_TIMEOUT }
    );
    await expect(identityPanel).toBeVisible();

    await page.screenshot({ path: `${SCREENSHOTS}/22-prd004-identity-panel-visible.png` });
  });

  test('the board has exactly 9 cells at all times (structural sanity) [PRD-005-C8]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    const count = await cells(page).count();
    expect(count).toBe(9);

    await page.screenshot({ path: `${SCREENSHOTS}/23-nine-cells.png` });
  });

  test('play-again resets the board and both players can play again [PRD-005-C8]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.addInitScript(() => { (window as any).Math.random = () => 0; });
    await page.goto('/');
    const c = cells(page);
    const result = page.locator('[data-testid="result-announcement"]');
    const newGameBtn = page.locator('[data-testid="new-game"]');

    // Drive to win
    await c.nth(0).click();
    await expect(c.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(2).click();
    await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(4).click();
    await expect(c.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
    await c.nth(6).click();
    await expect(result).toBeVisible({ timeout: BOT_TIMEOUT });

    // Reset
    await newGameBtn.click();
    await expect(result).not.toBeVisible({ timeout: 1000 });

    // All cells empty
    const marks: string[] = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="cell"]'))
        .map(c => c.getAttribute('data-mark') ?? '')
    );
    for (const m of marks) expect(m).toBe('');

    // Child can tap again
    const idx = await firstEmptyIndex(page);
    await c.nth(idx).click();
    await expect(c.nth(idx)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

    await page.screenshot({ path: `${SCREENSHOTS}/24-new-game-resets-board.png` });
  });

  test('accessibility: identity panel and turn indicator have no forbidden words visible [PRD-005-C8]', async ({ page }) => {
    // PRD-004: picture-only UI — no alphabetic text words visible in key panels
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    // The identity panel must not contain visible English words
    const identityPanel = page.locator('[data-testid="identity-panel"]');
    const identityHTML = await identityPanel.innerHTML();
    // Check no visible text nodes contain words like 'vs', 'versus', 'you', 'robot'
    // We do this by checking the visible (non-sr-only) text via innerText
    const identityText = await identityPanel.evaluate((el) => {
      // Clone and remove sr-only children, then get text
      const clone = el.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('.sr-only').forEach(n => n.remove());
      return (clone as HTMLElement).innerText ?? '';
    });
    // Should not contain alphabetic words (allow emoji and SVG content)
    const hasVisibleWords = /[a-zA-Z]{3,}/.test(identityText);
    expect(hasVisibleWords).toBe(false);

    // Turn indicator similarly
    const indicator = page.locator('[data-testid="turn-indicator"]');
    const indicatorText = await indicator.evaluate((el) => {
      const clone = el.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('.sr-only').forEach(n => n.remove());
      return (clone as HTMLElement).innerText ?? '';
    });
    const indicatorHasWords = /[a-zA-Z]{3,}/.test(indicatorText);
    expect(indicatorHasWords).toBe(false);

    await page.screenshot({ path: `${SCREENSHOTS}/25-no-words-in-panels.png` });
  });

});
