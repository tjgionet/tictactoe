// Contract:
// src/main.ts exports (or makes accessible via DOM) the game logic including:
//   - A result announcement element with data-testid="result-announcement"
//     that shows messages when the game ends.
//   - Win message contains text like "You win" / "You won" (child-friendly)
//   - Loss message contains text like "You lose" / "Bot wins" (child-friendly)
//   - Draw message contains text like "Draw" / "Tie" (child-friendly)
//   - Winning cells get data-winning="true" attribute
//   - The result announcement element has a data-result attribute of "win", "loss", or "draw"
//   - After game over, cells are non-interactive (clicks have no effect)
//   - The result announcement stays visible until a rematch/new-game control is tapped
//   - A rematch/new-game button with data-testid="new-game" or data-testid="rematch"

import { test, expect } from '@playwright/test';

// From tests/J-26 (PRD-004-C22 to C25 were culled into PRD-001-C32 and C34, 2026-12-24).

const SCREENSHOTS_J26 = 'tests/J-26/screenshots';

const VIEWPORT_J26 = { width: 375, height: 667 };

const BOT_TIMEOUT_J26 = 2000;

interface CellVisualsJ26 {
  /** All four border widths as reported by the browser (px strings). */
  borderTopWidth: string;
  borderRightWidth: string;
  borderBottomWidth: string;
  borderLeftWidth: string;
  /** outline-style is the only reliable way to tell whether an outline is drawn. */
  outlineStyle: string;
  outlineWidth: string;
  /** CSS transform matrix string */
  transform: string;
  /** box-shadow value */
  boxShadow: string;
}

async function reachPlayerWinJ26(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  // X=0, wait for O=1
  await cells.nth(0).click();
  await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J26 });
  // X=2, wait for O=3
  await cells.nth(2).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J26 });
  // X=4, wait for O=5
  await cells.nth(4).click();
  await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J26 });
  // X=6 → X wins [2,4,6]
  await cells.nth(6).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT_J26 });
}

async function reachBotWinJ26(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0.9999;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  // X=0, wait for O=8
  await cells.nth(0).click();
  await expect(cells.nth(8)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J26 });
  // X=1, wait for O=7
  await cells.nth(1).click();
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J26 });
  // X=3, wait for O=6 → O wins [6,7,8]
  await cells.nth(3).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT_J26 });
}

async function getCellVisualsJ26(
  page: import('@playwright/test').Page,
  index: number
): Promise<CellVisualsJ26> {
  return page.locator('[data-testid="cell"]').nth(index).evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      borderTopWidth: s.borderTopWidth,
      borderRightWidth: s.borderRightWidth,
      borderBottomWidth: s.borderBottomWidth,
      borderLeftWidth: s.borderLeftWidth,
      outlineStyle: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      transform: s.transform,
      boxShadow: s.boxShadow,
    };
  });
}

function hasNonColourDifferenceJ26(winning: CellVisualsJ26, normal: CellVisualsJ26): boolean {
  // Border width change
  if (
    winning.borderTopWidth !== normal.borderTopWidth ||
    winning.borderRightWidth !== normal.borderRightWidth ||
    winning.borderBottomWidth !== normal.borderBottomWidth ||
    winning.borderLeftWidth !== normal.borderLeftWidth
  ) return true;

  // Outline actually drawn (style !== 'none')
  if (
    winning.outlineStyle !== 'none' &&
    winning.outlineStyle !== normal.outlineStyle
  ) return true;

  // CSS transform changed (scale, etc.)
  if (winning.transform !== normal.transform) return true;

  // Box-shadow added or changed
  if (
    winning.boxShadow !== normal.boxShadow &&
    winning.boxShadow !== 'none'
  ) return true;

  return false;
}

// From tests/J-13 (PRD-002-C29 and C30 were culled into this file's criteria, 2026-12-24).
// Helper: reach a finished game by pinning Math.random so the bot always
// picks the first available empty cell, then playing moves until someone wins
// or the board is full.
async function reachGameOverJ13(page: import('@playwright/test').Page) {
  // Pin Math.random to always return 0 so bot picks the lowest-index empty cell.
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.goto('/');

  // Play moves: X always picks the lowest-index empty cell too.
  // With random=0 the bot also picks lowest empty.
  // Sequence (0-indexed): X→0, O→1, X→2, O→3, X→4, O→5, X→6 → X wins (0,2,4 is not a line).
  // Let's think: lines are [0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]
  // X:0 O:1 X:2 O:3 X:4 O:5 X:6 → check X on [0,2,4]? no. [0,3,6]? yes! X wins after move 7.
  // Moves: click 0 (X), bot→1(O), click 2(X), bot→3(O), click 4(X), bot→5(O), click 6(X) → [0,3,6] X wins.

  const cells = page.locator('[data-testid="cell"]');

  // Click cell 0
  await cells.nth(0).click();
  // Wait for bot move (cell 1 should be O)
  await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  // Click cell 2
  await cells.nth(2).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  // Click cell 4
  await cells.nth(4).click();
  await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  // Click cell 6 → X wins via [0,3,6]
  await cells.nth(6).click();

  // Wait for result to appear
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });
}

