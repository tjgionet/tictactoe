// Contract: the app is served at '/' by npm start (src/main.ts + index.html).
// The board is rendered as [data-testid="board"] containing 9 [data-testid="cell"] elements.
// Each cell carries a data-mark attribute: '' for empty, 'X' for player, 'O' for bot.
// Clicking/tapping a cell triggers handleCellClick internally.
// Game-over state is signalled by a [data-testid="game-status"] element (or similar) OR
// simply by all winning lines being filled — the tests rely only on data-mark attributes
// and cell text content to verify board state.

import { test, expect } from '@playwright/test';

// Helper: get all cells
const getCells = (page: import('@playwright/test').Page) =>
  page.locator('[data-testid="cell"]');

// Helper: get data-mark value of a cell by index
async function getMark(page: import('@playwright/test').Page, index: number): Promise<string> {
  const cells = getCells(page);
  return (await cells.nth(index).getAttribute('data-mark')) ?? '';
}

// Helper: count cells that have a given mark
async function countMarked(page: import('@playwright/test').Page, mark: string): Promise<number> {
  const cells = getCells(page);
  const count = await cells.count();
  let n = 0;
  for (let i = 0; i < count; i++) {
    const m = (await cells.nth(i).getAttribute('data-mark')) ?? '';
    if (m === mark) n++;
  }
  return n;
}

// Helper: find the first empty cell index
async function firstEmpty(page: import('@playwright/test').Page): Promise<number> {
  const cells = getCells(page);
  const count = await cells.count();
  for (let i = 0; i < count; i++) {
    const m = (await cells.nth(i).getAttribute('data-mark')) ?? '';
    if (m === '') return i;
  }
  return -1;
}

// Moved with PRD-005-C8's cases (culled by the owner, 2026-12-24; one test per criterion, kit 0.19.0).
function cellsJ29(page: import('@playwright/test').Page) {
  return page.locator('[data-testid="cell"]');
}
async function firstEmptyIndexJ29(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
    return cs.findIndex(c => c.getAttribute('data-mark') === '');
  });
}
const SCREENSHOTS_J29 = 'tests/J-29/screenshots';
const VIEWPORT_J29 = { width: 375, height: 667 };

// ── Helpers ───────────────────────────────────────────────────────────────

