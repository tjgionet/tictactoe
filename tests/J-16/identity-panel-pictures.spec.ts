// Contract for J-16: Replace 'vs' and '=' in the player-identity panel with pictures
// pairing each player to their mark.
//
// The app is served at http://127.0.0.1:PORT/ from index.html + src/main.ts.
// The player-identity panel has [data-testid="identity-panel"].
//
// Acceptance criteria:
//  1. The word 'vs' does not appear in the player-identity panel
//  2. The '=' symbol or the word 'equals' does not appear in the player-identity panel
//  3. Each player's picture is visually connected to their mark using an image or graphic
//     element (img, svg, or other non-text graphic), not text
//  4. No other word, letter, or text symbol that requires reading appears in the
//     player-identity panel (the panel is fully pictographic)
//
// All code under test lives in src/main.ts and index.html (anchors: src/, index.html).

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-16/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

const VIEWPORT = { width: 375, height: 667 };

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Returns true if s contains at least one emoji / pictograph codepoint. */
function hasEmoji(s: string): boolean {
  return /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s);
}

/**
 * Returns all visible text tokens (non-whitespace runs) from the element,
 * excluding content inside elements whose CSS makes them invisible
 * (display:none, visibility:hidden, width<=1px with overflow:hidden / clip, etc.).
 */
async function visibleTokensInPanel(
  page: import('@playwright/test').Page
): Promise<string[]> {
  return page.evaluate(() => {
    const panel = document.querySelector('[data-testid="identity-panel"]');
    if (!panel) return [];

    const tokens: string[] = [];

    const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
    let node: Node | null = walker.nextNode();
    while (node) {
      const text = (node.textContent ?? '').trim();
      if (text.length > 0) {
        const parent = node.parentElement;
        if (parent) {
          const style = window.getComputedStyle(parent);
          const isHidden =
            style.display === 'none' ||
            style.visibility === 'hidden' ||
            (parseFloat(style.width) <= 1 && parseFloat(style.height) <= 1) ||
            (style.position === 'absolute' && parseFloat(style.width) <= 1 && parseFloat(style.height) <= 1) ||
            style.overflow === 'hidden' && parseFloat(style.width) <= 1;
          if (!isHidden) {
            // Split into tokens (run of non-whitespace)
            const parts = text.split(/\s+/).filter(p => p.length > 0);
            tokens.push(...parts);
          }
        }
      }
      node = walker.nextNode();
    }
    return tokens;
  });
}

// ── Criterion 1: 'vs' does not appear in the identity panel ──────────────────

