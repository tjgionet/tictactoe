// Contract: src/main.ts renders into #app.
// J-32 removes the game title entirely.
// Tests in this file replace the two locked tests in tests/J-7/welcome.spec.ts:
//   "game name is visible before first move"
//   "game title is visible at all times (during and after play)"
// and add further checks for each acceptance criterion.
//
// The locked tests in tests/J-7/welcome.spec.ts that J-32 must rewrite:
//   1. "game name is visible before first move"
//      Original: asserts [data-testid="game-title"] is visible and contains 'tic tac toe'
//      Replacement (this file): asserts [data-testid="game-title"] is absent or not visible
//   2. "game title is visible at all times (during and after play)"
//      Original: asserts [data-testid="game-title"] is visible during and after play
//      Replacement (this file): asserts no visible game title at any game state

import { test, expect, type Page, type Locator } from '@playwright/test';

// ── Helpers ───────────────────────────────────────────────────────────────

/** Navigate and pin Math.random so the bot is deterministic. */
async function loadGame(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => !!document.querySelector('[data-testid="board"]'));
  // Pin Math.random to always pick the first available empty cell (index 0 of empty[]).
  await page.evaluate(() => { (window as any).Math.random = () => 0; });
}

/** Find an empty cell that hasn't been played yet. */
async function firstEmptyCell(page: Page): Promise<Locator> {
  const cells = page.locator('[data-testid="cell"]');
  const count = await cells.count();
  for (let i = 0; i < count; i++) {
    const mark = await cells.nth(i).getAttribute('data-mark');
    if (mark === '') return cells.nth(i);
  }
  throw new Error('No empty cell found');
}

/** Wait for the bot to have placed its mark (any cell gains data-mark="O"). */
async function waitForBotMove(page: Page): Promise<void> {
  await page.waitForFunction(
    () => Array.from(document.querySelectorAll('[data-testid="cell"]')).some(
      (c) => (c as HTMLElement).getAttribute('data-mark') === 'O'
    ),
    { timeout: 5000 }
  );
}

/** Wait until the result announcement is visible (game has ended). */
async function waitForGameOver(page: Page): Promise<void> {
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 15000 });
}

/**
 * Check that nothing on the page visibly spells out a game-name or branding word.
 * Returns the list of visible text nodes / attributes that contain the forbidden words.
 */
async function findVisibleBrandingText(page: Page): Promise<string[]> {
  return page.evaluate((): string[] => {
    const forbidden = /\b(tic[- ]?tac[- ]?toe|tictactoe)\b/i;
    const hits: string[] = [];

    // Helper: is an element rendered on-screen (not hidden)?
    function isRendered(el: Element): boolean {
      const style = window.getComputedStyle(el);
      if (style.display === 'none') return false;
      if (style.visibility === 'hidden') return false;
      if (style.opacity === '0') return false;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return false;
      return true;
    }

    // Walk all elements, check text, aria-label, title, alt, placeholder
    const all = document.querySelectorAll('*');
    for (const el of all) {
      if (!isRendered(el)) continue;

      // Direct text nodes (not from children)
      for (const node of el.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = (node as Text).textContent ?? '';
          if (forbidden.test(text)) hits.push(`text: ${text.trim()}`);
        }
      }

      // Attributes that may carry visible labels
      for (const attr of ['aria-label', 'title', 'alt', 'placeholder']) {
        const val = el.getAttribute(attr);
        if (val && forbidden.test(val)) hits.push(`${attr}="${val}"`);
      }

      // <title> inside <head> (shown in browser tab, not on screen — skip)
    }

    // Check pseudo-element content (::before / ::after)
    for (const el of all) {
      if (!isRendered(el)) continue;
      for (const pseudo of ['::before', '::after']) {
        const st = window.getComputedStyle(el, pseudo);
        const content = st.content;
        if (content && content !== 'none' && content !== 'normal' && forbidden.test(content)) {
          hits.push(`pseudo ${pseudo} content: ${content}`);
        }
      }
    }

    return hits;
  });
}

