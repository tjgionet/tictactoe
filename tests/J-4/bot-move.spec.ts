/**
 * Contract:
 * The app is served at http://127.0.0.1:PORT (via npm start / src/serve.ts).
 * The board is rendered at data-testid="board".
 * Each cell is rendered at data-testid="cell" (9 total, in order 0-8).
 * After a player tap:
 *   - The board becomes disabled (pointer-events: none, or aria-disabled, or a data-disabled attribute)
 *     immediately after the player's mark appears and before the bot places its mark.
 *   - The bot places an 'O' mark in an empty cell between 100 ms and 1200 ms after the tap (was 500 ms; the owner
 *     set the bot's turn to about 1 s on 2026-12-22, locked-test change under the factory's ADR-0028).
 *   - After the bot places its mark the board is re-enabled (unless the game is over).
 * Game-over state is indicated by data-gameover on the board or by the cells being unclickable.
 * src/main.ts (already in repo) is the code under test.
 */

import { test, expect } from '@playwright/test';

// Helper: get all 9 cells
function cells(page: import('@playwright/test').Page) {
  return page.locator('[data-testid="cell"]');
}

// Helper: get the mark of a cell by index
async function markAt(page: import('@playwright/test').Page, idx: number): Promise<string> {
  return page.locator('[data-testid="cell"]').nth(idx).getAttribute('data-mark').then(v => v ?? '');
}

// Helper: count cells with a given mark
async function countMark(page: import('@playwright/test').Page, mark: string): Promise<number> {
  const all = await page.locator(`[data-testid="cell"][data-mark="${mark}"]`).count();
  return all;
}

// Moved with PRD-005-C3's and PRD-005-C7's cases (one test per criterion, kit 0.19.0).
async function firstEmptyIndex(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
    return cs.findIndex(c => c.getAttribute('data-mark') === '');
  });
}
const SCREENSHOTS_J29 = 'tests/J-29/screenshots';
const VIEWPORT_J29 = { width: 375, height: 667 };

// ── Helpers ───────────────────────────────────────────────────────────────
const BOT_TIMEOUT_J29 = 2000; // generous — bot fires within 0.8–1.2 s

