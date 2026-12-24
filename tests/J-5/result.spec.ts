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