// ── Test: replacement for "game name is visible before first move" ────────
// Original locked test asserted [data-testid="game-title"] is visible and
// contains 'tic tac toe'. J-32 requires the opposite.
test('game name is NOT visible before first move (replaces J-7 locked test) [PRD-008-C1]', async ({ page }) => {
  await loadGame(page);

  await page.screenshot({
    path: 'tests/J-32/screenshots/01-initial-state.png',
    fullPage: true,
  });

  // The element may still exist in the DOM but must be hidden
  const titleEl = page.locator('[data-testid="game-title"]');
  const count = await titleEl.count();
  if (count > 0) {
    // If present in DOM, it must not be visible
    await expect(titleEl.first()).not.toBeVisible();
  }
  // If count === 0 it was removed entirely — that also satisfies the criterion

  // No branding text must be visible anywhere on the screen
  const hits = await findVisibleBrandingText(page);
  expect(hits, `Branding text visible before first move: ${JSON.stringify(hits)}`).toHaveLength(0);
});

// ── Test: replacement for "game title is visible at all times" ────────────
// Original asserted [data-testid="game-title"] visible during/after play.
// J-32 requires no visible game title at any game state.
test('no visible game title during play (replaces J-7 locked test) [PRD-008-C2]', async ({ page }) => {
  await loadGame(page);

  // — during play (after first move) —
  const cell = await firstEmptyCell(page);
  await cell.click();
  await waitForBotMove(page);

  await page.screenshot({
    path: 'tests/J-32/screenshots/02-during-play.png',
    fullPage: true,
  });

  const titleEl = page.locator('[data-testid="game-title"]');
  const countDuring = await titleEl.count();
  if (countDuring > 0) {
    await expect(titleEl.first()).not.toBeVisible();
  }
  const hitsDuring = await findVisibleBrandingText(page);
  expect(hitsDuring, `Branding visible during play: ${JSON.stringify(hitsDuring)}`).toHaveLength(0);

  // — after game ends — play through to completion
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const result = await page.locator('[data-testid="result-announcement"]').isVisible().catch(() => false);
    if (result) break;
    // find an empty cell and click it
    const cells = page.locator('[data-testid="cell"]');
    const cnt = await cells.count();
    let moved = false;
    for (let i = 0; i < cnt; i++) {
      const mark = await cells.nth(i).getAttribute('data-mark');
      if (mark === '') {
        await cells.nth(i).click();
        moved = true;
        break;
      }
    }
    if (!moved) break;
    await waitForBotMove(page).catch(() => {});
  }

  await waitForGameOver(page);

  await page.screenshot({
    path: 'tests/J-32/screenshots/03-after-game-ends.png',
    fullPage: true,
  });

  const countAfter = await titleEl.count();
  if (countAfter > 0) {
    await expect(titleEl.first()).not.toBeVisible();
  }
  const hitsAfter = await findVisibleBrandingText(page);
  expect(hitsAfter, `Branding visible after game ends: ${JSON.stringify(hitsAfter)}`).toHaveLength(0);
});

