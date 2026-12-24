// Contract: tests for J-14 – turn indicator shows player picture paired with their mark symbol
//
// All code under test lives in src/main.ts (anchor: src/).
// The page is served at http://127.0.0.1:PORT/
//
// The turn indicator element has data-testid="turn-indicator".
//
// J-14 requirements tested here:
//  1. The turn indicator displays a picture of the current player (child emoji or robot emoji)
//     alongside their mark symbol (SVG X or SVG O).
//  2. No word (such as 'Turn:') appears anywhere in the turn indicator text.
//  3. The mark appears exactly once in the indicator — not as both a drawn SVG shape AND
//     a letter beside it (the visible text must not duplicate what the SVG already shows).
//  4. The indicator updates correctly when the turn changes between child (X) and bot (O).
//  5. The indicator is distinguishable in greyscale / without colour: the player picture
//     (child vs robot emoji) and the mark shape (line-based X vs circle O) differ in form.

import { test, expect } from '@playwright/test';
import * as path from 'node:path';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-14/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Returns true if s contains at least one emoji / pictograph codepoint. */
function hasEmoji(s: string): boolean {
  return /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s);
}

/**
 * Returns the words (lower-cased alphabetic tokens) visible in the given
 * text, ignoring pure-mark tokens like 'X', 'O', ':', etc.
 */
function plainWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1); // skip single-letter mark tokens
}

// ─────────────────────────────────────────────────────────────────────────────
// Criterion 1 – Picture of the current player appears in the indicator
// ─────────────────────────────────────────────────────────────────────────────