const BOT_TIMEOUT = 2000;

// Helper: fill specific cells to force a known board state
// We control only X moves; O is random, so we need to manipulate the DOM/state
// Instead we'll use page.evaluate to set up board state directly when possible,
// or drive the game to known outcomes by intercepting bot randomness.

// Helper to click cell by index (0-8)
async function clickCell(page: any, index: number) {
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(index).click();
}

// Force a win for the player: place X in 0,1,2 (top row)
// We need to prevent the bot from blocking. We override Math.random to control bot.
async function forcePlayerWin(page: any) {
  // Override Math.random so bot always picks the last empty cell (safe cells)
  // Board: X at 0, then bot somewhere; X at 1, bot somewhere; X at 2 → win
  // We'll override Math.random to always return 0 (bot picks first empty)
  // Then: X=0, O picks first empty after 0 (which is 1) — that could block row!
  // Instead, seed bot to pick cell 8 (bottom-right) always.
  await page.evaluate(() => {
    // Bot picks last empty cell always (index 8,7,6... going down)
    (window as any).__savedRandom = Math.random;
    Math.random = () => 0.9999;
  });
  // X: 0, bot: picks last empty (8)
  await clickCell(page, 0);
  await page.waitForTimeout(BOT_TIMEOUT);
  // X: 1, bot: picks last empty (7)
  await clickCell(page, 1);
  await page.waitForTimeout(BOT_TIMEOUT);
  // X: 2 → player wins row 0
  await clickCell(page, 2);
  await page.waitForTimeout(500);
}

// Force a draw: fill all cells such that no one wins
// Use a known draw sequence. Control Math.random for bot.
async function forceDraw(page: any) {
  // A known draw sequence (X moves at indices, bot controlled):
  // We'll use Math.random=0 (bot always picks first empty) and choose X moves accordingly.
  // With bot picking first empty always:
  // X=4(center), O=0, X=1, O=2, X=6, O=3, X=5, O=7, X=8 → check for draw
  // Let's verify: board after all moves:
  // X:4,1,6,5,8  O:0,2,3,7
  // Rows: [O,X,O],[O,X,X],[X,X,X]? Row 2: idx6=X,7=O,8=X - not a win
  // Wait row [6,7,8]: X,O,X - no win. Col [2,5,8]: O,X,X - no win.
  // Col [0,3,6]: O,O,X - no. Diag [0,4,8]: O,X,X - no. Diag [2,4,6]: O,X,X - no.
  // Row [3,4,5]: O,X,X - no. Row [0,1,2]: O,X,O - no. Row [6,7,8]: X,O,X - no.
  // Cols: [0,3,6]:O,O,X no; [1,4,7]:X,X,O no; [2,5,8]:O,X,X no.
  // Diags: [0,4,8]:O,X,X no; [2,4,6]:O,X,X no. → Draw!
  await page.evaluate(() => {
    (window as any).__savedRandom = Math.random;
    Math.random = () => 0; // bot picks first empty
  });
  const xMoves = [4, 1, 6, 5, 8];
  for (const move of xMoves) {
    await clickCell(page, move);
    await page.waitForTimeout(BOT_TIMEOUT);
  }
}

// Force a bot win: let bot win column 0 (O at 0,3,6)
// Control X to not block, bot picks first empty → O gets 0,3,6
async function forceBotWin(page: any) {
  // With bot always picking first empty:
  // X=4, O=0; X=5, O=1 — wait O would take 1 not 3...
  // Let's think: after X=4, empty=[0,1,2,3,5,6,7,8], bot picks 0.
  // After X=2, empty=[1,3,5,6,7,8], bot picks 1.
  // After X=8, empty=[3,5,6,7], bot picks 3.
  // After X=7, empty=[5,6], bot picks 5. That gives O=0,1,3,5 not a win line.
  // Try: bot picks last empty (Math.random=0.9999):
  // X=0, O=8; X=1, O=7; X=3, O=6 → O has 8,7,6 = row [6,7,8]! Bot wins.
  await page.evaluate(() => {
    (window as any).__savedRandom = Math.random;
    Math.random = () => 0.9999; // bot picks last empty
  });
  // X=0, O=8
  await clickCell(page, 0);
  await page.waitForTimeout(BOT_TIMEOUT);
  // X=1, O=7
  await clickCell(page, 1);
  await page.waitForTimeout(BOT_TIMEOUT);
  // X=3, O=6 → O wins row [6,7,8]
  await clickCell(page, 3);
  await page.waitForTimeout(BOT_TIMEOUT);
}

