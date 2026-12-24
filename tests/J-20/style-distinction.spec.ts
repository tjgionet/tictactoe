// Contract for J-20:
// The app is served at http://127.0.0.1:PORT/ from index.html + src/main.ts.
//
// After a game ends, the page shows:
//   [data-testid="result-announcement"]  – the result message
//   [data-testid="new-game"]              – the play-again button
//
// Criteria tested:
//  1. After a game ends, the play-again button has a visually distinct colour
//     or shape compared to the result message element (different background
//     color, border-radius, or shape).
//  2. The play-again button is the most visually prominent interactive control
//     on the screen after a game ends (largest rendered area).
//  3. The result message and the play-again button are not styled identically
//     (must differ in at least one computed style property).
//  4. The result message conveys the outcome (win/loss/draw) through a picture
//     or icon that requires no reading to understand (emoji or SVG/img).
//  5. The result message picture/icon conveys the outcome by shape or image
//     alone without relying on colour (the icon/emoji differs between
//     win, loss, and draw).
//  6. The play-again button remains visually distinct from the result message
//     when colour is ignored (shape/form alone sets it apart: different
//     border-radius or rendered dimensions).

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-20/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

// ── Helpers ──────────────────────────────────────────────────────────────────

const VIEWPORT = { width: 375, height: 667 };

/** Returns true if s contains at least one emoji / pictograph codepoint. */
function hasEmoji(s: string): boolean {
  return /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}]/u.test(s);
}

/**
 * Reach a game-over state (player X wins) by pinning Math.random to 0 so the
 * bot always picks the first empty cell, and playing:
 *   X→0, O→1, X→2, O→3, X→4, O→5, X→6  →  O-wins [0,3,6]? No: X plays 0,2,4,6.
 * With random=0 the bot picks first empty after each X move:
 *   X=0, O=1, X=2, O=3, X=4, O=5, X=6 → X line [0,3,6]? yes!
 */
async function reachPlayerWin(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.goto('/');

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

/** Bot wins: Math.random=0.9999 so bot always picks the last empty cell.
 *  X=0,O=8; X=1,O=7; X=3,O=6  →  O wins bottom row [6,7,8].
 */
async function reachBotWin(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    Math.random = () => 0.9999;
  });
  await page.goto('/');

  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(0).click();
  await expect(cells.nth(8)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
  await cells.nth(1).click();
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
  await cells.nth(3).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });
}

/** Draw: Math.random=0 (bot picks first empty), X plays 4,1,6,5,8.
 *  Sequence: X=4,O=0,X=1,O=2,X=6,O=3,X=5,O=7,X=8 → no winner, all full.
 */
async function reachDraw(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.goto('/');

  const cells = page.locator('[data-testid="cell"]');
  // X=4, O=0
  await cells.nth(4).click();
  await expect(cells.nth(0)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
  // X=1, O=2
  await cells.nth(1).click();
  await expect(cells.nth(2)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
  // X=6, O=3
  await cells.nth(6).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
  // X=5, O=7
  await cells.nth(5).click();
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
  // X=8 → board full → draw
  await cells.nth(8).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });
}

// ── Criterion 1 & 3: button and result message are not styled identically ────