test("the turn indicator shows the current player's picture beside their mark [PRD-003-C1]", async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'turn indicator shows child picture (emoji) alongside X mark before first move', run: async (page) => {
      await page.goto('/');
      const indicator = page.locator('[data-testid="turn-indicator"]');
      await expect(indicator).toBeVisible();

      // Must contain the child-player emoji (🧒 or similar)
      const indicatorText = await indicator.innerText();
      const indicatorHTML = await indicator.innerHTML();
      await page.screenshot({ path: path.join(SCREENSHOTS, '01-child-picture-x-turn.png') });

      // A picture must be present: either an emoji in visible text or an <img>/<svg> that
      // represents the player's identity, not just the mark itself.
      // The child is represented by a pictographic character (emoji) OR an <img>.
      const emojiOrImg =
        hasEmoji(indicatorText) ||
        /<img/i.test(indicatorHTML);
      expect(emojiOrImg).toBe(true);

      // The X mark SVG must also be present (two crossing lines)
      const svgLineCount = await indicator.locator('svg line').count();
      expect(svgLineCount).toBeGreaterThanOrEqual(2);
    } },
    { name: 'turn indicator shows robot picture (emoji) alongside O mark after player X move', run: async (page) => {
      await page.goto('/');
      const cells = page.locator('[data-testid="cell"]');
      const indicator = page.locator('[data-testid="turn-indicator"]');

      // Player X makes a move; now it is the bot's turn (O)
      await cells.nth(0).click();

      // Check indicator immediately (before bot fires)
      const indicatorText = await indicator.innerText();
      const indicatorHTML = await indicator.innerHTML();
      await page.screenshot({ path: path.join(SCREENSHOTS, '02-robot-picture-o-turn.png') });

      // A picture must be present for the robot player
      const emojiOrImg =
        hasEmoji(indicatorText) ||
        /<img/i.test(indicatorHTML);
      expect(emojiOrImg).toBe(true);

      // The O mark SVG (circle) must be present
      const svgCircleCount = await indicator.locator('svg circle').count();
      expect(svgCircleCount).toBeGreaterThanOrEqual(1);
    } },
    { name: 'indicator picture and mark are both rendered with positive size (not hidden)', run: async (page) => {
      await page.goto('/');
      const indicator = page.locator('[data-testid="turn-indicator"]');
      await expect(indicator).toBeVisible();

      // The indicator bounding box must have positive dimensions
      const box = await indicator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThan(0);
      expect(box!.height).toBeGreaterThan(0);

      // The SVG mark must have positive rendered dimensions
      const svgEl = indicator.locator('svg').first();
      const svgBox = await svgEl.boundingBox();
      expect(svgBox).not.toBeNull();
      expect(svgBox!.width).toBeGreaterThan(0);
      expect(svgBox!.height).toBeGreaterThan(0);

      await page.screenshot({ path: path.join(SCREENSHOTS, '15-positive-size-both.png') });
    } },
    { name: 'the player-picture emoji has positive rendered size within the indicator (not zero-size hidden)', run: async (page) => {
      await page.goto('/');
      const indicator = page.locator('[data-testid="turn-indicator"]');
      await expect(indicator).toBeVisible();

      // Find the element carrying the player picture inside the indicator.
      // It may be a <span> with an emoji, or an <img>.
      // We measure the bounding box of the indicator itself minus the SVG
      // by checking that the total indicator height >= some threshold.
      // More concretely: the indicator must be at least as tall as the SVG it contains.
      const svgBox = await indicator.locator('svg').first().boundingBox();
      const indicatorBox = await indicator.boundingBox();

      expect(svgBox).not.toBeNull();
      expect(indicatorBox).not.toBeNull();

      // The indicator must be taller/wider than just the SVG alone
      // (because it also has the player-picture element).
      // We allow it to equal or exceed the SVG height.
      expect(indicatorBox!.height).toBeGreaterThanOrEqual(svgBox!.height);
      expect(indicatorBox!.width).toBeGreaterThan(svgBox!.width);

      await page.screenshot({ path: path.join(SCREENSHOTS, '16-picture-visible-size.png') });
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

// ─────────────────────────────────────────────────────────────────────────────
// Criterion 2 – No word such as 'Turn:' appears in the indicator
// ─────────────────────────────────────────────────────────────────────────────

test('the turn indicator holds no words at any point of play [PRD-003-C2]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'turn indicator contains no words before the first move (X turn)', run: async (page) => {
      await page.goto('/');
      const indicator = page.locator('[data-testid="turn-indicator"]');
      await expect(indicator).toBeVisible();

      const indicatorText = await indicator.innerText();
      await page.screenshot({ path: path.join(SCREENSHOTS, '03-no-word-x-turn.png') });

      const words = plainWords(indicatorText);
      // No multi-letter word should appear – e.g. 'turn', 'player', 'your', etc.
      expect(words).toHaveLength(0);
    } },
    { name: 'turn indicator contains no words after player X move (O turn)', run: async (page) => {
      await page.goto('/');
      const cells = page.locator('[data-testid="cell"]');
      const indicator = page.locator('[data-testid="turn-indicator"]');

      await cells.nth(0).click();

      const indicatorText = await indicator.innerText();
      await page.screenshot({ path: path.join(SCREENSHOTS, '04-no-word-o-turn.png') });

      const words = plainWords(indicatorText);
      expect(words).toHaveLength(0);
    } },
    { name: 'turn indicator contains no words after bot has moved (X turn again)', run: async (page) => {
      await page.goto('/');
      const cells = page.locator('[data-testid="cell"]');
      const indicator = page.locator('[data-testid="turn-indicator"]');

      // Player X makes a move
      await cells.nth(0).click();
      // Wait for bot (O) to respond
      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
        { timeout: 700 }
      );

      // Check result – game might be over already
      const result = page.locator('[data-testid="result-announcement"]');
      const gameOver = await result.isVisible();
      if (!gameOver) {
        const indicatorText = await indicator.innerText();
        await page.screenshot({ path: path.join(SCREENSHOTS, '05-no-word-x-turn-again.png') });

        const words = plainWords(indicatorText);
        expect(words).toHaveLength(0);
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

// ─────────────────────────────────────────────────────────────────────────────
// Criterion 3 – The mark appears exactly once (not as SVG + adjacent letter)
// ─────────────────────────────────────────────────────────────────────────────

test('the turn indicator shows the mark once, never as both a shape and a letter [PRD-003-C3]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'the mark symbol is not duplicated as both an SVG shape and a visible letter beside it (X turn)', run: async (page) => {
      await page.goto('/');
      const indicator = page.locator('[data-testid="turn-indicator"]');
      await expect(indicator).toBeVisible();

      // Collect every text node's visible text in the indicator
      // A hidden span (clip / zero-size) is acceptable as a screen-reader aid but must not
      // produce a second visible rendering of the mark character.
      const visibleLetterXCount = await indicator.evaluate((el: Element) => {
        // Walk all text nodes; count those that contain the letter X (upper)
        // and whose closest positioned ancestor has non-zero rendered size.
        let count = 0;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let node: Node | null = walker.nextNode();
        while (node) {
          const text = node.textContent ?? '';
          if (/X/i.test(text)) {
            // Check if the parent element is visually hidden
            const parent = node.parentElement;
            if (parent) {
              const style = window.getComputedStyle(parent);
              const isHidden =
                style.visibility === 'hidden' ||
                style.display === 'none' ||
                (parseFloat(style.width) <= 1 && parseFloat(style.height) <= 1) ||
                style.position === 'absolute' && parseFloat(style.width) <= 1;
              if (!isHidden) count++;
            }
          }
          node = walker.nextNode();
        }
        return count;
      });

      await page.screenshot({ path: path.join(SCREENSHOTS, '06-mark-not-duplicated-x.png') });

      // The visible letter 'X' must NOT appear beside the SVG (the SVG already shows it)
      expect(visibleLetterXCount).toBe(0);
    } },
    { name: 'the mark symbol is not duplicated as both an SVG shape and a visible letter beside it (O turn)', run: async (page) => {
      await page.goto('/');
      const cells = page.locator('[data-testid="cell"]');
      const indicator = page.locator('[data-testid="turn-indicator"]');

      // Switch to O turn
      await cells.nth(0).click();

      const visibleLetterOCount = await indicator.evaluate((el: Element) => {
        let count = 0;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let node: Node | null = walker.nextNode();
        while (node) {
          const text = node.textContent ?? '';
          if (/O/i.test(text)) {
            const parent = node.parentElement;
            if (parent) {
              const style = window.getComputedStyle(parent);
              const isHidden =
                style.visibility === 'hidden' ||
                style.display === 'none' ||
                (parseFloat(style.width) <= 1 && parseFloat(style.height) <= 1) ||
                style.position === 'absolute' && parseFloat(style.width) <= 1;
              if (!isHidden) count++;
            }
          }
          node = walker.nextNode();
        }
        return count;
      });

      await page.screenshot({ path: path.join(SCREENSHOTS, '07-mark-not-duplicated-o.png') });

      expect(visibleLetterOCount).toBe(0);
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

// ─────────────────────────────────────────────────────────────────────────────
// Criterion 4 – Indicator updates correctly when turn changes
// ─────────────────────────────────────────────────────────────────────────────

test('the turn indicator follows each change of turn, hides at game end and resets on play-again [PRD-003-C4]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'indicator shows child picture + X SVG before first move, then robot picture + O SVG after player move', run: async (page) => {
      await page.goto('/');
      const cells = page.locator('[data-testid="cell"]');
      const indicator = page.locator('[data-testid="turn-indicator"]');

      // ── Before first move: X turn ──
      const beforeHTML = await indicator.innerHTML();
      const beforeText = await indicator.innerText();

      // X mark: SVG with two lines, no circle
      const xLines = await indicator.locator('svg line').count();
      const xCircles = await indicator.locator('svg circle').count();
      expect(xLines).toBeGreaterThanOrEqual(2);
      expect(xCircles).toBe(0);
      // Child picture present
      expect(hasEmoji(beforeText) || /<img/i.test(beforeHTML)).toBe(true);

      await page.screenshot({ path: path.join(SCREENSHOTS, '08-before-move-x-indicator.png') });

      // ── After player X move: O turn ──
      await cells.nth(0).click();

      const afterHTML = await indicator.innerHTML();
      const afterText = await indicator.innerText();

      // O mark: SVG with circle, no lines from mark (there might be lines from the X cell elsewhere)
      // We check the indicator specifically
      const oCircles = await indicator.locator('svg circle').count();
      const oLines = await indicator.locator('svg line').count();
      expect(oCircles).toBeGreaterThanOrEqual(1);
      expect(oLines).toBe(0); // no line elements for O
      // Robot picture present
      expect(hasEmoji(afterText) || /<img/i.test(afterHTML)).toBe(true);

      await page.screenshot({ path: path.join(SCREENSHOTS, '09-after-player-move-o-indicator.png') });
    } },
    { name: 'indicator reverts to child picture + X SVG after bot completes its move', run: async (page) => {
      await page.goto('/');
      const cells = page.locator('[data-testid="cell"]');
      const indicator = page.locator('[data-testid="turn-indicator"]');
      const result = page.locator('[data-testid="result-announcement"]');

      // Player X moves
      await cells.nth(0).click();
      // Wait for bot O move
      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
        { timeout: 700 }
      );

      const gameOver = await result.isVisible();
      if (!gameOver) {
        // Now it should be X's turn again
        const xLines = await indicator.locator('svg line').count();
        const xCircles = await indicator.locator('svg circle').count();
        const indicatorText = await indicator.innerText();
        const indicatorHTML = await indicator.innerHTML();

        expect(xLines).toBeGreaterThanOrEqual(2);
        expect(xCircles).toBe(0);
        // Child picture back
        expect(hasEmoji(indicatorText) || /<img/i.test(indicatorHTML)).toBe(true);
      }

      await page.screenshot({ path: path.join(SCREENSHOTS, '10-after-bot-move-x-indicator.png') });
    } },
    { name: 'indicator is hidden when game is over (no picture or mark shown)', run: async (page) => {
      // Pin Math.random so bot always picks index 0 of remaining empty cells.
      await page.addInitScript(() => {
        Math.random = () => 0;
      });
      await page.goto('/');

      const cells = page.locator('[data-testid="cell"]');
      const indicator = page.locator('[data-testid="turn-indicator"]');
      const result = page.locator('[data-testid="result-announcement"]');

      // With Math.random=0 bot always picks the first empty cell.
      // X plays 0 → bot plays first empty after that (1).
      // X plays 2 → bot plays 3.
      // X plays 4 → bot plays 5.
      // X: 0,2,4 diagonal → X wins.
      await cells.nth(0).click();
      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
        { timeout: 700 }
      );
      await cells.nth(2).click();
      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 2,
        { timeout: 700 }
      );
      // Find next empty cell for X
      const emptyIdx = await page.evaluate(() => {
        const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
        return cs.findIndex((c) => c.getAttribute('data-mark') === '');
      });
      if (emptyIdx !== -1) {
        await cells.nth(emptyIdx).click();
      }

      // Drive until game ends
      for (let i = 0; i < 9; i++) {
        const over = await result.isVisible();
        if (over) break;
        const emptyI = await page.evaluate(() => {
          const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
          return cs.findIndex((c) => c.getAttribute('data-mark') === '');
        });
        if (emptyI === -1) break;
        await cells.nth(emptyI).click();
        await page.waitForTimeout(1300); // past the bot's turn of about 1 s (owner, 2026-12-22)
      }

      await expect(result).toBeVisible({ timeout: 3000 });
      await page.screenshot({ path: path.join(SCREENSHOTS, '11-game-over-indicator-hidden.png') });

      // The indicator must be hidden or empty — no SVG, no emoji picture for the current player
      const indicatorVisible = await indicator.isVisible();
      if (indicatorVisible) {
        // If still visible, it must contain no SVG (no mark icon, no player picture SVG)
        const svgCount = await indicator.locator('svg').count();
        expect(svgCount).toBe(0);
        // And no visible emoji text representing a player
        const indicatorText = await indicator.innerText();
        // Any emoji present must not be a player-picture emoji (child or robot)
        // We simply assert the text is empty or whitespace
        expect(indicatorText.trim()).toBe('');
      }
      // If not visible, the criterion is satisfied
    } },
    { name: 'indicator resets to child picture + X SVG after play-again', run: async (page) => {
      await page.goto('/');
      const cells = page.locator('[data-testid="cell"]');
      const indicator = page.locator('[data-testid="turn-indicator"]');
      const newGameBtn = page.locator('[data-testid="new-game"]');

      // Make a move to change indicator
      await cells.nth(0).click();
      // Wait for bot
      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
        { timeout: 700 }
      );

      // Press play again
      await newGameBtn.click();

      // Indicator must now show child + X
      await expect(indicator).toBeVisible();
      const xLines = await indicator.locator('svg line').count();
      const xCircles = await indicator.locator('svg circle').count();
      const indicatorText = await indicator.innerText();
      const indicatorHTML = await indicator.innerHTML();

      expect(xLines).toBeGreaterThanOrEqual(2);
      expect(xCircles).toBe(0);
      expect(hasEmoji(indicatorText) || /<img/i.test(indicatorHTML)).toBe(true);

      await page.screenshot({ path: path.join(SCREENSHOTS, '12-after-play-again-x-indicator.png') });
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

// ─────────────────────────────────────────────────────────────────────────────
// Criterion 5 – Distinguishable without colour (greyscale / no red-blue)
// ─────────────────────────────────────────────────────────────────────────────

test('child-player indicator and bot-player indicator differ in shape (greyscale-safe) [PRD-003-C5]', async ({ page }) => {
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  const indicator = page.locator('[data-testid="turn-indicator"]');

  // ── Capture X-turn state ──
  const xSvgHTML = await indicator.locator('svg').first().innerHTML().catch(() => '');
  const xIndicatorText = await indicator.innerText();

  // X mark is drawn with <line> elements (crossing lines)
  const xLineCount = await indicator.locator('svg line').count();
  const xCircleCount = await indicator.locator('svg circle').count();

  expect(xLineCount).toBeGreaterThanOrEqual(2); // X shape
  expect(xCircleCount).toBe(0); // not an O shape
  // Child emoji distinguishes the player from the bot — different picture
  expect(hasEmoji(xIndicatorText)).toBe(true);

  await page.screenshot({ path: path.join(SCREENSHOTS, '13-greyscale-x-turn.png') });

  // ── Switch to O turn ──
  await cells.nth(0).click();

  const oSvgHTML = await indicator.locator('svg').first().innerHTML().catch(() => '');
  const oIndicatorText = await indicator.innerText();

  // O mark is drawn with <circle> element
  const oCircleCount = await indicator.locator('svg circle').count();
  const oLineCount = await indicator.locator('svg line').count();

  expect(oCircleCount).toBeGreaterThanOrEqual(1); // O shape
  expect(oLineCount).toBe(0); // not an X shape
  // Robot emoji distinguishes the player
  expect(hasEmoji(oIndicatorText)).toBe(true);

  await page.screenshot({ path: path.join(SCREENSHOTS, '14-greyscale-o-turn.png') });

  // The two SVG shapes must be different (line-based vs circle-based)
  expect(xSvgHTML).not.toBe(oSvgHTML);

  // The player pictures must differ between turns
  // (child emoji ≠ robot emoji; just check the texts differ)
  expect(xIndicatorText).not.toBe(oIndicatorText);
});

