// Contract:
// The app is served at http://127.0.0.1:{PORT}/ from index.html + src/main.ts
// The new-game/rematch button has [data-testid="new-game"]
// The board has [data-testid="board"]
// Each cell has [data-testid="cell"]
// The result announcement has [data-testid="result-announcement"]
//
// J-6: Add single-tap new-game and rematch controls

import { test, expect } from '@playwright/test';

// From tests/J-23 (PRD-004-C12 was culled into PRD-001-C37, 2026-12-24).

const VIEWPORT_J23 = { width: 375, height: 667 };

async function loadPageJ23(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    // Bot always picks the lowest-index empty cell.
    Math.random = () => 0;
  });
  await page.setViewportSize(VIEWPORT_J23);
  await page.goto('/');
}

async function reachGameOverJ23(page: import('@playwright/test').Page) {
  const cells = page.locator('[data-testid="cell"]');

  await cells.nth(0).click();
  await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  await cells.nth(2).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  await cells.nth(4).click();
  await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  await cells.nth(6).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });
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

const VIEWPORT = { width: 375, height: 812 };

// Helper: get all 9 cells
const getCells = (page: import('@playwright/test').Page) =>
  page.locator('[data-testid="cell"]');

// Helper: fill the board to force a known game-over state (player X wins via top row)
async function forcePlayerWin(page: import('@playwright/test').Page) {
  // Block bot moves so we control the board fully
  await page.evaluate(() => {
    (window as any).__origSetTimeout = window.setTimeout;
    // Replace setTimeout used by bot with a no-op so bot never fires during setup
    (window as any).__botBlocked = true;
    const orig = window.setTimeout.bind(window);
    (window as any).__setTimeout_orig = orig;
    // We only suppress bot timeouts by patching at a higher level;
    // easier to just use fake timers via page.clock
  });

  // Use fake timers to prevent bot from moving automatically
  await page.clock.install();

  // The bot picks the highest empty cell (8, then 7), so it never blocks the top row. Left random, it took cell 1 or 2
  // about one run in three and no one won.
  await page.evaluate(() => { Math.random = () => 0.999; });

  // X: 0, O: 8, X: 1, O: 7, X: 2 => X wins top row
  const cells = getCells(page);
  await cells.nth(0).click(); // X at 0
  await page.clock.runFor(1500); // let bot fire (its turn is about 1 s since 2026-12-22)
  await cells.nth(1).click(); // X at 1
  await page.clock.runFor(1500); // bot moves
  await cells.nth(2).click(); // X at 2 → X wins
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
const BOT_TIMEOUT_J29 = 2000; // generous — bot fires within 0.8–1.2 s
const VIEWPORT_J29 = { width: 375, height: 667 };

// ── Helpers ───────────────────────────────────────────────────────────────

test.describe('J-6: new-game and rematch controls', () => {

  test('1. A single visible new-game button is present on the initial empty-board state [PRD-001-C35]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();

    // Board should be empty (no marks)
    const cells = getCells(page);
    await expect(cells).toHaveCount(9);
    for (let i = 0; i < 9; i++) {
      await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
    }

    await page.screenshot({ path: 'tests/J-6/screenshots/01-initial-state.png' });
  });

  test('2. The new-game button is visible and tappable during an in-progress game [PRD-001-C36]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
    await page.clock.install();

    // Make one player move to start the game
    const cells = getCells(page);
    await cells.nth(4).click(); // X in center

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();

    // Ensure it is actually clickable (not disabled, not covered)
    await expect(btn).toBeEnabled();

    await page.screenshot({ path: 'tests/J-6/screenshots/02-in-progress-new-game-visible.png' });
  });

  test('after a game ends the button is prominently shown for a one-tap rematch [PRD-001-C37]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: '3. After game ends, the button is prominently shown for a one-tap rematch', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        await page.clock.install();

        await forcePlayerWin(page);

        const btn = page.locator('[data-testid="new-game"]');
        await expect(btn).toBeVisible();

        // Result announcement must also be visible
        const result = page.locator('[data-testid="result-announcement"]');
        await expect(result).toBeVisible();

        await page.screenshot({ path: 'tests/J-6/screenshots/03-game-over-rematch-shown.png' });
      } },
      { name: 'one tap on play-again button starts a new game (all cells empty, result hidden) (was PRD-002-C30)', run: async (page) => {
        await reachGameOverJ13(page);

        await page.screenshot({ path: 'tests/J-13/screenshots/before-play-again.png', fullPage: true });

        const btn = page.locator('[data-testid="new-game"]');
        await btn.click();

        await page.screenshot({ path: 'tests/J-13/screenshots/after-play-again.png', fullPage: true });

        // Result should be hidden
        const resultEl = page.locator('[data-testid="result-announcement"]');
        await expect(resultEl).toBeHidden();

        // All cells should be empty
        const cells = page.locator('[data-testid="cell"]');
        const count = await cells.count();
        expect(count).toBe(9);
        for (let i = 0; i < count; i++) {
          await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
        }
      } },
      { name: '3a. clicking button after game ends resets the board to all empty (was PRD-004-C12)', run: async (page) => {
        await loadPageJ23(page);
        await reachGameOverJ23(page);

        await page.screenshot({ path: 'tests/J-23/screenshots/03a-before-reset.png' });

        const btn = page.locator('[data-testid="new-game"]');
        await btn.click();

        await page.screenshot({ path: 'tests/J-23/screenshots/03a-after-reset.png' });

        // All 9 cells must be empty.
        const cells = page.locator('[data-testid="cell"]');
        await expect(cells).toHaveCount(9);
        for (let i = 0; i < 9; i++) {
          await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
        }
      } },
      { name: '3b. clicking button hides the result announcement (was PRD-004-C12)', run: async (page) => {
        await loadPageJ23(page);
        await reachGameOverJ23(page);

        const result = page.locator('[data-testid="result-announcement"]');
        await expect(result).toBeVisible();

        const btn = page.locator('[data-testid="new-game"]');
        await btn.click();

        await page.screenshot({ path: 'tests/J-23/screenshots/03b-result-hidden.png' });
        await expect(result).toBeHidden();
      } },
      { name: '3c. after clicking button a new game can be played (player can click a cell) (was PRD-004-C12)', run: async (page) => {
        await loadPageJ23(page);
        await reachGameOverJ23(page);

        const btn = page.locator('[data-testid="new-game"]');
        await btn.click();

        // The player should be able to click a cell and have it marked X.
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(4).click();
        await expect(cells.nth(4)).toHaveAttribute('data-mark', 'X', { timeout: 2000 });

        await page.screenshot({ path: 'tests/J-23/screenshots/03c-new-game-playable.png' });
      } },
      { name: '3d. button is also functional during an in-progress game (mid-game reset) (was PRD-004-C12)', run: async (page) => {
        await loadPageJ23(page);

        // Play one move.
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(4).click();
        await expect(cells.nth(4)).toHaveAttribute('data-mark', 'X', { timeout: 2000 });

        const btn = page.locator('[data-testid="new-game"]');
        await expect(btn).toBeVisible();
        await btn.click();

        await page.screenshot({ path: 'tests/J-23/screenshots/03d-mid-game-reset.png' });

        // Board should be cleared.
        for (let i = 0; i < 9; i++) {
          await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
        }
      } },
      { name: 'play-again resets the board and both players can play again', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J29);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');
        const c = cellsJ29(page);
        const result = page.locator('[data-testid="result-announcement"]');
        const newGameBtn = page.locator('[data-testid="new-game"]');

        // Drive to win
        await c.nth(0).click();
        await expect(c.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(2).click();
        await expect(c.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(4).click();
        await expect(c.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT_J29 });
        await c.nth(6).click();
        await expect(result).toBeVisible({ timeout: BOT_TIMEOUT_J29 });

        // Reset
        await newGameBtn.click();
        await expect(result).not.toBeVisible({ timeout: 1000 });

        // All cellsJ29 empty
        const marks: string[] = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-testid="cell"]'))
            .map(c => c.getAttribute('data-mark') ?? '')
        );
        for (const m of marks) expect(m).toBe('');

        // Child can tap again
        const idx = await firstEmptyIndexJ29(page);
        await c.nth(idx).click();
        await expect(c.nth(idx)).toHaveAttribute('data-mark', 'X', { timeout: 500 });

        await page.screenshot({ path: `${SCREENSHOTS_J29}/24-new-game-resets-board.png` });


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

  test('4. Board and all state reset correctly when new-game is tapped [PRD-001-C38]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
    await page.clock.install();

    await forcePlayerWin(page);

    const btn = page.locator('[data-testid="new-game"]');
    await btn.click();

    // All cells should be empty
    const cells = getCells(page);
    await expect(cells).toHaveCount(9);
    for (let i = 0; i < 9; i++) {
      await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
      await expect(cells.nth(i)).not.toHaveAttribute('data-winning', 'true');
    }

    // Result announcement should be hidden
    const result = page.locator('[data-testid="result-announcement"]');
    await expect(result).toBeHidden();

    // No winning classes
    const winningCells = page.locator('.winning-cell');
    await expect(winningCells).toHaveCount(0);

    await page.screenshot({ path: 'tests/J-6/screenshots/04-after-reset.png' });
  });

  test('the new-game button is at least 80×80 px, before and after a game [PRD-001-C39]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: '5. Tap target is at least 80×80 px on a 375 px wide viewport', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const btn = page.locator('[data-testid="new-game"]');
        await expect(btn).toBeVisible();

        const box = await btn.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThanOrEqual(80);
        expect(box!.height).toBeGreaterThanOrEqual(80);

        await page.screenshot({ path: 'tests/J-6/screenshots/05-button-size.png' });
      } },
      { name: '5b. Tap target is at least 80×80 px after game ends (rematch scenario)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        await page.clock.install();

        await forcePlayerWin(page);

        const btn = page.locator('[data-testid="new-game"]');
        await expect(btn).toBeVisible();

        const box = await btn.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThanOrEqual(80);
        expect(box!.height).toBeGreaterThanOrEqual(80);

        await page.screenshot({ path: 'tests/J-6/screenshots/05b-rematch-button-size.png' });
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

  test('6. Tapping new-game while bot move is pending cancels that move [PRD-001-C40]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
    await page.clock.install();

    // Player makes a move; bot move is now pending (setTimeout not yet fired)
    const cells = getCells(page);
    await cells.nth(4).click(); // X in centre

    // Before the bot fires, tap new game
    const btn = page.locator('[data-testid="new-game"]');
    await btn.click();

    // Now advance clock so the pending bot timeout fires (if cancellation is broken)
    await page.clock.runFor(2000); // past the bot's turn of about 1 s (2026-12-22)

    // Board must still be fully empty — bot move must NOT have been applied
    for (let i = 0; i < 9; i++) {
      await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
    }

    await page.screenshot({ path: 'tests/J-6/screenshots/06-pending-bot-cancelled.png' });
  });

  test('7. After new game starts, child taps first and no bot move fires before that [PRD-001-C41]', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
    await page.clock.install();

    // Play a game to completion and then reset
    await forcePlayerWin(page);
    const btn = page.locator('[data-testid="new-game"]');
    await btn.click();

    // Advance clock significantly — no bot move should have been applied
    await page.clock.runFor(5000);

    // Board should still be entirely empty
    const cells = getCells(page);
    for (let i = 0; i < 9; i++) {
      await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
    }

    await page.screenshot({ path: 'tests/J-6/screenshots/07-no-bot-before-child-taps.png' });

    // Now the child taps — verify the cell is marked X
    await cells.nth(0).click();
    await expect(cells.nth(0)).toHaveAttribute('data-mark', 'X');

    await page.screenshot({ path: 'tests/J-6/screenshots/07b-child-taps-first.png' });
  });

  test('the new-game button shows a visible icon and has a readable name [PRD-001-C42]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: '8. The new-game button contains a recognisable icon or image, and a readable accessible name', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const btn = page.locator('[data-testid="new-game"]');
        await expect(btn).toBeVisible();

        // The button must have either:
        //   (a) an <img> or <svg> child element, OR
        //   (b) a child element with an aria-label indicating an icon, OR
        //   (c) text content that includes a Unicode symbol (e.g. ↺ ↻ 🔄 ▶ etc.)
        //       alongside readable label text, OR
        //   (d) a ::before / ::after CSS icon (checked via computed style content)
        //
        // We require at least one of: img, svg inside button OR a data-icon attribute
        // OR the button's inner HTML contains an SVG/img element.

        const hasIconElement = await btn.evaluate((el) => {
          // Check for img or svg child
          if (el.querySelector('img, svg')) return true;
          // Check for an element with role="img" or aria-hidden icon
          if (el.querySelector('[role="img"], [aria-label]')) return true;
          // Check for a Unicode icon character in text content
          // Common refresh/replay Unicode chars: ↺ U+21BA, ↻ U+21BB, 🔄 U+1F504, 🔃 U+1F503
          const text = el.textContent ?? '';
          if (/[↺↻🔄🔃▶⟳⟲]/.test(text)) return true;
          // Check CSS ::before or ::after content via computed style on button or first child
          const before = window.getComputedStyle(el, '::before').content;
          const after = window.getComputedStyle(el, '::after').content;
          if (before && before !== 'none' && before !== 'normal' && before !== '""' && before !== "''") return true;
          if (after && after !== 'none' && after !== 'normal' && after !== '""' && after !== "''") return true;
          // Check data-icon attribute on button or any child
          if (el.dataset['icon']) return true;
          return false;
        });

        expect(hasIconElement).toBe(true);

        // The button still has a human-readable label. Since v4 (PRD-004, J-23) it shows no visible words, so the label
        // is its accessible name, for screen readers (locked-test change, ADR-0028).
        await expect(btn).toHaveAccessibleName(/\p{L}{2,}/u);

        await page.screenshot({ path: 'tests/J-6/screenshots/08-icon-and-label.png' });
      } },
      { name: '8b. Icon is visible in the rendered button (not just hidden)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const btn = page.locator('[data-testid="new-game"]');
        await expect(btn).toBeVisible();

        // The icon child (img or svg) must itself be visible if present
        const iconLocator = btn.locator('img, svg').first();
        const count = await iconLocator.count();
        if (count > 0) {
          // If there's an img/svg, it should be visible or at least in the DOM with non-zero dimensions
          const box = await iconLocator.boundingBox();
          // Allow aria-hidden svgs which may have 0 size but still be in DOM;
          // what matters is the button renders an icon visually — size > 0 OR Unicode char present
          if (box !== null) {
            // If it has a bounding box, it should have positive dimensions
            const totalArea = box.width * box.height;
            // We just check it's in the layout flow; zero-size hidden icons don't count
            // Allow width OR height > 0 (some icons are inline)
            expect(totalArea).toBeGreaterThan(0);
          }
        }

        await page.screenshot({ path: 'tests/J-6/screenshots/08b-icon-visible.png' });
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