// ── Criterion: no branding at every game state ────────────────────────────
test.describe('No branding text visible at every game state', () => {

  test('no game name or branding is visible at any game state [PRD-008-C3]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'game name is NOT visible before first move (replaces J-7 locked test)', run: async (page) => {
        await loadGame(page);

        await page.screenshot({
          path: 'tests/J-32/screenshots/01-initial-state.png',
          fullPage: true,
        });

        // The element may still exist in the DOM but must be hidden
        const titleEl = page.locator('[data-testid="game-title"]');
        const count = await titleEl.count();
        if (count > 0) {
          // If present in DOM, it must not be visible
          await expect(titleEl.first()).not.toBeVisible();
        }
        // If count === 0 it was removed entirely — that also satisfies the criterion

        // No branding text must be visible anywhere on the screen
        const hits = await findVisibleBrandingText(page);
        expect(hits, `Branding text visible before first move: ${JSON.stringify(hits)}`).toHaveLength(0);
      } },
      { name: 'no visible game title during play (replaces J-7 locked test)', run: async (page) => {
        await loadGame(page);

        // — during play (after first move) —
        const cell = await firstEmptyCell(page);
        await cell.click();
        await waitForBotMove(page);

        await page.screenshot({
          path: 'tests/J-32/screenshots/02-during-play.png',
          fullPage: true,
        });

        const titleEl = page.locator('[data-testid="game-title"]');
        const countDuring = await titleEl.count();
        if (countDuring > 0) {
          await expect(titleEl.first()).not.toBeVisible();
        }
        const hitsDuring = await findVisibleBrandingText(page);
        expect(hitsDuring, `Branding visible during play: ${JSON.stringify(hitsDuring)}`).toHaveLength(0);

        // — after game ends — play through to completion
        const deadline = Date.now() + 30000;
        while (Date.now() < deadline) {
          const result = await page.locator('[data-testid="result-announcement"]').isVisible().catch(() => false);
          if (result) break;
          // find an empty cell and click it
          const cells = page.locator('[data-testid="cell"]');
          const cnt = await cells.count();
          let moved = false;
          for (let i = 0; i < cnt; i++) {
            const mark = await cells.nth(i).getAttribute('data-mark');
            if (mark === '') {
              await cells.nth(i).click();
              moved = true;
              break;
            }
          }
          if (!moved) break;
          await waitForBotMove(page).catch(() => {});
        }

        await waitForGameOver(page);

        await page.screenshot({
          path: 'tests/J-32/screenshots/03-after-game-ends.png',
          fullPage: true,
        });

        const countAfter = await titleEl.count();
        if (countAfter > 0) {
          await expect(titleEl.first()).not.toBeVisible();
        }
        const hitsAfter = await findVisibleBrandingText(page);
        expect(hitsAfter, `Branding visible after game ends: ${JSON.stringify(hitsAfter)}`).toHaveLength(0);
      } },
      { name: 'no branding text before first move', run: async (page) => {
        await loadGame(page);
        const hits = await findVisibleBrandingText(page);
        expect(hits, `Branding visible before first move: ${JSON.stringify(hits)}`).toHaveLength(0);
        await page.screenshot({ path: 'tests/J-32/screenshots/04-no-branding-initial.png', fullPage: true });

      } },
      { name: 'no branding text after first move (during play)', run: async (page) => {
        await loadGame(page);
        const cell = await firstEmptyCell(page);
        await cell.click();
        await waitForBotMove(page);
        const hits = await findVisibleBrandingText(page);
        expect(hits, `Branding visible mid-game: ${JSON.stringify(hits)}`).toHaveLength(0);
        await page.screenshot({ path: 'tests/J-32/screenshots/05-no-branding-mid-game.png', fullPage: true });

      } },
      { name: 'no branding text after game ends', run: async (page) => {
        await loadGame(page);

        // Play until game over
        const deadline = Date.now() + 30000;
        while (Date.now() < deadline) {
          const over = await page.locator('[data-testid="result-announcement"]').isVisible().catch(() => false);
          if (over) break;
          const cells = page.locator('[data-testid="cell"]');
          const cnt = await cells.count();
          let moved = false;
          for (let i = 0; i < cnt; i++) {
            const mark = await cells.nth(i).getAttribute('data-mark');
            if (mark === '') { await cells.nth(i).click(); moved = true; break; }
          }
          if (!moved) break;
          await waitForBotMove(page).catch(() => {});
        }
        await waitForGameOver(page);

        const hits = await findVisibleBrandingText(page);
        expect(hits, `Branding visible after game ends: ${JSON.stringify(hits)}`).toHaveLength(0);
        await page.screenshot({ path: 'tests/J-32/screenshots/06-no-branding-game-over.png', fullPage: true });

      } },
      { name: 'no branding text after play-again', run: async (page) => {
        await loadGame(page);

        // Play until game over
        const deadline = Date.now() + 30000;
        while (Date.now() < deadline) {
          const over = await page.locator('[data-testid="result-announcement"]').isVisible().catch(() => false);
          if (over) break;
          const cells = page.locator('[data-testid="cell"]');
          const cnt = await cells.count();
          let moved = false;
          for (let i = 0; i < cnt; i++) {
            const mark = await cells.nth(i).getAttribute('data-mark');
            if (mark === '') { await cells.nth(i).click(); moved = true; break; }
          }
          if (!moved) break;
          await waitForBotMove(page).catch(() => {});
        }
        await waitForGameOver(page);

        // Click play-again
        await page.locator('[data-testid="new-game"]').click();
        // Wait for board to reset
        await page.waitForFunction(
          () => Array.from(document.querySelectorAll('[data-testid="cell"]')).every(
            (c) => (c as HTMLElement).getAttribute('data-mark') === ''
          ),
          { timeout: 5000 }
        );

        const hits = await findVisibleBrandingText(page);
        expect(hits, `Branding visible after play-again: ${JSON.stringify(hits)}`).toHaveLength(0);
        await page.screenshot({ path: 'tests/J-32/screenshots/07-no-branding-after-play-again.png', fullPage: true });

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

// ── Criterion: [data-testid="game-title"] hidden at every state ───────────
test.describe('[data-testid="game-title"] hidden at every game state', () => {

  async function assertTitleHidden(page: Page, screenshotPath: string): Promise<void> {
    await page.screenshot({ path: screenshotPath, fullPage: true });
    const titleEl = page.locator('[data-testid="game-title"]');
    const count = await titleEl.count();
    if (count === 0) return; // removed from DOM entirely — OK

    // If still in DOM, verify it is not visible
    await expect(titleEl.first()).not.toBeVisible();

    // Also check: zero rendered size OR display/visibility CSS hiding it
    const hidden = await titleEl.first().evaluate((el: Element) => {
      const st = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return (
        st.display === 'none' ||
        st.visibility === 'hidden' ||
        (rect.width === 0 && rect.height === 0)
      );
    });
    expect(hidden).toBe(true);
  }

  test('the game-title element is hidden at every game state [PRD-008-C4]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'game-title hidden before first move', run: async (page) => {
        await loadGame(page);
        await assertTitleHidden(page, 'tests/J-32/screenshots/08-title-hidden-initial.png');

      } },
      { name: 'game-title hidden during play', run: async (page) => {
        await loadGame(page);
        const cell = await firstEmptyCell(page);
        await cell.click();
        await waitForBotMove(page);
        await assertTitleHidden(page, 'tests/J-32/screenshots/09-title-hidden-during-play.png');

      } },
      { name: 'game-title hidden after game ends', run: async (page) => {
        await loadGame(page);
        const deadline = Date.now() + 30000;
        while (Date.now() < deadline) {
          const over = await page.locator('[data-testid="result-announcement"]').isVisible().catch(() => false);
          if (over) break;
          const cells = page.locator('[data-testid="cell"]');
          const cnt = await cells.count();
          let moved = false;
          for (let i = 0; i < cnt; i++) {
            const mark = await cells.nth(i).getAttribute('data-mark');
            if (mark === '') { await cells.nth(i).click(); moved = true; break; }
          }
          if (!moved) break;
          await waitForBotMove(page).catch(() => {});
        }
        await waitForGameOver(page);
        await assertTitleHidden(page, 'tests/J-32/screenshots/10-title-hidden-game-over.png');

      } },
      { name: 'game-title hidden after play-again', run: async (page) => {
        await loadGame(page);
        const deadline = Date.now() + 30000;
        while (Date.now() < deadline) {
          const over = await page.locator('[data-testid="result-announcement"]').isVisible().catch(() => false);
          if (over) break;
          const cells = page.locator('[data-testid="cell"]');
          const cnt = await cells.count();
          let moved = false;
          for (let i = 0; i < cnt; i++) {
            const mark = await cells.nth(i).getAttribute('data-mark');
            if (mark === '') { await cells.nth(i).click(); moved = true; break; }
          }
          if (!moved) break;
          await waitForBotMove(page).catch(() => {});
        }
        await waitForGameOver(page);
        await page.locator('[data-testid="new-game"]').click();
        await page.waitForFunction(
          () => Array.from(document.querySelectorAll('[data-testid="cell"]')).every(
            (c) => (c as HTMLElement).getAttribute('data-mark') === ''
          ),
          { timeout: 5000 }
        );
        await assertTitleHidden(page, 'tests/J-32/screenshots/11-title-hidden-after-play-again.png');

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