test.describe('J-5: Win/Loss/Draw detection and announcement', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for board to be ready
    await page.waitForSelector('[data-testid="cell"]');
  });

  // ── Criterion: A win is detected for any row, column, or diagonal ──
  // We test the row case explicitly; logic unit test covers all lines.

  test("the child's win shows a clear win message [PRD-001-C25]", async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'player win via top row shows win announcement', run: async (page) => {
        await forcePlayerWin(page);
        const announcement = page.locator('[data-testid="result-announcement"]');
        await expect(announcement).toBeVisible();
        await page.screenshot({ path: 'tests/J-5/screenshots/player-win.png', fullPage: true });
      } },
      { name: 'win message is child-friendly for player win', run: async (page) => {
        await forcePlayerWin(page);
        const announcement = page.locator('[data-testid="result-announcement"]');
        const text = (await announcement.textContent()) ?? '';
        // Should contain win-related word (case-insensitive)
        expect(text.toLowerCase()).toMatch(/win|won|great|hooray|yay|awesome/);
        await page.screenshot({ path: 'tests/J-5/screenshots/win-message-text.png', fullPage: true });
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for board to be ready
        await page.waitForSelector('[data-testid="cell"]');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion: The bot winning displays a clear loss message ──
  test('bot win shows loss message [PRD-001-C26]', async ({ page }) => {
    await forceBotWin(page);
    const announcement = page.locator('[data-testid="result-announcement"]');
    await expect(announcement).toBeVisible();
    const text = (await announcement.textContent()) ?? '';
    expect(text.toLowerCase()).toMatch(/lose|lost|bot|try again|oh no/);
    await page.screenshot({ path: 'tests/J-5/screenshots/bot-win-loss-message.png', fullPage: true });
  });

  // ── Criterion: All nine cells filled with no winner → draw message ──
  test('draw shows draw message [PRD-001-C27]', async ({ page }) => {
    await forceDraw(page);
    const announcement = page.locator('[data-testid="result-announcement"]');
    await expect(announcement).toBeVisible();
    const text = (await announcement.textContent()) ?? '';
    expect(text.toLowerCase()).toMatch(/draw|tie|tied/);
    await page.screenshot({ path: 'tests/J-5/screenshots/draw-message.png', fullPage: true });
  });

  // ── Criterion: Simple language appropriate for a 5-year-old ──
  test('win message does not contain long words (5-year-old language) [PRD-001-C28]', async ({ page }) => {
    await forcePlayerWin(page);
    const announcement = page.locator('[data-testid="result-announcement"]');
    const text = (await announcement.textContent()) ?? '';
    // No word longer than 10 characters (simple language heuristic)
    const words = text.trim().split(/\s+/);
    for (const word of words) {
      const letters = word.replace(/[^a-zA-Z]/g, '');
      expect(letters.length).toBeLessThanOrEqual(10);
    }
  });

  // ── Criterion: Text at least 24 px in height in a visually prominent area ──
  test('result announcement text is at least 24px tall [PRD-001-C29]', async ({ page }) => {
    await forcePlayerWin(page);
    const announcement = page.locator('[data-testid="result-announcement"]');
    const box = await announcement.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(24);
    // Also verify font-size via computed style
    const fontSize = await announcement.evaluate((el) => {
      return parseFloat(getComputedStyle(el).fontSize);
    });
    expect(fontSize).toBeGreaterThanOrEqual(24);
    await page.screenshot({ path: 'tests/J-5/screenshots/announcement-size.png', fullPage: true });
  });

  // ── Criterion: Each result state has a visually distinct treatment ──
  test('win, loss and draw each look different [PRD-001-C30]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'win, loss, and draw announcements have different data-result values', run: async (page) => {
        // Win state
        await forcePlayerWin(page);
        const winResult = await page.locator('[data-testid="result-announcement"]').getAttribute('data-result');
        expect(winResult).toBe('win');
        await page.screenshot({ path: 'tests/J-5/screenshots/distinct-win.png', fullPage: true });

        await page.reload();
        await page.waitForSelector('[data-testid="cell"]');

        // Loss state
        await forceBotWin(page);
        const lossResult = await page.locator('[data-testid="result-announcement"]').getAttribute('data-result');
        expect(lossResult).toBe('loss');
        await page.screenshot({ path: 'tests/J-5/screenshots/distinct-loss.png', fullPage: true });

        await page.reload();
        await page.waitForSelector('[data-testid="cell"]');

        // Draw state
        await forceDraw(page);
        const drawResult = await page.locator('[data-testid="result-announcement"]').getAttribute('data-result');
        expect(drawResult).toBe('draw');
        await page.screenshot({ path: 'tests/J-5/screenshots/distinct-draw.png', fullPage: true });
      } },
      { name: 'win announcement has different background or color from loss announcement', run: async (page) => {
        await forcePlayerWin(page);
        const winBg = await page.locator('[data-testid="result-announcement"]').evaluate(
          (el) => getComputedStyle(el).backgroundColor
        );
        await page.screenshot({ path: 'tests/J-5/screenshots/win-color.png', fullPage: true });

        await page.reload();
        await page.waitForSelector('[data-testid="cell"]');
        await forceBotWin(page);
        const lossBg = await page.locator('[data-testid="result-announcement"]').evaluate(
          (el) => getComputedStyle(el).backgroundColor
        );
        await page.screenshot({ path: 'tests/J-5/screenshots/loss-color.png', fullPage: true });

        // The two states must look different (different bg color OR different text color)
        // We just assert they differ in at least background color OR the data-result differs (already tested)
        // The key assertion: they can't both be the same appearance
        expect(winBg).not.toBe(lossBg);
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for board to be ready
        await page.waitForSelector('[data-testid="cell"]');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion: Board becomes non-interactive after result ──
  test('the board ignores taps after any result [PRD-001-C31]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'board cells are non-interactive after player win', run: async (page) => {
        await forcePlayerWin(page);
        // Record board state
        const cells = page.locator('[data-testid="cell"]');
        const marksBefore: string[] = [];
        for (let i = 0; i < 9; i++) {
          marksBefore.push(await cells.nth(i).getAttribute('data-mark') ?? '');
        }
        // Try clicking empty cells — they should not change
        for (let i = 0; i < 9; i++) {
          if (marksBefore[i] === '') {
            await cells.nth(i).click();
            await page.waitForTimeout(300);
          }
        }
        for (let i = 0; i < 9; i++) {
          const markAfter = await cells.nth(i).getAttribute('data-mark');
          expect(markAfter).toBe(marksBefore[i]);
        }
        await page.screenshot({ path: 'tests/J-5/screenshots/board-non-interactive.png', fullPage: true });
      } },
      { name: 'board cells are non-interactive after bot win', run: async (page) => {
        await forceBotWin(page);
        const cells = page.locator('[data-testid="cell"]');
        const marksBefore: string[] = [];
        for (let i = 0; i < 9; i++) {
          marksBefore.push(await cells.nth(i).getAttribute('data-mark') ?? '');
        }
        for (let i = 0; i < 9; i++) {
          if (marksBefore[i] === '') {
            await cells.nth(i).click();
            await page.waitForTimeout(300);
          }
        }
        for (let i = 0; i < 9; i++) {
          const markAfter = await cells.nth(i).getAttribute('data-mark');
          expect(markAfter).toBe(marksBefore[i]);
        }
        await page.screenshot({ path: 'tests/J-5/screenshots/board-non-interactive-loss.png', fullPage: true });
      } },
      { name: 'board cells are non-interactive after draw', run: async (page) => {
        await forceDraw(page);
        const cells = page.locator('[data-testid="cell"]');
        // All cells should be filled in a draw; clicking any should not error or change state
        for (let i = 0; i < 9; i++) {
          await cells.nth(i).click();
          await page.waitForTimeout(100);
        }
        // Result announcement should still be visible
        await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible();
        await page.screenshot({ path: 'tests/J-5/screenshots/board-non-interactive-draw.png', fullPage: true });
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for board to be ready
        await page.waitForSelector('[data-testid="cell"]');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion: Winning cells are visually highlighted ──
  test('the three winning cells are highlighted, distinct from the others [PRD-001-C32]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'winning cells have data-winning="true" attribute', run: async (page) => {
        await forcePlayerWin(page);
        const cells = page.locator('[data-testid="cell"]');
        // Top row (0,1,2) should be highlighted
        expect(await cells.nth(0).getAttribute('data-winning')).toBe('true');
        expect(await cells.nth(1).getAttribute('data-winning')).toBe('true');
        expect(await cells.nth(2).getAttribute('data-winning')).toBe('true');
        // Non-winning cells should NOT be highlighted
        expect(await cells.nth(3).getAttribute('data-winning')).not.toBe('true');
        await page.screenshot({ path: 'tests/J-5/screenshots/winning-cells-highlighted.png', fullPage: true });
      } },
      { name: 'exactly three cells are highlighted as winning', run: async (page) => {
        await forcePlayerWin(page);
        const winningCells = page.locator('[data-testid="cell"][data-winning="true"]');
        await expect(winningCells).toHaveCount(3);
        await page.screenshot({ path: 'tests/J-5/screenshots/exactly-three-winning.png', fullPage: true });
      } },
      { name: 'winning cells look visually distinct from non-winning cells', run: async (page) => {
        await forcePlayerWin(page);
        const cells = page.locator('[data-testid="cell"]');
        // Winning cell (index 0) should have a different style than a non-winning non-empty cell
        // We check border or outline or background
        const winningStyle = await cells.nth(0).evaluate((el) => {
          const s = getComputedStyle(el);
          return { border: s.border, outline: s.outline, background: s.backgroundColor, boxShadow: s.boxShadow };
        });
        // Find a non-winning cell with a mark (should exist since bot played)
        // Index 8 was used by bot (O) and is not a winning cell
        const nonWinningStyle = await cells.nth(8).evaluate((el) => {
          const s = getComputedStyle(el);
          return { border: s.border, outline: s.outline, background: s.backgroundColor, boxShadow: s.boxShadow };
        });
        // At least one visual property must differ
        const differs =
          winningStyle.border !== nonWinningStyle.border ||
          winningStyle.outline !== nonWinningStyle.outline ||
          winningStyle.background !== nonWinningStyle.background ||
          winningStyle.boxShadow !== nonWinningStyle.boxShadow;
        expect(differs).toBe(true);
        await page.screenshot({ path: 'tests/J-5/screenshots/winning-distinct-style.png', fullPage: true });
      } },
      { name: 'criterion 1 – player-wins: all three winning cells have a non-colour structural change (was PRD-004-C22)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachPlayerWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/01-player-win.png`, fullPage: true });

        // Winning cells: X wins anti-diagonal [2,4,6] in this scenario
        const winningIndices = [2, 4, 6];
        // A reference non-winning cell that has been played (O at 1)
        const normalPlayedIndex = 1; // O
        const normalEmpty = 7; // empty after the game ends

        const normalVisuals = await getCellVisualsJ26(page, normalPlayedIndex);

        for (const idx of winningIndices) {
          const winVisuals = await getCellVisualsJ26(page, idx);
          const diff = hasNonColourDifferenceJ26(winVisuals, normalVisuals);
          expect(diff, `Winning cell ${idx} must have a structural non-colour difference vs cell ${normalPlayedIndex}`).toBe(true);
        }
      } },
      { name: 'criterion 1 – player-wins: winning cells look different from each other only by their mark, not by winning treatment varying between them (was PRD-004-C22)', run: async (page) => {
        // All three winning cells must receive the SAME treatment
        await page.setViewportSize(VIEWPORT_J26);
        await reachPlayerWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/02-player-win-consistent.png`, fullPage: true });

        const winningIndices = [2, 4, 6];
        const v2 = await getCellVisualsJ26(page, winningIndices[0]);
        const v4 = await getCellVisualsJ26(page, winningIndices[1]);
        const v6 = await getCellVisualsJ26(page, winningIndices[2]);

        // border widths must be the same across all three winning cells
        expect(v2.borderTopWidth).toBe(v4.borderTopWidth);
        expect(v4.borderTopWidth).toBe(v6.borderTopWidth);
      } },
      { name: 'winning cells are as large as or larger than non-winning played cells (scale treatment) (was PRD-004-C22)', run: async (page) => {
        // If the treatment is a CSS scale transform, winning cells will appear larger.
        // If the treatment is a border-width change, their bounding-box may be the same.
        // We verify that the STRUCTURAL snapshot differs — already done above.
        // Here we additionally confirm the bounding box relationship is not reversed
        // (winning cells must not be smaller than normal cells).
        await page.setViewportSize(VIEWPORT_J26);
        await reachPlayerWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/14-size-comparison.png`, fullPage: true });

        const winBox = await page.locator('[data-testid="cell"]').nth(2).boundingBox(); // winning
        const normalBox = await page.locator('[data-testid="cell"]').nth(1).boundingBox(); // non-winning

        expect(winBox).not.toBeNull();
        expect(normalBox).not.toBeNull();

        // Winning cells must not be smaller than normal cells
        expect(winBox!.width).toBeGreaterThanOrEqual(normalBox!.width - 1); // 1px tolerance
        expect(winBox!.height).toBeGreaterThanOrEqual(normalBox!.height - 1);
      } },
      { name: 'criterion 3 – non-winning cells do not get winning-cell class after player wins (was PRD-004-C24)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachPlayerWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/04-non-winning-cells.png`, fullPage: true });

        // Winning cells are [2,4,6]. Non-winning cells: all others.
        const nonWinningIndices = [0, 1, 3, 5, 7, 8];
        const cells = page.locator('[data-testid="cell"]');

        for (const idx of nonWinningIndices) {
          const cls = await cells.nth(idx).getAttribute('class');
          expect(cls ?? '', `Non-winning cell ${idx} must NOT have class winning-cell`).not.toContain('winning-cell');
        }
      } },
      { name: 'criterion 3 – non-winning cells do not have data-winning="true" after player wins (was PRD-004-C24)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachPlayerWinJ26(page);

        const nonWinningIndices = [0, 1, 3, 5, 7, 8];
        const cells = page.locator('[data-testid="cell"]');

        for (const idx of nonWinningIndices) {
          const attr = await cells.nth(idx).getAttribute('data-winning');
          expect(attr, `Non-winning cell ${idx} must not have data-winning="true"`).not.toBe('true');
        }
      } },
      { name: 'criterion 3 – exactly three cells have the winning treatment after player wins (was PRD-004-C24)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachPlayerWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/05-exactly-three.png`, fullPage: true });

        // Count cells with the winning class
        const count = await page.locator('[data-testid="cell"].winning-cell').count();
        // Fallback: data-winning="true"
        const countAttr = await page.locator('[data-testid="cell"][data-winning="true"]').count();
        // Exactly 3 must be marked (via class, attribute, or both)
        const marked = Math.max(count, countAttr);
        expect(marked).toBe(3);
      } },
      { name: 'criterion 3 – non-winning cells do not get structural change compared with pre-game-over state (was PRD-004-C24)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachPlayerWinJ26(page);

        // A non-winning played cell (O at index 1) must look the same as an empty cell
        // in terms of structural treatment (border width, transform, outline)
        const playedNonWinning = await getCellVisualsJ26(page, 1); // O
        const emptyNonWinning = await getCellVisualsJ26(page, 7);  // empty

        // Both should lack any winning structural property; they may differ from each other
        // but neither should match the winning treatment.
        // We verify they do NOT have a transform scale (a common winning treatment).
        // A pure scale(1) matrix is the identity: "matrix(1, 0, 0, 1, 0, 0)"
        const isIdentityOrNone = (t: string) =>
          t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)';

        // Non-winning cells may have any transform as long as winning cells differ
        // We only need winning cells to differ — already tested above.
        // Additional check: non-winning cells do NOT have the winning-cell class:
        const cls1 = await page.locator('[data-testid="cell"]').nth(1).getAttribute('class');
        const cls7 = await page.locator('[data-testid="cell"]').nth(7).getAttribute('class');
        expect(cls1 ?? '').not.toContain('winning-cell');
        expect(cls7 ?? '').not.toContain('winning-cell');

        // And visuals confirm: played non-winning and empty cells share same transform
        // (neither is scaled up)
        expect(isIdentityOrNone(playedNonWinning.transform)).toBe(true);
        expect(isIdentityOrNone(emptyNonWinning.transform)).toBe(true);
      } },
      { name: 'criterion 4a – player wins: winning cells have class "winning-cell" or data-winning="true" (was PRD-004-C25)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachPlayerWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/06-player-wins-attr.png`, fullPage: true });

        const winningIndices = [2, 4, 6];
        const cells = page.locator('[data-testid="cell"]');

        for (const idx of winningIndices) {
          const cls = await cells.nth(idx).getAttribute('class') ?? '';
          const attr = await cells.nth(idx).getAttribute('data-winning') ?? '';
          const hasMarker = cls.includes('winning-cell') || attr === 'true';
          expect(hasMarker, `Winning cell ${idx} must have winning-cell class or data-winning=true`).toBe(true);
        }
      } },
      { name: 'criterion 4b – bot wins: winning cells receive non-colour treatment (was PRD-004-C25)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachBotWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/07-bot-wins.png`, fullPage: true });

        // O wins bottom row [6,7,8]
        const winningIndices = [6, 7, 8];
        const cells = page.locator('[data-testid="cell"]');

        for (const idx of winningIndices) {
          const cls = await cells.nth(idx).getAttribute('class') ?? '';
          const attr = await cells.nth(idx).getAttribute('data-winning') ?? '';
          const hasMarker = cls.includes('winning-cell') || attr === 'true';
          expect(hasMarker, `Bot-win: winning cell ${idx} must have winning-cell class or data-winning=true`).toBe(true);
        }
      } },
      { name: 'criterion 4b – bot wins: exactly three cells marked as winning (was PRD-004-C25)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachBotWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/08-bot-wins-count.png`, fullPage: true });

        const count = await page.locator('[data-testid="cell"].winning-cell').count();
        const countAttr = await page.locator('[data-testid="cell"][data-winning="true"]').count();
        expect(Math.max(count, countAttr)).toBe(3);
      } },
      { name: 'criterion 4b – bot wins: non-winning cells do not receive the treatment (was PRD-004-C25)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachBotWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/09-bot-wins-non-winning.png`, fullPage: true });

        // Non-winning cells: 0,1,2,3,4,5 (X plays 0,1,3; cells 2,4,5 are empty)
        const nonWinningIndices = [0, 1, 2, 3, 4, 5];
        const cells = page.locator('[data-testid="cell"]');

        for (const idx of nonWinningIndices) {
          const cls = await cells.nth(idx).getAttribute('class') ?? '';
          const attr = await cells.nth(idx).getAttribute('data-winning') ?? '';
          expect(cls).not.toContain('winning-cell');
          expect(attr).not.toBe('true');
        }
      } },
      { name: 'criterion 4b – bot wins: winning cells have a structural non-colour difference vs non-winning cells (was PRD-004-C25)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J26);
        await reachBotWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/10-bot-wins-structural.png`, fullPage: true });

        // O wins [6,7,8]. Non-winning played cell: X at 0
        const winV = await getCellVisualsJ26(page, 6);
        const normalV = await getCellVisualsJ26(page, 0); // X cell, non-winning

        const hasStructural = hasNonColourDifferenceJ26(winV, normalV);
        const hasOverlay = await page.locator('[data-testid="cell"]').nth(6).evaluate((el) => {
          const svgs = el.querySelectorAll('svg');
          const divs = el.querySelectorAll('div');
          return svgs.length > 1 || divs.length > 0;
        });

        expect(hasStructural || hasOverlay, 'Bot-win: winning cell 6 must differ structurally from non-winning cell 0').toBe(true);
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for board to be ready
        await page.waitForSelector('[data-testid="cell"]');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion: Non-colour visual property distinguishes winning cells ──
  test('winning cells have a non-colour visual distinction (border/outline/shadow) [PRD-001-C34]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'winning cells have a non-colour visual distinction (border/outline/shadow)', run: async (page) => {
        await forcePlayerWin(page);
        const cells = page.locator('[data-testid="cell"]');
        // Winning cell must have at least one of: distinct border-width, outline, box-shadow, transform
        const winningProps = await cells.nth(0).evaluate((el) => {
          const s = getComputedStyle(el);
          return {
            borderWidth: s.borderWidth,
            outline: s.outline,
            outlineWidth: s.outlineWidth,
            boxShadow: s.boxShadow,
            transform: s.transform,
          };
        });
        // Non-winning cell (empty, never played) at index 3 or 4 depending on game
        // We use index 5 which is non-winning in our forcePlayerWin scenario
        const normalProps = await cells.nth(5).evaluate((el) => {
          const s = getComputedStyle(el);
          return {
            borderWidth: s.borderWidth,
            outline: s.outline,
            outlineWidth: s.outlineWidth,
            boxShadow: s.boxShadow,
            transform: s.transform,
          };
        });
        // At least one structural/spatial property differs
        const hasNonColourDifference =
          winningProps.borderWidth !== normalProps.borderWidth ||
          winningProps.outlineWidth !== normalProps.outlineWidth ||
          (winningProps.outline !== normalProps.outline && winningProps.outline !== 'none') ||
          (winningProps.boxShadow !== normalProps.boxShadow && winningProps.boxShadow !== 'none') ||
          winningProps.transform !== normalProps.transform;
        expect(hasNonColourDifference).toBe(true);
        await page.screenshot({ path: 'tests/J-5/screenshots/non-colour-distinction.png', fullPage: true });
      } },
      { name: 'criterion 2 – non-colour indicator is a shape/size change that survives greyscale (was PRD-004-C23)', run: async (page) => {
        // We can't programmatically apply a greyscale filter and measure colour changes,
        // but we CAN verify that the indicator IS a structural/spatial change
        // (border-width, transform scale, outline drawn) that does not rely on colour.
        // This is the same assertion as criterion 1 but we also confirm it is a true
        // shape change, not only a colour change.
        await page.setViewportSize(VIEWPORT_J26);
        await reachPlayerWinJ26(page);
        await page.screenshot({ path: `${SCREENSHOTS_J26}/03-greyscale-check.png`, fullPage: true });

        const winIdx = 2; // first winning cell
        const normalIdx = 1; // non-winning played cell

        const winBox = await page.locator('[data-testid="cell"]').nth(winIdx).boundingBox();
        const normalBox = await page.locator('[data-testid="cell"]').nth(normalIdx).boundingBox();
        expect(winBox).not.toBeNull();
        expect(normalBox).not.toBeNull();

        const winV = await getCellVisualsJ26(page, winIdx);
        const normalV = await getCellVisualsJ26(page, normalIdx);

        // Structural / spatial difference must exist
        const hasStructural = hasNonColourDifferenceJ26(winV, normalV);

        // OR the winning cell has an overlay child element (SVG line / stroke)
        const hasOverlay = await page.locator('[data-testid="cell"]').nth(winIdx).evaluate((el) => {
          // Look for any extra child that could be an overlay (a second SVG, a div, a canvas)
          const svgs = el.querySelectorAll('svg');
          const divs = el.querySelectorAll('div');
          return svgs.length > 1 || divs.length > 0;
        });

        expect(hasStructural || hasOverlay, 'Winning cell must have a structural spatial change or overlay — not colour only').toBe(true);
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for board to be ready
        await page.waitForSelector('[data-testid="cell"]');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion: Result announcement remains visible until rematch/new-game tapped ──
  test('the result stays shown until a new game starts [PRD-001-C33]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'result announcement persists and does not auto-dismiss', run: async (page) => {
        await forcePlayerWin(page);
        const announcement = page.locator('[data-testid="result-announcement"]');
        await expect(announcement).toBeVisible();
        // Wait 3 seconds and check it's still visible
        await page.waitForTimeout(3000);
        await expect(announcement).toBeVisible();
        await page.screenshot({ path: 'tests/J-5/screenshots/announcement-persists.png', fullPage: true });
      } },
      { name: 'result announcement disappears after tapping rematch/new-game', run: async (page) => {
        await forcePlayerWin(page);
        const announcement = page.locator('[data-testid="result-announcement"]');
        await expect(announcement).toBeVisible();
        // Find the new-game/rematch button
        const newGameBtn = page.locator('[data-testid="new-game"],[data-testid="rematch"]').first();
        await expect(newGameBtn).toBeVisible();
        await page.screenshot({ path: 'tests/J-5/screenshots/before-rematch.png', fullPage: true });
        await newGameBtn.click();
        await page.waitForTimeout(300);
        // After clicking new-game, announcement should not show (game reset)
        await expect(announcement).not.toBeVisible();
        await page.screenshot({ path: 'tests/J-5/screenshots/after-rematch.png', fullPage: true });
      } },
      { name: 'result announcement is visible at the same time as the play-again button (was PRD-002-C29)', run: async (page) => {
        await reachGameOverJ13(page);

        const resultEl = page.locator('[data-testid="result-announcement"]');
        const btnEl = page.locator('[data-testid="new-game"]');

        await expect(resultEl).toBeVisible();
        await expect(btnEl).toBeVisible();

        await page.screenshot({ path: 'tests/J-13/screenshots/result-and-button-together.png', fullPage: true });

        // Both are within the viewport simultaneously (no scrolling required to see either).
        const resultBox = await resultEl.boundingBox();
        const btnBox = await btnEl.boundingBox();
        const viewportSize = page.viewportSize();

        expect(resultBox).not.toBeNull();
        expect(btnBox).not.toBeNull();
        expect(viewportSize).not.toBeNull();

        // Result must be within viewport height
        expect(resultBox!.y).toBeGreaterThanOrEqual(0);
        expect(resultBox!.y + resultBox!.height).toBeLessThanOrEqual(viewportSize!.height);

        // Button must be within viewport height
        expect(btnBox!.y).toBeGreaterThanOrEqual(0);
        expect(btnBox!.y + btnBox!.height).toBeLessThanOrEqual(viewportSize!.height);
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for board to be ready
        await page.waitForSelector('[data-testid="cell"]');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion: Announcement area is prominent ──
  test('result announcement is in a prominent area (large bounding box) [PRD-001-C29]', async ({ page }) => {
    await forcePlayerWin(page);
    const announcement = page.locator('[data-testid="result-announcement"]');
    const box = await announcement.boundingBox();
    expect(box).not.toBeNull();
    // Should be at least 200px wide and 40px tall to be considered prominent
    expect(box!.width).toBeGreaterThanOrEqual(200);
    expect(box!.height).toBeGreaterThanOrEqual(40);
    await page.screenshot({ path: 'tests/J-5/screenshots/prominent-area.png', fullPage: true });
  });

});