test.describe('J-3 Player move', () => {

  // ── Criterion: On a freshly started game the board awaits the child's tap first,
  //              and no mark is placed on any cell until the child taps an empty cell,
  //              confirming the child always has the opening move.
  test('the child always has the opening move [PRD-001-C14]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'fresh game — all 9 cells start empty, no marks before first tap', run: async (page) => {
        await page.goto('/');
        const cells = getCells(page);
        await expect(cells).toHaveCount(9);

        for (let i = 0; i < 9; i++) {
          const mark = await getMark(page, i);
          expect(mark, `cell ${i} should start empty`).toBe('');
          const text = (await cells.nth(i).textContent()) ?? '';
          expect(text.trim(), `cell ${i} should have no visible text`).toBe('');
        }

        await page.screenshot({ path: 'tests/J-3/screenshots/fresh-game-empty-board.png', fullPage: true });
      } },
      { name: 'child has opening move — first mark on board is X placed by child', run: async (page) => {
        await page.goto('/');

        const xCount = await countMarked(page, 'X');
        const oCount = await countMarked(page, 'O');
        expect(xCount).toBe(0);
        expect(oCount).toBe(0);

        await page.screenshot({ path: 'tests/J-3/screenshots/opening-no-marks.png', fullPage: true });

        // Child taps first
        const cells = getCells(page);
        await cells.nth(0).tap();

        const xAfter = await countMarked(page, 'X');
        expect(xAfter).toBeGreaterThanOrEqual(1);
        expect(await getMark(page, 0)).toBe('X');

        await page.screenshot({ path: 'tests/J-3/screenshots/opening-X-first.png', fullPage: true });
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

  // ── Criterion: Tapping an empty cell marks it with the child's symbol (X)
  test("tapping an empty cell marks it with the child's X [PRD-001-C10]", async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'tapping an empty cell marks it with X', run: async (page) => {
        await page.goto('/');
        const cells = getCells(page);

        // Before tap
        const markBefore = await getMark(page, 0);
        expect(markBefore).toBe('');

        await cells.nth(0).tap();

        // After tap — cell 0 should now be X
        const markAfter = await getMark(page, 0);
        expect(markAfter).toBe('X');

        const text = (await cells.nth(0).textContent()) ?? '';
        expect(text.trim()).toBe('X');

        await page.screenshot({ path: 'tests/J-3/screenshots/after-first-tap-X-placed.png', fullPage: true });
      } },
      { name: 'child always places X (not O) on each tap', run: async (page) => {
        await page.goto('/');
        const cells = getCells(page);

        const xBefore = await countMarked(page, 'X');
        expect(xBefore).toBe(0);

        await cells.nth(2).tap();

        const xAfter = await countMarked(page, 'X');
        expect(xAfter).toBe(1);
        expect(await getMark(page, 2)).toBe('X');

        await page.screenshot({ path: 'tests/J-3/screenshots/child-places-X.png', fullPage: true });
      } },
      { name: 'child tap places X in the tapped cell (PRD-001 player move)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J29);
        await page.goto('/');

        const idx = await firstEmptyIndexJ29(page);
        await cellsJ29(page).nth(idx).click();
        await expect(cellsJ29(page).nth(idx)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        await page.screenshot({ path: `${SCREENSHOTS_J29}/19-prd001-player-move.png` });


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

  // ── Criterion: The board state updates immediately after a tap
  test('board state updates immediately after the tap (no async delay) [PRD-001-C12]', async ({ page }) => {
    await page.goto('/');
    const cells = getCells(page);

    // Record time before tap
    const before = Date.now();
    await cells.nth(4).tap();
    const after = Date.now();

    // The mark must be visible right after the tap call returns (synchronous DOM update)
    const mark = await getMark(page, 4);
    expect(mark).toBe('X');

    // The whole operation should complete well within 500 ms
    expect(after - before).toBeLessThan(500);

    await page.screenshot({ path: 'tests/J-3/screenshots/immediate-state-update.png', fullPage: true });
  });

  // ── Criterion: Tapping an already-marked cell has no effect
  test('tapping an already-marked cell has no effect [PRD-001-C11]', async ({ page }) => {
    await page.goto('/');
    const cells = getCells(page);

    // Tap cell 0 → X is placed
    await cells.nth(0).tap();
    expect(await getMark(page, 0)).toBe('X');

    // Let the bot's reply land first (J-4: 100–500 ms after the tap), so the snapshot includes it
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1, undefined, { timeout: 3000 });

    // Remember the whole board snapshot after first tap (including any bot move)
    const snapshot: string[] = [];
    for (let i = 0; i < 9; i++) snapshot.push(await getMark(page, i));

    // Tap cell 0 again — should be a no-op
    await cells.nth(0).tap();

    for (let i = 0; i < 9; i++) {
      const mark = await getMark(page, i);
      expect(mark, `cell ${i} changed after re-tap`).toBe(snapshot[i]);
    }

    await page.screenshot({ path: 'tests/J-3/screenshots/retap-no-effect.png', fullPage: true });
  });

  // ── Criterion: Tapping any cell after the game has reached a win, loss, or draw state
  //              has no effect on the board.
  //
  // Strategy: force a win by filling a row with X (we control taps on empty cells and
  // allow the bot to move; we keep going until we detect gameOver by checking that
  // further taps on empty cells produce no new X).
  //
  // Simpler deterministic approach: repeatedly tap the same empty-looking cell to try
  // to reach a terminal state, then verify no further changes occur.
  //
  // Most reliable approach: drive the game to completion by tapping cells until no
  // empty cell can be found, or until a winner mark pattern exists, then verify
  // that tapping any remaining empty cell leaves the board unchanged.
  test('tapping any cell after game ends has no effect [PRD-001-C13]', async ({ page }) => {
    await page.goto('/');
    const cells = getCells(page);

    // Play through the whole game: repeatedly tap the first empty cell until the game
    // signals it is over (we detect this when tapping an empty cell does NOT place X,
    // meaning handleCellClick returned early due to gameOver).
    let rounds = 0;
    while (rounds < 9) {
      const emptyIdx = await firstEmpty(page);
      if (emptyIdx === -1) break; // board full

      const markBefore = await getMark(page, emptyIdx);
      await cells.nth(emptyIdx).tap();
      const markAfter = await getMark(page, emptyIdx);

      if (markAfter === markBefore) {
        // tap had no effect → game is already over
        break;
      }
      rounds++;
      // Let the bot reply before the next tap (J-4: within 500 ms; taps meanwhile are ignored)
      await page.waitForTimeout(1300);

      // Check if game is over: if tapping the next empty cell leaves it empty
      const nextEmpty = await firstEmpty(page);
      if (nextEmpty === -1) break; // no empty cells remain
    }

    // Take snapshot of terminal board
    await page.screenshot({ path: 'tests/J-3/screenshots/terminal-board.png', fullPage: true });

    const terminalSnapshot: string[] = [];
    for (let i = 0; i < 9; i++) terminalSnapshot.push(await getMark(page, i));

    // Now tap every cell (empty or not) — none should change
    for (let i = 0; i < 9; i++) {
      await cells.nth(i).tap();
    }

    for (let i = 0; i < 9; i++) {
      const mark = await getMark(page, i);
      expect(mark, `cell ${i} changed after game over`).toBe(terminalSnapshot[i]);
    }

    await page.screenshot({ path: 'tests/J-3/screenshots/post-gameover-taps-no-effect.png', fullPage: true });
  });

});