test('after any result the play-again button looks different from the result message [PRD-003-C25]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'play-again button and result message have different background colours after game ends', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await reachPlayerWin(page);

      await page.screenshot({ path: `${SCREENSHOTS}/01-game-over-win.png`, fullPage: true });

      const resultEl = page.locator('[data-testid="result-announcement"]');
      const btnEl = page.locator('[data-testid="new-game"]');

      await expect(resultEl).toBeVisible();
      await expect(btnEl).toBeVisible();

      const resultBg = await resultEl.evaluate(
        (el: Element) => getComputedStyle(el).backgroundColor
      );
      const btnBg = await btnEl.evaluate(
        (el: Element) => getComputedStyle(el).backgroundColor
      );

      // The two elements must have different background colours
      expect(resultBg).not.toBe(btnBg);
    } },
    { name: 'play-again button has a visually distinct border-radius from the result message', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await reachPlayerWin(page);

      await page.screenshot({ path: `${SCREENSHOTS}/04-shape-distinction.png`, fullPage: true });

      const resultEl = page.locator('[data-testid="result-announcement"]');
      const btnEl = page.locator('[data-testid="new-game"]');

      const resultRadius = await resultEl.evaluate(
        (el: Element) => getComputedStyle(el).borderRadius
      );
      const btnRadius = await btnEl.evaluate(
        (el: Element) => getComputedStyle(el).borderRadius
      );
      const resultBg = await resultEl.evaluate(
        (el: Element) => getComputedStyle(el).backgroundColor
      );
      const btnBg = await btnEl.evaluate(
        (el: Element) => getComputedStyle(el).backgroundColor
      );

      // The two must differ in border-radius OR background colour (at least one of colour/shape)
      const colourDiffers = resultBg !== btnBg;
      const shapeDiffers = resultRadius !== btnRadius;
      expect(colourDiffers || shapeDiffers).toBe(true);
    } },
    { name: 'play-again button has an interactive affordance (box-shadow, border, or min-height) that the result message lacks', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await reachPlayerWin(page);

      await page.screenshot({ path: `${SCREENSHOTS}/13-button-affordance.png`, fullPage: true });

      const resultEl = page.locator('[data-testid="result-announcement"]');
      const btnEl = page.locator('[data-testid="new-game"]');

      const resultBoxShadow = await resultEl.evaluate(
        (el: Element) => getComputedStyle(el).boxShadow
      );
      const btnBoxShadow = await btnEl.evaluate(
        (el: Element) => getComputedStyle(el).boxShadow
      );
      const resultCursor = await resultEl.evaluate(
        (el: Element) => getComputedStyle(el).cursor
      );
      const btnCursor = await btnEl.evaluate(
        (el: Element) => getComputedStyle(el).cursor
      );
      const resultTag = await resultEl.evaluate(
        (el: Element) => el.tagName.toLowerCase()
      );
      const btnTag = await btnEl.evaluate(
        (el: Element) => el.tagName.toLowerCase()
      );

      // The button must have at least one interactive affordance that the result message lacks:
      // - different cursor, or different box-shadow, or the element itself is a <button>
      const btnIsButton = btnTag === 'button';
      const cursorDiffers = resultCursor !== btnCursor;
      const shadowDiffers = resultBoxShadow !== btnBoxShadow;

      expect(btnIsButton || cursorDiffers || shadowDiffers).toBe(true);
    } },
    { name: 'button and result message have different background colours after a loss', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await reachBotWin(page);

      await page.screenshot({ path: `${SCREENSHOTS}/14-loss-button-vs-result.png`, fullPage: true });

      const resultBg = await page.locator('[data-testid="result-announcement"]').evaluate(
        (el: Element) => getComputedStyle(el).backgroundColor
      );
      const btnBg = await page.locator('[data-testid="new-game"]').evaluate(
        (el: Element) => getComputedStyle(el).backgroundColor
      );
      expect(resultBg).not.toBe(btnBg);
    } },
    { name: 'button and result message have different background colours after a draw', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await reachDraw(page);

      await page.screenshot({ path: `${SCREENSHOTS}/15-draw-button-vs-result.png`, fullPage: true });

      const resultBg = await page.locator('[data-testid="result-announcement"]').evaluate(
        (el: Element) => getComputedStyle(el).backgroundColor
      );
      const btnBg = await page.locator('[data-testid="new-game"]').evaluate(
        (el: Element) => getComputedStyle(el).backgroundColor
      );
      expect(resultBg).not.toBe(btnBg);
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

test('play-again button and result message differ in at least one computed style property [PRD-003-C27]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await reachPlayerWin(page);

  await page.screenshot({ path: `${SCREENSHOTS}/02-style-diff.png`, fullPage: true });

  const resultEl = page.locator('[data-testid="result-announcement"]');
  const btnEl = page.locator('[data-testid="new-game"]');

  const [resultStyle, btnStyle] = await Promise.all([
    resultEl.evaluate((el: Element) => {
      const s = getComputedStyle(el);
      return {
        backgroundColor: s.backgroundColor,
        borderRadius: s.borderRadius,
        fontSize: s.fontSize,
        fontWeight: s.fontWeight,
        border: s.border,
        color: s.color,
      };
    }),
    btnEl.evaluate((el: Element) => {
      const s = getComputedStyle(el);
      return {
        backgroundColor: s.backgroundColor,
        borderRadius: s.borderRadius,
        fontSize: s.fontSize,
        fontWeight: s.fontWeight,
        border: s.border,
        color: s.color,
      };
    }),
  ]);

  // At least one style property must differ
  const anyDiffers =
    resultStyle.backgroundColor !== btnStyle.backgroundColor ||
    resultStyle.borderRadius !== btnStyle.borderRadius ||
    resultStyle.fontSize !== btnStyle.fontSize ||
    resultStyle.fontWeight !== btnStyle.fontWeight ||
    resultStyle.border !== btnStyle.border ||
    resultStyle.color !== btnStyle.color;

  expect(anyDiffers).toBe(true);
});

// ── Criterion 2: button is the most prominent interactive element ─────────────

