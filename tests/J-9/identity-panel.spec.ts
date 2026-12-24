// Contract:
// The app is served at http://127.0.0.1:PORT (via `npm start`).
// src/main.ts (or index.html) must render:
//
//   [data-testid="identity-panel"]  — a panel visible before the first move
//     - must contain a visual element (img, svg, or emoji) representing the child's mark (X)
//     - must contain a visual element (img, svg, or emoji) representing the bot's mark (O)
//     - must carry [data-player-mark="X"] and [data-bot-mark="O"] (or sub-elements with those attrs)
//       OR contain text/aria labels conveying X and O alongside recognisable pictures
//     - must become hidden / removed after the first move
//     - must become visible again after [data-testid="new-game"] is clicked and before the next first move
//
// All criteria tested below.

import { test, expect } from '@playwright/test';
import path from 'node:path';

// Helper: readable label check — the panel must not contain words
// that a 5-year-old cannot recognise without picture support.
// Words that are OK alone: short common words (you, me, is, the, a, X, O, play, vs).
// Words requiring picture support: "bot", "player", "opponent", etc.
const HARD_WORDS = ['opponent', 'computer', 'versus', 'ai', 'artificial', 'intelligence'];

test.describe('J-9 – Identity panel', () => {

  test("before the first move the panel shows the child's mark X with a picture [PRD-002-C10]", async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'identity panel is visible before the first move', run: async (page) => {
        await page.goto('/');
        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();
        await page.screenshot({ path: 'tests/J-9/screenshots/01-panel-before-first-move.png', fullPage: true });
      } },
      { name: "panel shows child\\'s mark X with a recognisable picture", run: async (page) => {
        await page.goto('/');
        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        // Must contain the letter/mark X somewhere (text, aria-label, or data attribute)
        const panelHTML = await panel.innerHTML();
        const panelText = await panel.textContent() ?? '';

        // X mark must be mentioned
        expect(panelText.includes('X') || panelHTML.includes('X')).toBe(true);

        // Must contain a recognisable picture alongside X:
        // an <img>, an <svg>, or an emoji character (unicode picture)
        const hasSvg = await panel.locator('svg').count() > 0;
        const hasImg = await panel.locator('img').count() > 0;
        // Check for emoji-style picture characters in text (simple heuristic: non-ASCII or known pictographs)
        const hasEmoji = /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/u.test(panelText);

        // Panel must have BOTH: the X mark AND a picture element for the child's identity
        const xPicturePresent = hasSvg || hasImg || hasEmoji;
        expect(xPicturePresent).toBe(true);

        await page.screenshot({ path: 'tests/J-9/screenshots/02-panel-x-picture.png', fullPage: true });
      } },
      { name: 'identity panel is visible at page load with correct bounding box (non-zero size)', run: async (page) => {
        await page.goto('/');
        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const box = await panel.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);

        await page.screenshot({ path: 'tests/J-9/screenshots/09-panel-bounding-box.png', fullPage: true });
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

  test("before the first move the panel shows the bot's mark O with a picture [PRD-002-C11]", async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'identity panel is visible before the first move', run: async (page) => {
        await page.goto('/');
        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();
        await page.screenshot({ path: 'tests/J-9/screenshots/01-panel-before-first-move.png', fullPage: true });
      } },
      { name: "panel shows bot\\'s mark O with a recognisable picture", run: async (page) => {
        await page.goto('/');
        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const panelHTML = await panel.innerHTML();
        const panelText = await panel.textContent() ?? '';

        // O mark must be mentioned
        expect(panelText.includes('O') || panelHTML.includes('O')).toBe(true);

        // Must contain a recognisable picture for the bot's identity
        const svgCount = await panel.locator('svg').count();
        const imgCount = await panel.locator('img').count();
        const hasEmoji = /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/u.test(panelText);

        // We need at least 2 picture elements (one for X, one for O)
        // OR at least 1 picture + emoji for the other
        const totalPictures = svgCount + imgCount;
        const hasBotPicture = totalPictures >= 2 || (totalPictures >= 1 && hasEmoji);
        expect(hasBotPicture).toBe(true);

        await page.screenshot({ path: 'tests/J-9/screenshots/03-panel-o-picture.png', fullPage: true });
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

  test('panel uses no hard words without accompanying pictures [PRD-002-C12]', async ({ page }) => {
    await page.goto('/');
    const panel = page.locator('[data-testid="identity-panel"]');
    await expect(panel).toBeVisible();

    const panelText = (await panel.textContent() ?? '').toLowerCase();

    // Any hard word found must be paired with a picture in the panel
    for (const word of HARD_WORDS) {
      if (panelText.includes(word)) {
        // If the hard word appears, there must be SVG or img to pair with it
        const svgCount = await panel.locator('svg').count();
        const imgCount = await panel.locator('img').count();
        const hasEmoji = /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/u.test(panelText);
        const hasPicture = svgCount > 0 || imgCount > 0 || hasEmoji;
        expect(hasPicture).toBe(true);
      }
    }

    await page.screenshot({ path: 'tests/J-9/screenshots/04-panel-words-check.png', fullPage: true });
  });

  // PRD-003's J-15 reverses J-9's 'hidden after the first move': the panel now stays visible all game, and J-15's tests
  // check that. The two J-9 tests that required it to hide were removed with the owner's approval (ADR-0028).

  test('identity panel reappears after play-again and before first move of new game [PRD-002-C14]', async ({ page }) => {
    await page.goto('/');
    const panel = page.locator('[data-testid="identity-panel"]');

    // Make a first move (J-15: the panel stays visible all game)
    const firstCell = page.locator('[data-testid="cell"]').first();
    await firstCell.click();

    await page.screenshot({ path: 'tests/J-9/screenshots/07-panel-hidden-mid-game.png', fullPage: true });

    // Click new game / play again
    const newGameBtn = page.locator('[data-testid="new-game"]');
    await newGameBtn.click();

    // Panel must be visible again before any move is made
    await expect(panel).toBeVisible();

    await page.screenshot({ path: 'tests/J-9/screenshots/08-panel-visible-after-play-again.png', fullPage: true });
  });

});