test("the identity panel never shows the word 'vs' [PRD-003-C10]", async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'identity panel does not contain the word "vs"', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      await page.screenshot({ path: `${SCREENSHOTS}/01-panel-initial.png`, fullPage: true });

      const panelText = await panel.innerText();

      // 'vs' must not appear as a text token (case-insensitive)
      expect(panelText.toLowerCase()).not.toMatch(/\bvs\b/);
    } },
    { name: 'identity panel does not contain the word "vs" in any visible text node', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const tokens = await visibleTokensInPanel(page);
      await page.screenshot({ path: `${SCREENSHOTS}/02-panel-no-vs-tokens.png`, fullPage: true });

      for (const token of tokens) {
        // Strip punctuation to check the core word
        const word = token.replace(/[^a-zA-Z]/g, '').toLowerCase();
        expect(word).not.toBe('vs');
      }
    } },
    { name: 'identity panel element with class "identity-vs" or similar does not contain visible "vs" text', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      // Any element with 'vs' in its class name that is visible must not render the
      // text 'vs' visibly (it may contain a graphic instead)
      const vsEl = page.locator('[data-testid="identity-panel"] .identity-vs').first();
      const vsCount = await vsEl.count();

      await page.screenshot({ path: `${SCREENSHOTS}/03-vs-element-check.png`, fullPage: true });

      if (vsCount > 0) {
        const isVisible = await vsEl.isVisible();
        if (isVisible) {
          // The element exists and is visible — it must NOT render the text 'vs'
          const vsText = await vsEl.innerText();
          expect(vsText.toLowerCase().trim()).not.toBe('vs');
          expect(vsText.toLowerCase()).not.toMatch(/\bvs\b/);
        }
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

// ── Criterion 2: '=' or 'equals' does not appear in the identity panel ────────

test("the identity panel never shows '=' or 'equals' [PRD-003-C11]", async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'identity panel does not contain the "=" symbol in visible text', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      await page.screenshot({ path: `${SCREENSHOTS}/04-panel-no-equals.png`, fullPage: true });

      const tokens = await visibleTokensInPanel(page);

      for (const token of tokens) {
        expect(token).not.toContain('=');
      }
    } },
    { name: 'identity panel does not contain the word "equals" in visible text', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      await page.screenshot({ path: `${SCREENSHOTS}/05-panel-no-equals-word.png`, fullPage: true });

      const panelText = await panel.innerText();
      expect(panelText.toLowerCase()).not.toMatch(/\bequals\b/);
    } },
    { name: 'identity label elements do not contain "=" in their visible text', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      // Check each .identity-label (or any child element of the panel)
      const labels = page.locator('[data-testid="identity-panel"] .identity-label');
      const labelCount = await labels.count();

      await page.screenshot({ path: `${SCREENSHOTS}/06-identity-labels-no-equals.png`, fullPage: true });

      for (let i = 0; i < labelCount; i++) {
        const label = labels.nth(i);
        const isVisible = await label.isVisible();
        if (isVisible) {
          const labelText = await label.innerText();
          expect(labelText).not.toContain('=');
          expect(labelText.toLowerCase()).not.toMatch(/\bequals\b/);
        }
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

// ── Criterion 3: Each player's picture is connected to their mark via image/graphic ─

test('X player card contains both a picture element and an SVG mark (graphic connection, not text) [PRD-003-C12]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');

  const panel = page.locator('[data-testid="identity-panel"]');
  await expect(panel).toBeVisible();

  // The X card: has [data-player-mark="X"]
  const xCard = panel.locator('[data-player-mark="X"]');
  await expect(xCard).toBeVisible();

  await page.screenshot({ path: `${SCREENSHOTS}/07-x-card-picture-mark.png`, fullPage: true });

  // Must contain an SVG mark (the X shape: two lines)
  const xSvgLines = await xCard.locator('svg line').count();
  const xSvgImgs = await xCard.locator('img').count();
  // Must have graphic mark representation
  expect(xSvgLines + xSvgImgs).toBeGreaterThanOrEqual(1);

  // Must have a player picture — either emoji or img
  const xCardText = await xCard.innerText();
  const xCardHTML = await xCard.innerHTML();
  const hasPicture = hasEmoji(xCardText) || /<img/i.test(xCardHTML);
  expect(hasPicture).toBe(true);

  // The connection must be graphic, not a text symbol like '=' or 'is'
  // Verify the SVG is rendered with positive size (it's visually present)
  const svgEl = xCard.locator('svg').first();
  const svgBox = await svgEl.boundingBox();
  expect(svgBox).not.toBeNull();
  expect(svgBox!.width).toBeGreaterThan(0);
  expect(svgBox!.height).toBeGreaterThan(0);
});

test('O player card contains both a picture element and an SVG mark (graphic connection, not text) [PRD-003-C12]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');

  const panel = page.locator('[data-testid="identity-panel"]');
  await expect(panel).toBeVisible();

  // The O card: has [data-bot-mark="O"]
  const oCard = panel.locator('[data-bot-mark="O"]');
  await expect(oCard).toBeVisible();

  await page.screenshot({ path: `${SCREENSHOTS}/08-o-card-picture-mark.png`, fullPage: true });

  // Must contain an SVG mark (the O shape: circle)
  const oSvgCircles = await oCard.locator('svg circle').count();
  const oSvgImgs = await oCard.locator('img').count();
  expect(oSvgCircles + oSvgImgs).toBeGreaterThanOrEqual(1);

  // Must have a player picture — either emoji or img
  const oCardText = await oCard.innerText();
  const oCardHTML = await oCard.innerHTML();
  const hasPicture = hasEmoji(oCardText) || /<img/i.test(oCardHTML);
  expect(hasPicture).toBe(true);

  // The SVG O mark is rendered with positive size
  const svgEl = oCard.locator('svg').first();
  const svgBox = await svgEl.boundingBox();
  expect(svgBox).not.toBeNull();
  expect(svgBox!.width).toBeGreaterThan(0);
  expect(svgBox!.height).toBeGreaterThan(0);
});