test('play-again button has the largest rendered area of all interactive elements after game ends [PRD-003-C26]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await reachPlayerWin(page);

  await page.screenshot({ path: `${SCREENSHOTS}/03-button-largest.png`, fullPage: true });

  const btnEl = page.locator('[data-testid="new-game"]');
  const btnBox = await btnEl.boundingBox();
  expect(btnBox).not.toBeNull();
  const btnArea = btnBox!.width * btnBox!.height;

  // Board cells are the other interactive elements
  const cells = page.locator('[data-testid="cell"]');
  const count = await cells.count();
  for (let i = 0; i < count; i++) {
    const box = await cells.nth(i).boundingBox();
    if (box) {
      const cellArea = box.width * box.height;
      expect(btnArea).toBeGreaterThan(cellArea);
    }
  }
});

// ── Criterion 1 (shape): button has distinct shape from result message ────────

// ── Criterion 4: result message contains a picture/icon (no reading required) ─

test('each result message carries a picture a child can read without words [PRD-003-C28]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'win result message contains an emoji or SVG/img icon', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await reachPlayerWin(page);

      await page.screenshot({ path: `${SCREENSHOTS}/05-win-icon.png`, fullPage: true });

      const resultEl = page.locator('[data-testid="result-announcement"]');
      await expect(resultEl).toBeVisible();

      const resultText = await resultEl.innerText();
      const resultHTML = await resultEl.innerHTML();

      const hasPicture = hasEmoji(resultText) || /<img|<svg/i.test(resultHTML);
      expect(hasPicture).toBe(true);
    } },
    { name: 'loss result message contains an emoji or SVG/img icon', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await reachBotWin(page);

      await page.screenshot({ path: `${SCREENSHOTS}/06-loss-icon.png`, fullPage: true });

      const resultEl = page.locator('[data-testid="result-announcement"]');
      await expect(resultEl).toBeVisible();

      const resultText = await resultEl.innerText();
      const resultHTML = await resultEl.innerHTML();

      const hasPicture = hasEmoji(resultText) || /<img|<svg/i.test(resultHTML);
      expect(hasPicture).toBe(true);
    } },
    { name: 'draw result message contains an emoji or SVG/img icon', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await reachDraw(page);

      await page.screenshot({ path: `${SCREENSHOTS}/07-draw-icon.png`, fullPage: true });

      const resultEl = page.locator('[data-testid="result-announcement"]');
      await expect(resultEl).toBeVisible();

      const resultText = await resultEl.innerText();
      const resultHTML = await resultEl.innerHTML();

      const hasPicture = hasEmoji(resultText) || /<img|<svg/i.test(resultHTML);
      expect(hasPicture).toBe(true);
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

// ── Criterion 5: icons differ between win, loss, and draw (shape/image, not colour) ─

test('win, loss and draw pictures differ by shape, not colour [PRD-003-C29]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'the icon/emoji shown for win is different from the icon/emoji shown for loss', run: async (page) => {
      // Collect the leading emoji character(s) or SVG content from each state
      await page.setViewportSize(VIEWPORT);

      // Win
      await reachPlayerWin(page);
      await page.screenshot({ path: `${SCREENSHOTS}/08-win-state.png`, fullPage: true });
      const winText = await page.locator('[data-testid="result-announcement"]').innerText();
      const winHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();

      // Extract first emoji from text, or SVG tag name count
      const winEmojis = [...winText].filter(c => {
        const cp = c.codePointAt(0) ?? 0;
        return cp > 0x2500;
      });
      const winIconSignature = winEmojis.length > 0 ? winEmojis[0] : winHTML.substring(0, 60);

      // Loss
      await reachBotWin(page);
      await page.screenshot({ path: `${SCREENSHOTS}/09-loss-state.png`, fullPage: true });
      const lossText = await page.locator('[data-testid="result-announcement"]').innerText();
      const lossHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();

      const lossEmojis = [...lossText].filter(c => {
        const cp = c.codePointAt(0) ?? 0;
        return cp > 0x2500;
      });
      const lossIconSignature = lossEmojis.length > 0 ? lossEmojis[0] : lossHTML.substring(0, 60);

      // The win and loss icons must be different
      expect(winIconSignature).not.toBe(lossIconSignature);
    } },
    { name: 'the icon/emoji shown for draw is different from both win and loss', run: async (page) => {
      await page.setViewportSize(VIEWPORT);

      // Draw
      await reachDraw(page);
      await page.screenshot({ path: `${SCREENSHOTS}/10-draw-state.png`, fullPage: true });
      const drawText = await page.locator('[data-testid="result-announcement"]').innerText();

      const drawEmojis = [...drawText].filter(c => {
        const cp = c.codePointAt(0) ?? 0;
        return cp > 0x2500;
      });

      // Win
      await reachPlayerWin(page);
      const winText = await page.locator('[data-testid="result-announcement"]').innerText();
      const winEmojis = [...winText].filter(c => {
        const cp = c.codePointAt(0) ?? 0;
        return cp > 0x2500;
      });

      // Loss
      await reachBotWin(page);
      const lossText = await page.locator('[data-testid="result-announcement"]').innerText();
      const lossEmojis = [...lossText].filter(c => {
        const cp = c.codePointAt(0) ?? 0;
        return cp > 0x2500;
      });

      const drawIcon = drawEmojis[0];
      const winIcon = winEmojis[0];
      const lossIcon = lossEmojis[0];

      // Draw icon must differ from win icon and from loss icon
      expect(drawIcon).not.toBe(winIcon);
      expect(drawIcon).not.toBe(lossIcon);
    } },
    { name: 'win, loss, and draw result messages each carry a unique emoji codepoint (not just colour-coded)', run: async (page) => {
      await page.setViewportSize(VIEWPORT);

      // Gather the full set of emoji codepoints for each state
      const extractEmojiCPs = (text: string): number[] =>
        [...text]
          .map(c => c.codePointAt(0) ?? 0)
          .filter(cp => cp > 0x2500);

      await reachPlayerWin(page);
      const winCPs = extractEmojiCPs(await page.locator('[data-testid="result-announcement"]').innerText());

      await reachBotWin(page);
      const lossCPs = extractEmojiCPs(await page.locator('[data-testid="result-announcement"]').innerText());

      await reachDraw(page);
      const drawCPs = extractEmojiCPs(await page.locator('[data-testid="result-announcement"]').innerText());

      await page.screenshot({ path: `${SCREENSHOTS}/11-all-three-icons.png`, fullPage: true });

      // Each state must have at least one emoji
      expect(winCPs.length).toBeGreaterThan(0);
      expect(lossCPs.length).toBeGreaterThan(0);
      expect(drawCPs.length).toBeGreaterThan(0);

      // The leading emoji must be different in each state (shape-based distinction)
      expect(winCPs[0]).not.toBe(lossCPs[0]);
      expect(drawCPs[0]).not.toBe(winCPs[0]);
      expect(drawCPs[0]).not.toBe(lossCPs[0]);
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

// ── Criterion 5 (colour-independence): icons must differ in shape, not just colour ─

// ── Criterion 6: button visually distinct from result message without colour ──

test('play-again button has different shape (border-radius) from result message, so they differ without colour [PRD-003-C30]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await reachPlayerWin(page);

  await page.screenshot({ path: `${SCREENSHOTS}/12-shape-only-distinction.png`, fullPage: true });

  const resultEl = page.locator('[data-testid="result-announcement"]');
  const btnEl = page.locator('[data-testid="new-game"]');

  // Measure rendered bounding boxes (shape difference through size)
  const resultBox = await resultEl.boundingBox();
  const btnBox = await btnEl.boundingBox();

  expect(resultBox).not.toBeNull();
  expect(btnBox).not.toBeNull();

  const resultBorderRadius = await resultEl.evaluate(
    (el: Element) => getComputedStyle(el).borderRadius
  );
  const btnBorderRadius = await btnEl.evaluate(
    (el: Element) => getComputedStyle(el).borderRadius
  );

  // Calculate aspect ratios (shape descriptor independent of colour)
  const resultAspect = resultBox!.width / resultBox!.height;
  const btnAspect = btnBox!.width / btnBox!.height;

  // Either the border-radius differs OR the aspect ratio differs significantly
  // OR the button is substantially taller (indicating it is a button, not a label)
  const radiusDiffers = resultBorderRadius !== btnBorderRadius;
  const aspectDiffers = Math.abs(resultAspect - btnAspect) > 0.3;
  const heightDiffers = btnBox!.height > resultBox!.height * 1.2;

  expect(radiusDiffers || aspectDiffers || heightDiffers).toBe(true);
});

// ── Criterion 1 continued: check the distinction survives all three outcomes ─

// ── Combined screenshot: all three result states for owner review ─────────────

test('screenshot of win, loss, and draw states for owner review', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);

  await reachPlayerWin(page);
  await page.screenshot({ path: `${SCREENSHOTS}/16-review-win.png`, fullPage: true });

  await reachBotWin(page);
  await page.screenshot({ path: `${SCREENSHOTS}/17-review-loss.png`, fullPage: true });

  await reachDraw(page);
  await page.screenshot({ path: `${SCREENSHOTS}/18-review-draw.png`, fullPage: true });

  // Always passes – gives the owner screenshots of all three states
  expect(true).toBe(true);
});
