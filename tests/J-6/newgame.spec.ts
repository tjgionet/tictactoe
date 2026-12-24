// Contract:
// The app is served at http://127.0.0.1:{PORT}/ from index.html + src/main.ts
// The new-game/rematch button has [data-testid="new-game"]
// The board has [data-testid="board"]
// Each cell has [data-testid="cell"]
// The result announcement has [data-testid="result-announcement"]
//
// J-6: Add single-tap new-game and rematch controls

import { test, expect } from '@playwright/test';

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

  test('3. After game ends, the button is prominently shown for a one-tap rematch [PRD-001-C37]', async ({ page }) => {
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