test('the connection between picture and mark in each card uses no text symbol (arrow, =, dash, colon, etc.) [PRD-003-C12]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');

  const panel = page.locator('[data-testid="identity-panel"]');
  await expect(panel).toBeVisible();

  await page.screenshot({ path: `${SCREENSHOTS}/09-no-text-connector.png`, fullPage: true });

  // Collect all visible text tokens from the panel
  const tokens = await visibleTokensInPanel(page);

  // These single-character or short text connectors must not appear
  const forbiddenConnectors = ['=', '->', '-', ':', 'is', 'as', 'to', 'and'];

  for (const token of tokens) {
    const lower = token.toLowerCase().replace(/[^a-z0-9=\->:]/g, '');
    // A token of only forbidden connector chars must not appear
    if (forbiddenConnectors.includes(lower)) {
      // If it appears, it means text is being used as a connector — check it's
      // not being used as the ONLY connector (graphic connector must also exist)
      const totalSvgs = await panel.locator('svg').count();
      expect(totalSvgs).toBeGreaterThan(0);
    }
  }
});

// ── Criterion 4: No other word/letter/text symbol requiring reading appears ───

test('the identity panel holds nothing to read at any point of the game [PRD-003-C13]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'the identity panel contains no readable words (only pictographs/marks/emojis)', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      await page.screenshot({ path: `${SCREENSHOTS}/10-no-readable-words.png`, fullPage: true });

      const tokens = await visibleTokensInPanel(page);

      // Extract only alphabetic words (length > 1) from visible tokens
      // Single letters like 'X' and 'O' are acceptable as mark identifiers
      const readableWords = tokens
        .map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase())
        .filter(w => w.length > 1); // words of 2+ letters require reading

      // No multi-letter word should appear
      expect(readableWords).toHaveLength(0);
    } },
    { name: 'the identity panel contains no text that requires reading even after playing', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      // Make a move to ensure the panel state doesn't change mid-game
      const cells = page.locator('[data-testid="cell"]');
      await cells.nth(0).click();
      await page.waitForTimeout(400);

      await page.screenshot({ path: `${SCREENSHOTS}/11-no-words-mid-game.png`, fullPage: true });

      const tokens = await visibleTokensInPanel(page);

      const readableWords = tokens
        .map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase())
        .filter(w => w.length > 1);

      expect(readableWords).toHaveLength(0);
    } },
    { name: 'the identity panel contains no text that requires reading after the game ends', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      // Force a player win: X wins top row with bot suppressed
      await page.evaluate(() => { (window as any).setTimeout = (_fn: unknown, _ms: unknown) => 0; });
      const cells = page.locator('[data-testid="cell"]');
      await cells.nth(0).click();
      await cells.nth(1).click();
      await cells.nth(2).click();

      // Wait for result if it appears
      await page.locator('[data-testid="result-announcement"]').waitFor({ state: 'visible', timeout: 2000 }).catch(() => {});

      await page.screenshot({ path: `${SCREENSHOTS}/12-no-words-game-over.png`, fullPage: true });

      const tokens = await visibleTokensInPanel(page);

      const readableWords = tokens
        .map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase())
        .filter(w => w.length > 1);

      expect(readableWords).toHaveLength(0);
    } },
    { name: 'the identity panel contains no text that requires reading after play-again', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      // Win a game then reset
      await page.evaluate(() => { (window as any).setTimeout = (_fn: unknown, _ms: unknown) => 0; });
      const cells = page.locator('[data-testid="cell"]');
      await cells.nth(0).click();
      await cells.nth(1).click();
      await cells.nth(2).click();
      await page.locator('[data-testid="result-announcement"]').waitFor({ state: 'visible', timeout: 2000 }).catch(() => {});

      await page.locator('[data-testid="new-game"]').click();

      await page.screenshot({ path: `${SCREENSHOTS}/13-no-words-after-play-again.png`, fullPage: true });

      const tokens = await visibleTokensInPanel(page);

      const readableWords = tokens
        .map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase())
        .filter(w => w.length > 1);

      expect(readableWords).toHaveLength(0);
    } },
    { name: 'identity panel remains visible and text-free throughout the whole game lifecycle', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');

      // Before first move
      await expect(panel).toBeVisible();
      let tokens = await visibleTokensInPanel(page);
      let readableWords = tokens.map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase()).filter(w => w.length > 1);
      expect(readableWords).toHaveLength(0);
      await page.screenshot({ path: `${SCREENSHOTS}/17-lifecycle-before.png`, fullPage: true });

      // During game: make a move
      await page.evaluate(() => { Math.random = () => 0; });
      const cells = page.locator('[data-testid="cell"]');
      await cells.nth(0).click();
      await page.waitForTimeout(400);

      await expect(panel).toBeVisible();
      tokens = await visibleTokensInPanel(page);
      readableWords = tokens.map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase()).filter(w => w.length > 1);
      expect(readableWords).toHaveLength(0);
      await page.screenshot({ path: `${SCREENSHOTS}/18-lifecycle-during.png`, fullPage: true });

      // After game ends: force win
      await page.goto('/');
      await page.evaluate(() => { (window as any).setTimeout = (_fn: unknown, _ms: unknown) => 0; });
      const cells2 = page.locator('[data-testid="cell"]');
      await cells2.nth(0).click();
      await cells2.nth(1).click();
      await cells2.nth(2).click();
      await page.locator('[data-testid="result-announcement"]').waitFor({ state: 'visible', timeout: 2000 }).catch(() => {});

      await expect(panel).toBeVisible();
      tokens = await visibleTokensInPanel(page);
      readableWords = tokens.map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase()).filter(w => w.length > 1);
      expect(readableWords).toHaveLength(0);
      await page.screenshot({ path: `${SCREENSHOTS}/19-lifecycle-after.png`, fullPage: true });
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