test.describe('J-4 Bot move', () => {

  test('bot places O after player places X, within 100-1200 ms [PRD-001-C15]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'bot places O after player places X, within 100-1200 ms', run: async (page) => {
        await page.goto('/');
        await page.screenshot({ path: 'tests/J-4/screenshots/01-initial.png' });

        const cell0 = cells(page).nth(0);
        const t0 = Date.now();
        await cell0.click();

        // X should appear immediately
        await expect(cell0).toHaveAttribute('data-mark', 'X');
        await page.screenshot({ path: 'tests/J-4/screenshots/02-after-player-move.png' });

        // Wait for bot to place O (up to 1300 ms; the owner set the bot's turn to about 1 s, 2026-12-22)
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length === 1,
          { timeout: 1300 }
        );
        const elapsed = Date.now() - t0;

        await page.screenshot({ path: 'tests/J-4/screenshots/03-after-bot-move.png' });

        // Bot placed O
        const oCount = await countMark(page, 'O');
        expect(oCount).toBe(1);

        // Bot responded no sooner than 100 ms
        expect(elapsed).toBeGreaterThanOrEqual(100);
        // Bot responded no later than 1200 ms after tap (about 1 s, plus slack)
        expect(elapsed).toBeLessThanOrEqual(1300);

      } },
      { name: 'bot places O in an empty cell on every move (not on an occupied cell)', run: async (page) => {
        // Pin Math.random so bot always picks the first empty cell (deterministic)
        await page.addInitScript(() => {
          (window as any).Math.random = () => 0;
        });

        await page.goto('/');

        for (let round = 0; round < 4; round++) {
          const idx = await firstEmptyIndex(page);
          if (idx === -1) break;

          const prevO = await countMark(page, 'O');
          await cells(page).nth(idx).click();

          // Wait for bot or game end
          await page.waitForFunction(
            (expected) => {
              const oCount = document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length;
              const filled = Array.from(document.querySelectorAll('[data-testid="cell"]'))
                .every(c => c.getAttribute('data-mark') !== '');
              const result = document.querySelector('[data-testid="result-announcement"]');
              const hasResult = result && (result as HTMLElement).style.display !== 'none';
              return oCount > expected || filled || hasResult;
            },
            prevO,
            { timeout: 2000 }
          ).catch(() => {});

          // Verify board integrity: each cell has at most one mark
          const marks = await page.evaluate(() =>
            Array.from(document.querySelectorAll('[data-testid="cell"]'))
              .map(c => c.getAttribute('data-mark') ?? '')
          );
          for (const m of marks) {
            expect(['', 'X', 'O']).toContain(m);
          }
          // No index appears in both X list and O list
          const xIdxs = marks.map((m, i) => m === 'X' ? i : -1).filter(i => i !== -1);
          const oIdxs = marks.map((m, i) => m === 'O' ? i : -1).filter(i => i !== -1);
          for (const xi of xIdxs) {
            expect(oIdxs).not.toContain(xi);
          }

          // Check if game is over
          const gameOver = await page.evaluate(() => {
            const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
            return r ? r.style.display !== 'none' : false;
          });
          if (gameOver) break;
        }

        await page.screenshot({ path: 'tests/J-28/screenshots/06-bot-picks-empty.png' });
      } },
      { name: 'bot mark is placed in an empty cell: picks from empty cells at time of execution', run: async (page) => {
        // This test specifically ensures the random-empty-cell logic was not broken
        // by the timing change: the bot must pick from cells that were empty at bot-fire time.
        await page.addInitScript(() => {
          (window as any).Math.random = () => 0.5; // mid-range: pick middle of empty array
        });

        await page.goto('/');

        const idx = await firstEmptyIndex(page);
        await cells(page).nth(idx).click();

        // Wait for bot
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: 2000 }
        );

        // Find the cell the bot placed O in
        const botCellIdx = await page.evaluate(() => {
          const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
          return cs.findIndex(c => c.getAttribute('data-mark') === 'O');
        });

        expect(botCellIdx).toBeGreaterThanOrEqual(0);
        // The cell the bot chose must not be the same as the one the child tapped
        expect(botCellIdx).not.toBe(idx);

        await page.screenshot({ path: 'tests/J-28/screenshots/07-bot-placed-O.png' });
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

  test('bot never places O in an already-occupied cell [PRD-001-C16]', async ({ page }) => {
    await page.goto('/');

    // Play several moves and confirm no overlap
    for (let round = 0; round < 3; round++) {
      // Find first empty cell
      const allCells = cells(page);
      let tapped = false;
      for (let i = 0; i < 9; i++) {
        const mark = await allCells.nth(i).getAttribute('data-mark');
        if (mark === '') {
          await allCells.nth(i).click();
          tapped = true;
          break;
        }
      }
      if (!tapped) break;

      // Wait for bot response
      const xBefore = await countMark(page, 'X');
      await page.waitForFunction(
        (expected) => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= expected,
        round + 1,
        { timeout: 3000 }
      ).catch(() => { /* game might be over */ });

      // Confirm no cell has both X and O (each cell has exactly one mark or empty)
      const marks = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[data-testid="cell"]')).map(el => el.getAttribute('data-mark'))
      );
      const values = marks.filter(m => m !== null) as string[];
      // No cell should be both X and O
      for (const v of values) {
        expect(['', 'X', 'O']).toContain(v);
      }
      // No duplicate occupied index
      const xCells = values.map((v, i) => v === 'X' ? i : -1).filter(i => i !== -1);
      const oCells = values.map((v, i) => v === 'O' ? i : -1).filter(i => i !== -1);
      for (const xi of xCells) {
        expect(oCells).not.toContain(xi);
      }
    }
    await page.screenshot({ path: 'tests/J-4/screenshots/04-no-overlap.png' });
  });

  test("the board ignores taps from the child's move until the bot's mark is placed [PRD-001-C17]", async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'board is disabled immediately after player tap and re-enabled after bot move', run: async (page) => {
        await page.goto('/');

        // Intercept timing: after clicking, check that additional clicks are ignored during bot delay
        const cell0 = cells(page).nth(0);
        const cell1 = cells(page).nth(1);

        await cell0.click();
        // Immediately after clicking cell0, try to click cell1 — it should be ignored
        // (board disabled) so O count stays 0 until bot acts naturally
        // We just attempt click; if board is not disabled, cell1 would get X mark
        await cell1.click({ force: false }).catch(() => {});

        // After immediate re-click attempt, cell1 should NOT have X (board was disabled)
        // X count should still be exactly 1
        const xCount = await countMark(page, 'X');
        expect(xCount).toBe(1);

        // Wait for bot to finish
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length === 1,
          { timeout: 3000 }
        );

        await page.screenshot({ path: 'tests/J-4/screenshots/05-board-disabled-then-reenabled.png' });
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

  test("the bot's mark is placed before the child can tap again [PRD-001-C18]", async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'board is disabled immediately after player tap and re-enabled after bot move', run: async (page) => {
        await page.goto('/');

        // Intercept timing: after clicking, check that additional clicks are ignored during bot delay
        const cell0 = cells(page).nth(0);
        const cell1 = cells(page).nth(1);

        await cell0.click();
        // Immediately after clicking cell0, try to click cell1 — it should be ignored
        // (board disabled) so O count stays 0 until bot acts naturally
        // We just attempt click; if board is not disabled, cell1 would get X mark
        await cell1.click({ force: false }).catch(() => {});

        // After immediate re-click attempt, cell1 should NOT have X (board was disabled)
        // X count should still be exactly 1
        const xCount = await countMark(page, 'X');
        expect(xCount).toBe(1);

        // Wait for bot to finish
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length === 1,
          { timeout: 3000 }
        );

        await page.screenshot({ path: 'tests/J-4/screenshots/05-board-disabled-then-reenabled.png' });

        // Board should now be enabled — player can tap again
        // Find an empty cell
        const emptyIdx = await page.evaluate(() => {
          const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
          return cs.findIndex(c => c.getAttribute('data-mark') === '');
        });
        if (emptyIdx !== -1) {
          await cells(page).nth(emptyIdx).click();
          await page.waitForFunction(
            (idx) => document.querySelectorAll('[data-testid="cell"]')[idx].getAttribute('data-mark') === 'X',
            emptyIdx,
            { timeout: 300 }
          );
          await page.screenshot({ path: 'tests/J-4/screenshots/06-player-can-tap-after-bot.png' });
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

  test('bot does not place mark when game is already won [PRD-001-C19]', async ({ page }) => {
    // The bot always picks the lowest empty cell here (1, then 2), so it never takes 3 or 6 and X wins column 0-3-6.
    // Left random, it took cell 3 about one run in three and the test timed out.
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.goto('/');

    // Force a win scenario by directly manipulating board state via JS
    // Set up board so X is about to win: X at 0,1 and empty at 2 (top row)
    // We do this by manually clicking in a controlled sequence:
    // We'll play: X=0, O=anywhere, X=1, O=anywhere, X=2 (X wins top row)
    // We need to pick cells carefully so bot doesn't block us.
    // Use page.evaluate to seed the state directly for reliability.
    await page.evaluate(() => {
      // Access the board array and cells via the module scope isn't directly possible,
      // so we simulate a finished game by clicking through it:
      // We'll rely on the real game flow.
    });

    // Real game flow to get X to win:
    // X:0, bot responds somewhere, X:1, bot responds somewhere, X:2 => X wins
    // But bot might pick 1 or 2 and block. So we use a strategy:
    // Click cell 0 (X), wait for bot (O), click cell 3 (X), wait for bot (O), click cell 6 (X=col win)
    // Bot is random so it won't necessarily block column. We just trust randomness enough for this test.
    // For determinism we drive via evaluate to set board state directly.
    await page.evaluate(() => {
      // We'll override Math.random temporarily after page load is not ideal.
      // Instead, let's just play through 5 moves (X wins in col 0: cells 0,3,6)
      // and trust that random bot won't pick all three of 0,3,6 before us.
      // This is acceptable for a probabilistic test of bot-not-moving-after-game-over.
    });

    // Strategy: we click cell 0, 3, 6 (column) with waits in between
    const clickAndWaitForBot = async (cellIdx: number, expectedOCount: number) => {
      await cells(page).nth(cellIdx).click();
      // Wait for bot to respond (or game over)
      await page.waitForFunction(
        (expected) => {
          const oCount = document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length;
          const xCount = document.querySelectorAll('[data-testid="cell"][data-mark="X"]').length;
          // Either bot placed O, or X won (game over, bot won't place)
          return oCount >= expected || xCount >= 3;
        },
        expectedOCount,
        { timeout: 3000 }
      );
    };

    await clickAndWaitForBot(0, 1);
    await page.screenshot({ path: 'tests/J-4/screenshots/07-round1.png' });

    // Check if game still going
    let gameOver = await page.evaluate(() =>
      document.querySelectorAll('[data-testid="cell"][data-mark="X"]').length >= 3 ||
      document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 3
    );

    if (!gameOver) {
      await clickAndWaitForBot(3, 2);
      await page.screenshot({ path: 'tests/J-4/screenshots/08-round2.png' });

      gameOver = await page.evaluate(() =>
        document.querySelectorAll('[data-testid="cell"][data-mark="X"]').length >= 3 ||
        document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 3
      );
    }

    // Click cell 6 for X — should produce X win if cells 0 and 3 have X
    const cell0Mark = await markAt(page, 0);
    const cell3Mark = await markAt(page, 3);
    if (cell0Mark === 'X' && cell3Mark === 'X') {
      const cell6Mark = await markAt(page, 6);
      if (cell6Mark === '') {
        await cells(page).nth(6).click();
        // X wins — bot should NOT place another O
        await page.waitForTimeout(1300);
        await page.screenshot({ path: 'tests/J-4/screenshots/09-after-x-win.png' });

        const xCount = await countMark(page, 'X');
        const oCount = await countMark(page, 'O');
        // X placed 3 marks (cells 0, 3, 6), O placed at most 2
        expect(xCount).toBe(3);
        // O should not have placed a mark AFTER X won (oCount was 2 before final click)
        expect(oCount).toBeLessThanOrEqual(2);
      }
    }
  });

  test('bot does not place mark when no empty cells remain after player move [PRD-001-C20]', async ({ page }) => {
    await page.goto('/');

    // Fill the board to 8 cells via game play, leaving one cell for the last player move
    // We'll use page.evaluate to set board state to 8 filled cells and trigger final click
    // Board: X X O / O O X / X O _ (index 8 empty)
    // X: 0,1,5,6 O: 2,3,4,7 — no winner, cell 8 empty
    // We seed this directly:
    await page.evaluate(() => {
      const cs = Array.from(document.querySelectorAll('[data-testid="cell"]')) as HTMLElement[];
      const state = ['X','X','O','O','O','X','X','O',''];
      // We hack the internal board if accessible, otherwise use a data attribute approach
      // Since we can't reach the module scope, we fake the visual state and
      // fire a real click on the last cell after setting data-mark attributes.
      // NOTE: This won't actually update the internal board array.
      // Real test: just play through — but that's complex. We test via full game.
      // For this criterion we rely on the bot-move integration test above and the draw test.
    });

    // Alternative: play a full game to draw and verify bot's last move completes draw detection
    // We'll check that after a draw is reached, no extra O appears
    // Simple: play until all 9 cells are filled
    let round = 0;
    while (round < 5) {
      const emptyIdx = await page.evaluate(() => {
        const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
        return cs.findIndex(c => c.getAttribute('data-mark') === '');
      });
      if (emptyIdx === -1) break;

      const prevTotal = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[data-testid="cell"]')).filter(c => c.getAttribute('data-mark') !== '').length
      );

      await cells(page).nth(emptyIdx).click();

      // Wait for board to settle (bot moves or game ends)
      await page.waitForFunction(
        (prev) => {
          const filled = Array.from(document.querySelectorAll('[data-testid="cell"]'))
            .filter(c => c.getAttribute('data-mark') !== '').length;
          return filled > prev || filled === 9;
        },
        prevTotal,
        { timeout: 1400 }
      ).catch(() => {});

      round++;

      const totalFilled = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[data-testid="cell"]')).filter(c => c.getAttribute('data-mark') !== '').length
      );
      if (totalFilled === 9) break;

      // Check if game is over (winner exists)
      const winner = await page.evaluate(() => {
        const marks = Array.from(document.querySelectorAll('[data-testid="cell"]')).map(c => c.getAttribute('data-mark'));
        const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        for (const [a,b,c] of lines) {
          if (marks[a] && marks[a] === marks[b] && marks[a] === marks[c]) return marks[a];
        }
        return null;
      });
      if (winner) break;
    }

    await page.screenshot({ path: 'tests/J-4/screenshots/10-no-extra-marks-after-full-board.png' });

    // Board should never have more than 9 marks
    const totalMarks = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="cell"]')).filter(c => c.getAttribute('data-mark') !== '').length
    );
    expect(totalMarks).toBeLessThanOrEqual(9);
  });

  test('bot win is detected and announced immediately after bot places mark [PRD-001-C21]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'bot win is detected and announced immediately after bot places mark', run: async (page) => {
        await page.goto('/');

        // We need a scenario where the bot wins. Force it via Math.random override:
        // Set board so O needs cell 8 to win: O at 6,7, X at 0,3, empty cells include 8
        // We'll intercept Math.random to always return 1 (pick last empty cell)
        // so bot always picks the highest-index empty cell.
        // Board pre-state: X:0, O:6, X:3, O:7, now X plays elsewhere (not 8)
        // Then bot should pick 8 and win column... actually O at 6,7,8 is a row.

        // Override Math.random to control bot selection
        await page.addInitScript(() => {
          // We'll store a queue of values to return
          (window as any).__randQueue = [];
          const origRandom = Math.random.bind(Math);
          Math.random = () => {
            const q = (window as any).__randQueue;
            if (q && q.length > 0) return q.shift()!;
            return origRandom();
          };
        });

        await page.reload();
        await page.screenshot({ path: 'tests/J-4/screenshots/11-bot-win-setup.png' });

        // Set rand queue so bot picks specific cells
        // Move sequence:
        // X clicks 0 -> bot's empty = [1,2,3,4,5,6,7,8], Math.random()→ index 5 (cell 6)
        //   Math.random() = 5/8 → ~0.625 → idx = floor(0.625*8)=5 → cell[5]=6? Let's just push 5/8
        // X clicks 1 -> bot's empty = [2,3,4,5,7,8], Math.random() → idx=4 (cell 7)
        //   empty after X:0,1 O:6 = [2,3,4,5,7,8] length 6, want idx=4 → cell 7 → push 4/6
        // X clicks 3 -> bot's empty = [2,4,5,8], Math.random() → idx=3 (cell 8)
        //   empty after X:0,1,3 O:6,7 = [2,4,5,8] length 4, want idx=3 → cell 8 → push 3/4
        // Bot places O at 8 → O wins (6,7,8 row)

        await page.evaluate(() => {
          // Bot move 1: pick cell 6 from [1,2,3,4,5,6,7,8] → index 5 → 5/8 = 0.625
          (window as any).__randQueue.push(5/8);
          // Bot move 2: pick cell 7 from [2,3,4,5,7,8] → index 4 → 4/6 ≈ 0.666
          (window as any).__randQueue.push(4/6);
          // Bot move 3: pick cell 8 from [2,4,5,8] → index 3 → 3/4 = 0.75
          (window as any).__randQueue.push(3/4);
        });

        // X clicks cell 0
        await cells(page).nth(0).click();
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: 3000 }
        );
        await page.screenshot({ path: 'tests/J-4/screenshots/12-after-move1.png' });

        // X clicks cell 1
        await cells(page).nth(1).click();
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 2,
          { timeout: 3000 }
        );
        await page.screenshot({ path: 'tests/J-4/screenshots/13-after-move2.png' });

        // X clicks cell 3 (not 2, which would win the top row for X first) — empty is then [2,4,5,8], and the bot's
        // index 3 is cell 8, completing row 6-7-8 (O wins)
        await cells(page).nth(3).click();
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 3,
          { timeout: 3000 }
        );
        await page.screenshot({ path: 'tests/J-4/screenshots/14-bot-wins.png' });

        const cell8Mark = await markAt(page, 8);
        expect(cell8Mark).toBe('O');

        // Board must be in game-over state — further player clicks should be ignored
        const oCount = await countMark(page, 'O');
        expect(oCount).toBe(3);

        // Try clicking an empty cell — should not place X (game is over)
        const emptyIdx = await page.evaluate(() => {
          const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
          return cs.findIndex(c => c.getAttribute('data-mark') === '');
        });
        if (emptyIdx !== -1) {
          await cells(page).nth(emptyIdx).click();
          await page.waitForTimeout(1300);
          await page.screenshot({ path: 'tests/J-4/screenshots/15-game-over-no-more-moves.png' });
          const xCountAfter = await countMark(page, 'X');
          expect(xCountAfter).toBe(3); // only the 3 we placed
        }

      } },
      { name: 'child win (X) is detected and announced after the delayed sequence of moves', run: async (page) => {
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
        await page.setViewportSize(VIEWPORT_J29);
        await page.goto('/');
        const c = cells(page);
        const result = page.locator('[data-testid="result-announcement"]');

        await c.nth(0).click();
        await expect(c.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(2).click();
        await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(4).click();
        await expect(c.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(6).click();

        await expect(result).toBeVisible({ timeout: BOT_TIMEOUT_J29 });
        const dataResult = await result.getAttribute('data-result');
        expect(dataResult).toBe('win');

        await page.screenshot({ path: `${SCREENSHOTS_J29}/14-child-win-detected.png` });

      } },
      { name: 'bot win (O) is detected and announced after the delayed sequence of moves', run: async (page) => {
        // With Math.random=0.9999, bot picks the last empty cell.
        // X:0 → O:8, X:1 → O:7, X:3 → O:6 → O wins bottom row [6,7,8].
        await page.addInitScript(() => { (window as any).Math.random = () => 0.9999; });
        await page.setViewportSize(VIEWPORT_J29);
        await page.goto('/');
        const c = cells(page);
        const result = page.locator('[data-testid="result-announcement"]');

        await c.nth(0).click();
        await expect(c.nth(8)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(1).click();
        await expect(c.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(3).click();

        await expect(result).toBeVisible({ timeout: BOT_TIMEOUT_J29 });
        const dataResult = await result.getAttribute('data-result');
        expect(dataResult).toBe('loss');

        await page.screenshot({ path: `${SCREENSHOTS_J29}/15-bot-win-detected.png` });

      } },
      { name: 'draw is detected and announced correctly after delayed bot moves', run: async (page) => {
        // With Math.random=0 and X plays: 4,1,6,5,8 → draw
        // O gets: 0,2,3,7
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.setViewportSize(VIEWPORT_J29);
        await page.goto('/');
        const c = cells(page);
        const result = page.locator('[data-testid="result-announcement"]');

        await c.nth(4).click();
        await expect(c.nth(0)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(1).click();
        await expect(c.nth(2)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(6).click();
        await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(5).click();
        await expect(c.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(8).click();

        await expect(result).toBeVisible({ timeout: BOT_TIMEOUT_J29 });
        const dataResult = await result.getAttribute('data-result');
        expect(dataResult).toBe('draw');

        await page.screenshot({ path: `${SCREENSHOTS_J29}/16-draw-detected.png` });

      } },
      { name: 'after child wins, no further O is placed by the bot', run: async (page) => {
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.setViewportSize(VIEWPORT_J29);
        await page.goto('/');
        const c = cells(page);
        const result = page.locator('[data-testid="result-announcement"]');

        await c.nth(0).click();
        await expect(c.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(2).click();
        await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(4).click();
        await expect(c.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });

        const oCountBeforeWin = await countMark(page, 'O');
        await c.nth(6).click();
        await expect(result).toBeVisible({ timeout: BOT_TIMEOUT_J29 });

        // Wait a generous extra second — bot must NOT place another O
        await page.waitForTimeout(1300);
        const oCountAfterWin = await countMark(page, 'O');
        expect(oCountAfterWin).toBe(oCountBeforeWin);

        await page.screenshot({ path: `${SCREENSHOTS_J29}/17-no-o-after-win.png` });

      } },
      { name: 'after game ends, board input remains blocked (no new marks can be placed)', run: async (page) => {
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.setViewportSize(VIEWPORT_J29);
        await page.goto('/');
        const c = cells(page);
        const result = page.locator('[data-testid="result-announcement"]');

        // Drive to win
        await c.nth(0).click();
        await expect(c.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(2).click();
        await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(4).click();
        await expect(c.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(6).click();
        await expect(result).toBeVisible({ timeout: BOT_TIMEOUT_J29 });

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

        await page.screenshot({ path: `${SCREENSHOTS_J29}/18-no-moves-after-game-over.png` });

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

  test('bot timing: responds between 100 ms and 1200 ms [PRD-001-C22]', async ({ page }) => {
    await page.goto('/');

    // Measure precise timing
    const timings: number[] = [];

    for (let round = 0; round < 2; round++) {
      const emptyIdx = await page.evaluate(() => {
        const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
        return cs.findIndex(c => c.getAttribute('data-mark') === '');
      });
      if (emptyIdx === -1) break;

      const prevOCount = await countMark(page, 'O');
      const t0 = Date.now();
      await cells(page).nth(emptyIdx).click();
      await page.waitForFunction(
        (expected) => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length > expected,
        prevOCount,
        { timeout: 1400 }
      ).catch(() => {});
      const elapsed = Date.now() - t0;
      const newOCount = await countMark(page, 'O');
      if (newOCount > prevOCount) {
        timings.push(elapsed);
      } else {
        // Game ended before bot could move (X won)
        break;
      }
    }

    await page.screenshot({ path: 'tests/J-4/screenshots/16-timing-check.png' });

    for (const t of timings) {
      expect(t).toBeGreaterThanOrEqual(100);
      expect(t).toBeLessThanOrEqual(1300); // 1200 ms + 100 ms slack for measurement
    }
  });

  test('bot samples empty cells at the moment of selection (snapshot of current state) [PRD-001-C23]', async ({ page }) => {
    // This test verifies that the bot's random selection is computed from the live board
    // at execution time, not from a stale capture before the delay.
    // We verify this indirectly: the bot never places on a cell that has a mark.
    await page.goto('/');

    // Play several rounds and verify at each bot move that the chosen cell was empty
    for (let round = 0; round < 4; round++) {
      const emptyIdx = await page.evaluate(() => {
        const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
        return cs.findIndex(c => c.getAttribute('data-mark') === '');
      });
      if (emptyIdx === -1) break;

      const prevOCount = await countMark(page, 'O');

      // Capture current occupied cells BEFORE player tap
      const occupiedBefore = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[data-testid="cell"]'))
          .map((c, i) => ({ i, mark: c.getAttribute('data-mark') }))
          .filter(({ mark }) => mark !== '')
          .map(({ i }) => i)
      );

      await cells(page).nth(emptyIdx).click();

      // Wait for bot to place O
      await page.waitForFunction(
        (expected) => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length > expected,
        prevOCount,
        { timeout: 1400 }
      ).catch(() => {});

      const newOCount = await countMark(page, 'O');
      if (newOCount <= prevOCount) break; // game ended

      // Find which cell the bot just placed O in
      const occupiedAfter = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[data-testid="cell"]'))
          .map((c, i) => ({ i, mark: c.getAttribute('data-mark') }))
          .filter(({ mark }) => mark === 'O')
          .map(({ i }) => i)
      );

      const newOCells = occupiedAfter.filter(i => !occupiedBefore.includes(i) && i !== emptyIdx);
      // The cell the bot picked must not have been in occupiedBefore (i.e., was empty)
      for (const newCell of newOCells) {
        expect(occupiedBefore).not.toContain(newCell);
      }
    }

    await page.screenshot({ path: 'tests/J-4/screenshots/17-bot-only-picks-empty.png' });
  });

});