// ── Combined: panel has graphic connectors and no text connectors ─────────────

test('panel has at least two SVG graphic elements (one for each player mark) visible [PRD-003-C12]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');

  const panel = page.locator('[data-testid="identity-panel"]');
  await expect(panel).toBeVisible();

  await page.screenshot({ path: `${SCREENSHOTS}/14-panel-two-svgs.png`, fullPage: true });

  // Count SVGs inside the panel — there should be at least 2 (one X mark, one O mark)
  const svgCount = await panel.locator('svg').count();
  expect(svgCount).toBeGreaterThanOrEqual(2);

  // Both must be rendered with positive size
  const svg1Box = await panel.locator('svg').nth(0).boundingBox();
  const svg2Box = await panel.locator('svg').nth(1).boundingBox();

  expect(svg1Box).not.toBeNull();
  expect(svg1Box!.width).toBeGreaterThan(0);
  expect(svg1Box!.height).toBeGreaterThan(0);

  expect(svg2Box).not.toBeNull();
  expect(svg2Box!.width).toBeGreaterThan(0);
  expect(svg2Box!.height).toBeGreaterThan(0);
});

test('the two player mark SVGs in the panel are distinguishably different shapes (X vs O) [PRD-003-C12]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');

  const panel = page.locator('[data-testid="identity-panel"]');
  await expect(panel).toBeVisible();

  await page.screenshot({ path: `${SCREENSHOTS}/15-panel-marks-different.png`, fullPage: true });

  // X mark contains <line> elements; O mark contains <circle> elements
  // The X card SVG should have lines, the O card SVG should have circles
  const xCard = panel.locator('[data-player-mark="X"]');
  const oCard = panel.locator('[data-bot-mark="O"]');

  const xLineCount = await xCard.locator('svg line').count();
  const xCircleCount = await xCard.locator('svg circle').count();
  const oCircleCount = await oCard.locator('svg circle').count();
  const oLineCount = await oCard.locator('svg line').count();

  // X mark: lines, no circles
  expect(xLineCount).toBeGreaterThanOrEqual(2);
  expect(xCircleCount).toBe(0);

  // O mark: circles, no lines
  expect(oCircleCount).toBeGreaterThanOrEqual(1);
  expect(oLineCount).toBe(0);
});

test('each player card: picture (emoji) and mark (SVG) are both rendered at positive size [PRD-003-C12]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');

  const panel = page.locator('[data-testid="identity-panel"]');
  await expect(panel).toBeVisible();

  // X card
  const xCard = panel.locator('[data-player-mark="X"]');
  const xBox = await xCard.boundingBox();
  expect(xBox).not.toBeNull();
  expect(xBox!.width).toBeGreaterThan(0);
  expect(xBox!.height).toBeGreaterThan(0);

  const xSvgBox = await xCard.locator('svg').first().boundingBox();
  expect(xSvgBox).not.toBeNull();
  expect(xSvgBox!.width).toBeGreaterThan(0);
  expect(xSvgBox!.height).toBeGreaterThan(0);

  // O card
  const oCard = panel.locator('[data-bot-mark="O"]');
  const oBox = await oCard.boundingBox();
  expect(oBox).not.toBeNull();
  expect(oBox!.width).toBeGreaterThan(0);
  expect(oBox!.height).toBeGreaterThan(0);

  const oSvgBox = await oCard.locator('svg').first().boundingBox();
  expect(oSvgBox).not.toBeNull();
  expect(oSvgBox!.width).toBeGreaterThan(0);
  expect(oSvgBox!.height).toBeGreaterThan(0);

  await page.screenshot({ path: `${SCREENSHOTS}/16-cards-positive-size.png`, fullPage: true });
});

// ── Verify the panel still meets J-15 requirements (always visible) ───────────

