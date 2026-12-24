/**
 * Tests for J-24: Redesign player-identity panel so each player picture is
 * adjacent to their mark with no linking symbol between pairs.
 *
 * Contract (code under test lives in src/main.ts, src/style.css, index.html):
 *   The app is served at http://127.0.0.1:PORT/
 *   - [data-testid="identity-panel"]     — the player-identity panel
 *   - [data-player-mark="X"]             — the child (X) player card inside the panel
 *   - [data-bot-mark="O"]                — the bot (O) player card inside the panel
 *   - .identity-vs (optional)            — a connector/divider element (must NOT render
 *                                          any connector symbol text)
 *
 * Acceptance criteria tested:
 *  1. No link icon, arrow, 'vs', '=', or any other connector symbol appears
 *     between the two player-mark pairs.
 *  2. Each player's picture is placed directly beside only their own mark with
 *     no other element between them.
 *  3. The two pairs are visually separated from each other (e.g. by spacing,
 *     a divider, or distinct grouping).
 *  4. The panel remains visible throughout the game.
 */

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

// From tests/J-24/no-connector-icon.spec.ts, added by the owner (ADR-0028), now a case of PRD-004-C13's test.
const VIEWPORT_NC = { width: 375, height: 667 };

const SCREENSHOTS = 'tests/J-24/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

const VIEWPORT = { width: 375, height: 667 };
const BOT_TIMEOUT = 2000;

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Collect all visible text tokens from [data-testid="identity-panel"].
 * A token is a non-whitespace run of characters. Nodes whose parent element
 * is CSS-invisible (display:none, visibility:hidden, width<=1px absolute/clip)
 * are excluded.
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
            (
              style.position === 'absolute' &&
              parseFloat(style.width) <= 1 &&
              parseFloat(style.height) <= 1
            ) ||
            (style.overflow === 'hidden' && parseFloat(style.width) <= 1);
          if (!isHidden) {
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

/**
 * Returns all RENDERED children of [data-testid="identity-panel"] (direct
 * and indirect) that have a positive bounding box, as an ordered array of
 * { tagName, left, right } objects — useful for adjacency checks.
 */
async function renderedPanelChildren(
  page: import('@playwright/test').Page
): Promise<{ tagName: string; left: number; right: number; top: number; bottom: number; className: string; dataPlayerMark: string; dataBotMark: string }[]> {
  return page.evaluate(() => {
    const panel = document.querySelector('[data-testid="identity-panel"]');
    if (!panel) return [];
    const result: { tagName: string; left: number; right: number; top: number; bottom: number; className: string; dataPlayerMark: string; dataBotMark: string }[] = [];
    const all = panel.querySelectorAll('*');
    for (const el of Array.from(all)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        result.push({
          tagName: el.tagName.toLowerCase(),
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          className: (el as HTMLElement).className ?? '',
          dataPlayerMark: (el as HTMLElement).dataset?.['playerMark'] ?? '',
          dataBotMark: (el as HTMLElement).dataset?.['botMark'] ?? '',
        });
      }
    }
    return result;
  });
}

/**
 * With Math.random=0 bot always picks first empty cell.
 * X=0 → O=1, X=2 → O=3, X=4 → O=5, X=6 → X wins anti-diagonal [2,4,6].
 */
async function reachPlayerWin(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(0).click();
  await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(2).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(4).click();
  await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(6).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

/**
 * With Math.random=0.9999 bot always picks last empty cell.
 * X=0 → O=8, X=1 → O=7, X=3 → O=6 → O wins bottom row [6,7,8].
 */
async function reachBotWin(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0.9999;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(0).click();
  await expect(cells.nth(8)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(1).click();
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(3).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

/**
 * With Math.random=0, X plays 4,1,6,5,8  →  draw.
 */
async function reachDraw(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).Math.random = () => 0;
  });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(4).click();
  await expect(cells.nth(0)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(1).click();
  await expect(cells.nth(2)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(6).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(5).click();
  await expect(cells.nth(7)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await cells.nth(8).click();
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

// ════════════════════════════════════════════════════════════════════════════
// Criterion 1 — No connector symbol (link icon, arrow, 'vs', '=', etc.)
//               appears between the two player-mark pairs
// ════════════════════════════════════════════════════════════════════════════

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

test.describe('J-24 criterion 1 — no connector symbol between pairs', () => {

  test('no connector of any kind appears between the two player-mark pairs [PRD-004-C13]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'identity panel has no visible "vs" text between the player pairs', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/01-no-vs-initial.png`, fullPage: true });

        const tokens = await visibleTokensInPanel(page);
        for (const token of tokens) {
          const word = token.replace(/[^a-zA-Z]/g, '').toLowerCase();
          expect(word, `Found forbidden connector word "${word}" in identity panel`).not.toBe('vs');
        }
      } },
      { name: 'identity panel has no visible "=" symbol between the player pairs', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        await page.screenshot({ path: `${SCREENSHOTS}/02-no-equals.png`, fullPage: true });

        const tokens = await visibleTokensInPanel(page);
        for (const token of tokens) {
          expect(token, `Found "=" in identity panel token "${token}"`).not.toContain('=');
        }
      } },
      { name: 'identity panel has no visible arrow characters (→, →, >, =>, etc.) between pairs', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        await page.screenshot({ path: `${SCREENSHOTS}/03-no-arrow.png`, fullPage: true });

        const tokens = await visibleTokensInPanel(page);
        // Arrow-like connectors
        const arrowPatterns = ['->', '=>', '→', '→', '>', '»'];
        for (const token of tokens) {
          for (const arrow of arrowPatterns) {
            expect(token, `Found arrow connector "${arrow}" in identity panel`).not.toContain(arrow);
          }
        }
      } },
      { name: 'the .identity-vs element (if present) does NOT render any connector text', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const vsEl = page.locator('[data-testid="identity-panel"] .identity-vs').first();
        const vsCount = await vsEl.count();

        await page.screenshot({ path: `${SCREENSHOTS}/04-vs-element.png`, fullPage: true });

        if (vsCount > 0 && await vsEl.isVisible()) {
          // The element may exist as a visual divider (e.g. spacing or SVG graphic)
          // but must NOT render connector text
          const vsText = await vsEl.innerText();
          expect(vsText.toLowerCase().trim(), '.identity-vs must not show "vs" text').not.toBe('vs');
          expect(vsText.trim(), '.identity-vs must not show "=" text').not.toBe('=');
          expect(vsText.trim(), '.identity-vs must not show arrow text').not.toMatch(/^(->|=>|→|>)$/);
        }
      } },
      { name: 'no readable multi-letter word (connector) is visible in the panel', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        await page.screenshot({ path: `${SCREENSHOTS}/05-no-words.png`, fullPage: true });

        const tokens = await visibleTokensInPanel(page);
        // Multi-letter alphabetic words are connector candidates — none should appear
        const forbiddenMultiLetterWords = tokens
          .map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase())
          .filter(w => w.length > 1);

        expect(
          forbiddenMultiLetterWords,
          'Identity panel must have no visible multi-letter words (connector symbols)'
        ).toHaveLength(0);
      } },
      { name: 'no connector symbol appears mid-game (after a move is made)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await page.waitForTimeout(400);

        await page.screenshot({ path: `${SCREENSHOTS}/06-no-connector-mid-game.png`, fullPage: true });

        const tokens = await visibleTokensInPanel(page);
        for (const token of tokens) {
          const word = token.replace(/[^a-zA-Z]/g, '').toLowerCase();
          expect(word).not.toBe('vs');
          expect(token).not.toContain('=');
        }
        const forbiddenMultiLetterWords = tokens
          .map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase())
          .filter(w => w.length > 1);
        expect(forbiddenMultiLetterWords).toHaveLength(0);
      } },
      { name: 'no connector symbol appears after game ends', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);

        await page.screenshot({ path: `${SCREENSHOTS}/07-no-connector-after-win.png`, fullPage: true });

        const tokens = await visibleTokensInPanel(page);
        for (const token of tokens) {
          const word = token.replace(/[^a-zA-Z]/g, '').toLowerCase();
          expect(word).not.toBe('vs');
          expect(token).not.toContain('=');
        }
        const forbiddenMultiLetterWords = tokens
          .map(t => t.replace(/[^a-zA-Z]/g, '').toLowerCase())
          .filter(w => w.length > 1);
        expect(forbiddenMultiLetterWords).toHaveLength(0);
      } },
      { name: 'nothing between the two player-mark pairs draws a picture or shows text (was tests/J-24/no-connector-icon.spec.ts)', run: async (page) => {
      await page.setViewportSize(VIEWPORT_NC);
      await page.goto('/');

      const panel = page.locator('[data-testid="identity-panel"]');
      await expect(panel).toBeVisible();

      const between = await panel.evaluate((el) => {
        const x = el.querySelector('[data-player-mark="X"]');
        const o = el.querySelector('[data-bot-mark="O"]');
        if (!x || !o) return { error: 'missing a player card' };
        const [first, last] = x.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING ? [x, o] : [o, x];
        const found: string[] = [];
        // Every node after the first card and before the second, at any depth, that is not inside either card.
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        let inside = false;
        for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
          if (n === last) break;
          if (n === first) { inside = true; continue; }
          if (!inside || first.contains(n)) continue;
          if (n.nodeType === Node.TEXT_NODE) {
            if ((n.textContent ?? '').trim() !== '') found.push(`text ${JSON.stringify(n.textContent!.trim())}`);
            continue;
          }
          const e = n as Element;
          const style = getComputedStyle(e);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          if (/^(svg|img|canvas|picture|object|embed)$/i.test(e.tagName)) found.push(`<${e.tagName.toLowerCase()}> in ${e.parentElement?.className || e.parentElement?.tagName}`);
          for (const pseudo of ['::before', '::after']) {
            const c = getComputedStyle(e, pseudo).content;
            if (c && c !== 'none' && c !== 'normal' && c !== '""' && c !== "''") found.push(`${pseudo} content ${c}`);
          }
        }
        return { found };
      });

      expect(between.error, between.error).toBeUndefined();
      expect(between.found, `between the pairs: ${between.found?.join('; ')}`).toEqual([]);
      await panel.screenshot({ path: 'tests/J-24/screenshots/no-connector-icon.png' });
      } },
      { name: 'accessibility: identity panel and turn indicator have no forbidden words visible', run: async (page) => {
        // PRD-004: picture-only UI — no alphabetic text words visible in key panels
        await page.setViewportSize(VIEWPORT_J29);
        await page.goto('/');

        // The identity panel must not contain visible English words
        const identityPanel = page.locator('[data-testid="identity-panel"]');
        const identityHTML = await identityPanel.innerHTML();
        // Check no visible text nodes contain words like 'vs', 'versus', 'you', 'robot'
        // We do this by checking the visible (non-sr-only) text via innerText
        const identityText = await identityPanel.evaluate((el) => {
          // Clone and remove sr-only children, then get text
          const clone = el.cloneNode(true) as HTMLElement;
          clone.querySelectorAll('.sr-only').forEach(n => n.remove());
          return (clone as HTMLElement).innerText ?? '';
        });
        // Should not contain alphabetic words (allow emoji and SVG content)
        const hasVisibleWords = /[a-zA-Z]{3,}/.test(identityText);
        expect(hasVisibleWords).toBe(false);

        // Turn indicator similarly
        const indicator = page.locator('[data-testid="turn-indicator"]');
        const indicatorText = await indicator.evaluate((el) => {
          const clone = el.cloneNode(true) as HTMLElement;
          clone.querySelectorAll('.sr-only').forEach(n => n.remove());
          return (clone as HTMLElement).innerText ?? '';
        });
        const indicatorHasWords = /[a-zA-Z]{3,}/.test(indicatorText);
        expect(indicatorHasWords).toBe(false);

        await page.screenshot({ path: `${SCREENSHOTS_J29}/25-no-words-in-panels.png` });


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

// ════════════════════════════════════════════════════════════════════════════
// Criterion 2 — Each player's picture is placed directly beside only their
//               own mark with no other element between them
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-24 criterion 2 — picture directly beside own mark', () => {

  test("each player's picture sits directly beside only their own mark [PRD-004-C14]", async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'X player card ([data-player-mark="X"]) contains both a picture and the X-mark SVG', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const xCard = panel.locator('[data-player-mark="X"]');
        await expect(xCard, 'X player card must exist in the panel').toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/08-x-card.png`, fullPage: true });

        // Must contain the X-mark SVG (two crossing lines)
        const xLineCount = await xCard.locator('svg line').count();
        expect(xLineCount, 'X card must contain SVG lines (X mark)').toBeGreaterThanOrEqual(2);

        // Must contain a picture (emoji or img) for the child player
        const xCardText = await xCard.innerText();
        const xCardHTML = await xCard.innerHTML();
        const hasEmoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(xCardText);
        const hasImg = /<img/i.test(xCardHTML);
        expect(
          hasEmoji || hasImg,
          'X card must contain a picture (emoji or img) for the child player'
        ).toBe(true);
      } },
      { name: 'O player card ([data-bot-mark="O"]) contains both a picture and the O-mark SVG', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const oCard = panel.locator('[data-bot-mark="O"]');
        await expect(oCard, 'O player card must exist in the panel').toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/09-o-card.png`, fullPage: true });

        // Must contain the O-mark SVG (circle)
        const oCircleCount = await oCard.locator('svg circle').count();
        expect(oCircleCount, 'O card must contain SVG circle (O mark)').toBeGreaterThanOrEqual(1);

        // Must contain a picture (emoji or img) for the bot player
        const oCardText = await oCard.innerText();
        const oCardHTML = await oCard.innerHTML();
        const hasEmoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(oCardText);
        const hasImg = /<img/i.test(oCardHTML);
        expect(
          hasEmoji || hasImg,
          'O card must contain a picture (emoji or img) for the bot player'
        ).toBe(true);
      } },
      { name: 'the picture and mark in the X card are both rendered at positive size (adjacent, visible)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        const xCard = panel.locator('[data-player-mark="X"]');
        await expect(xCard).toBeVisible();

        // The card itself has positive size
        const xCardBox = await xCard.boundingBox();
        expect(xCardBox, 'X card must have positive bounding box').not.toBeNull();
        expect(xCardBox!.width).toBeGreaterThan(0);
        expect(xCardBox!.height).toBeGreaterThan(0);

        // The SVG mark inside the card has positive size
        const xSvgBox = await xCard.locator('svg').first().boundingBox();
        expect(xSvgBox, 'X card SVG mark must have positive bounding box').not.toBeNull();
        expect(xSvgBox!.width).toBeGreaterThan(0);
        expect(xSvgBox!.height).toBeGreaterThan(0);

        await page.screenshot({ path: `${SCREENSHOTS}/10-x-card-sizes.png`, fullPage: true });
      } },
      { name: 'the picture and mark in the O card are both rendered at positive size (adjacent, visible)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        const oCard = panel.locator('[data-bot-mark="O"]');
        await expect(oCard).toBeVisible();

        const oCardBox = await oCard.boundingBox();
        expect(oCardBox, 'O card must have positive bounding box').not.toBeNull();
        expect(oCardBox!.width).toBeGreaterThan(0);
        expect(oCardBox!.height).toBeGreaterThan(0);

        const oSvgBox = await oCard.locator('svg').first().boundingBox();
        expect(oSvgBox, 'O card SVG mark must have positive bounding box').not.toBeNull();
        expect(oSvgBox!.width).toBeGreaterThan(0);
        expect(oSvgBox!.height).toBeGreaterThan(0);

        await page.screenshot({ path: `${SCREENSHOTS}/11-o-card-sizes.png`, fullPage: true });
      } },
      { name: 'the X-mark SVG is inside the X player card, not outside it or inside the O card', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');

        await expect(xCard).toBeVisible();
        await expect(oCard).toBeVisible();

        // X-mark SVG (lines) must be in the X card
        const xCardLineCount = await xCard.locator('svg line').count();
        expect(xCardLineCount, 'SVG X lines must be inside the X player card').toBeGreaterThanOrEqual(2);

        // O card must NOT contain X lines (the X mark must not bleed into O card)
        const oCardLineCount = await oCard.locator('svg line').count();
        expect(oCardLineCount, 'O card must not contain SVG X lines').toBe(0);

        await page.screenshot({ path: `${SCREENSHOTS}/12-mark-in-correct-card.png`, fullPage: true });
      } },
      { name: 'the O-mark SVG is inside the O player card, not outside it or inside the X card', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');

        await expect(xCard).toBeVisible();
        await expect(oCard).toBeVisible();

        // O-mark SVG (circle) must be in the O card
        const oCardCircleCount = await oCard.locator('svg circle').count();
        expect(oCardCircleCount, 'SVG O circle must be inside the O player card').toBeGreaterThanOrEqual(1);

        // X card must NOT contain O circles
        const xCardCircleCount = await xCard.locator('svg circle').count();
        expect(xCardCircleCount, 'X card must not contain SVG O circles').toBe(0);

        await page.screenshot({ path: `${SCREENSHOTS}/13-o-mark-in-o-card.png`, fullPage: true });
      } },
      { name: 'picture (emoji) and mark (SVG) in the X card are horizontally or vertically adjacent with no gap larger than the card itself', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        const xCard = panel.locator('[data-player-mark="X"]');
        await expect(xCard).toBeVisible();

        // Both the picture (.identity-picture) and the SVG must be inside the card and rendered
        const pictureEl = xCard.locator('.identity-picture').first();
        const svgEl = xCard.locator('svg').first();

        const picCount = await pictureEl.count();
        const svgCount = await svgEl.count();

        if (picCount > 0 && svgCount > 0) {
          const picBox = await pictureEl.boundingBox();
          const svgBox = await svgEl.boundingBox();
          const cardBox = await xCard.boundingBox();

          if (picBox && svgBox && cardBox) {
            // Both must be inside the card's bounding box (with 2px tolerance)
            expect(picBox.x, 'X picture left must be >= card left').toBeGreaterThanOrEqual(cardBox.x - 2);
            expect(picBox.x + picBox.width, 'X picture right must be <= card right').toBeLessThanOrEqual(cardBox.x + cardBox.width + 2);
            expect(svgBox.x, 'X SVG left must be >= card left').toBeGreaterThanOrEqual(cardBox.x - 2);
            expect(svgBox.x + svgBox.width, 'X SVG right must be <= card right').toBeLessThanOrEqual(cardBox.x + cardBox.width + 2);
          }
        }

        await page.screenshot({ path: `${SCREENSHOTS}/14-x-picture-adjacent-to-mark.png`, fullPage: true });
      } },
      { name: 'picture (emoji) and mark (SVG) in the O card are inside the O card bounds', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        const oCard = panel.locator('[data-bot-mark="O"]');
        await expect(oCard).toBeVisible();

        const pictureEl = oCard.locator('.identity-picture').first();
        const svgEl = oCard.locator('svg').first();

        const picCount = await pictureEl.count();
        const svgCount = await svgEl.count();

        if (picCount > 0 && svgCount > 0) {
          const picBox = await pictureEl.boundingBox();
          const svgBox = await svgEl.boundingBox();
          const cardBox = await oCard.boundingBox();

          if (picBox && svgBox && cardBox) {
            expect(picBox.x, 'O picture left must be >= O card left').toBeGreaterThanOrEqual(cardBox.x - 2);
            expect(picBox.x + picBox.width, 'O picture right must be <= O card right').toBeLessThanOrEqual(cardBox.x + cardBox.width + 2);
            expect(svgBox.x, 'O SVG left must be >= O card left').toBeGreaterThanOrEqual(cardBox.x - 2);
            expect(svgBox.x + svgBox.width, 'O SVG right must be <= O card right').toBeLessThanOrEqual(cardBox.x + cardBox.width + 2);
          }
        }

        await page.screenshot({ path: `${SCREENSHOTS}/15-o-picture-adjacent-to-mark.png`, fullPage: true });
      } },
      { name: 'the two player cards are distinct groupings (not interleaved — X picture and X mark in the same card)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');

        // The X card must NOT contain the O-mark circle
        const xHasOCircle = await xCard.locator('svg circle').count();
        expect(xHasOCircle, 'X card must not contain O-mark circle').toBe(0);

        // The O card must NOT contain the X-mark lines
        const oHasXLines = await oCard.locator('svg line').count();
        expect(oHasXLines, 'O card must not contain X-mark lines').toBe(0);

        await page.screenshot({ path: `${SCREENSHOTS}/19-cards-distinct-groupings.png`, fullPage: true });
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

// ════════════════════════════════════════════════════════════════════════════
// Criterion 3 — The two pairs are visually separated from each other
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-24 criterion 3 — pairs are visually separated', () => {

  test('the two player-mark pairs are visibly separated [PRD-004-C15]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'the X card and O card have a horizontal gap between them (they are not touching)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');

        await expect(xCard).toBeVisible();
        await expect(oCard).toBeVisible();

        const xBox = await xCard.boundingBox();
        const oBox = await oCard.boundingBox();

        await page.screenshot({ path: `${SCREENSHOTS}/16-pairs-separated.png`, fullPage: true });

        expect(xBox, 'X card must have bounding box').not.toBeNull();
        expect(oBox, 'O card must have bounding box').not.toBeNull();

        // The two cards must not overlap — there must be a gap between them.
        // In a left-to-right layout: xBox.right < oBox.left (or some gap)
        // In a right-to-left layout: oBox.right < xBox.left
        // We just require they do NOT overlap in the horizontal axis.
        const xRight = xBox!.x + xBox!.width;
        const oLeft = oBox!.x;
        const oRight = oBox!.x + oBox!.width;
        const xLeft = xBox!.x;

        // No horizontal overlap between the two cards
        const noOverlap = xRight <= oLeft || oRight <= xLeft;
        expect(noOverlap, 'X card and O card must not horizontally overlap').toBe(true);
      } },
      { name: 'there is a measurable gap (spacing or divider) between the X and O player-mark pairs', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');

        const xBox = await xCard.boundingBox();
        const oBox = await oCard.boundingBox();

        await page.screenshot({ path: `${SCREENSHOTS}/17-gap-between-pairs.png`, fullPage: true });

        expect(xBox).not.toBeNull();
        expect(oBox).not.toBeNull();

        // Determine which card is left and which is right
        const leftBox = xBox!.x < oBox!.x ? xBox! : oBox!;
        const rightBox = xBox!.x < oBox!.x ? oBox! : xBox!;

        // There must be a gap > 0 pixels between the right edge of the left card
        // and the left edge of the right card
        const gap = rightBox.x - (leftBox.x + leftBox.width);
        expect(gap, 'There must be a positive gap between the X and O player cards').toBeGreaterThan(0);
      } },
      { name: 'if a divider element exists between the two cards, it has positive rendered size', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        // Check if any element with class identity-vs (or similar divider) is present
        const vsEl = panel.locator('.identity-vs').first();
        const vsCount = await vsEl.count();

        await page.screenshot({ path: `${SCREENSHOTS}/18-divider-element.png`, fullPage: true });

        if (vsCount > 0) {
          // If a divider exists, it must be positioned BETWEEN the two cards
          const isVisible = await vsEl.isVisible();
          if (isVisible) {
            const vsBox = await vsEl.boundingBox();
            expect(vsBox, 'Divider must have positive bounding box').not.toBeNull();
            expect(vsBox!.width, 'Divider must have positive width').toBeGreaterThan(0);
            expect(vsBox!.height, 'Divider must have positive height').toBeGreaterThan(0);

            // The divider must NOT be a text connector symbol
            const vsText = await vsEl.innerText();
            const word = vsText.replace(/[^a-zA-Z]/g, '').toLowerCase();
            expect(word, 'Divider must not contain connector word "vs"').not.toBe('vs');
            expect(vsText, 'Divider must not contain "="').not.toContain('=');
          }
        }
        // Even if no .identity-vs exists, the gap test above ensures visual separation
      } },
      { name: 'the two player cards are distinct groupings (not interleaved — X picture and X mark in the same card)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');

        // The X card must NOT contain the O-mark circle
        const xHasOCircle = await xCard.locator('svg circle').count();
        expect(xHasOCircle, 'X card must not contain O-mark circle').toBe(0);

        // The O card must NOT contain the X-mark lines
        const oHasXLines = await oCard.locator('svg line').count();
        expect(oHasXLines, 'O card must not contain X-mark lines').toBe(0);

        await page.screenshot({ path: `${SCREENSHOTS}/19-cards-distinct-groupings.png`, fullPage: true });
      } },
      { name: 'the gap between the X and O cards is at least as wide as 4px (meaningful visual separation)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');

        const xBox = await xCard.boundingBox();
        const oBox = await oCard.boundingBox();

        expect(xBox).not.toBeNull();
        expect(oBox).not.toBeNull();

        const leftBox = xBox!.x < oBox!.x ? xBox! : oBox!;
        const rightBox = xBox!.x < oBox!.x ? oBox! : xBox!;
        const gap = rightBox.x - (leftBox.x + leftBox.width);

        await page.screenshot({ path: `${SCREENSHOTS}/20-gap-width.png`, fullPage: true });

        // Gap must be at least 4px — a gap of 0 means cards are touching with no separator
        expect(gap, 'Gap between player cards must be at least 4px').toBeGreaterThanOrEqual(4);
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

// ════════════════════════════════════════════════════════════════════════════
// Criterion 4 — The panel remains visible throughout the game
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-24 criterion 4 — panel remains visible throughout the game', () => {

  test('the identity panel stays visible through the whole game [PRD-004-C16]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'panel is visible at game start (before any move)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const box = await panel.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);

        await page.screenshot({ path: `${SCREENSHOTS}/21-panel-visible-start.png`, fullPage: true });
      } },
      { name: 'panel is visible after first move', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/22-panel-visible-after-first-move.png`, fullPage: true });
      } },
      { name: 'panel is visible during mid-game play', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const box = await panel.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);

        await page.screenshot({ path: `${SCREENSHOTS}/23-panel-visible-mid-game.png`, fullPage: true });
      } },
      { name: 'panel is visible and structurally intact after player wins', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        // Structural integrity: both cards still present
        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');
        await expect(xCard).toBeVisible();
        await expect(oCard).toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/24-panel-visible-after-player-win.png`, fullPage: true });
      } },
      { name: 'panel is visible and structurally intact after bot wins', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachBotWin(page);

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');
        await expect(xCard).toBeVisible();
        await expect(oCard).toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/25-panel-visible-after-bot-win.png`, fullPage: true });
      } },
      { name: 'panel is visible and structurally intact after a draw', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');
        await expect(xCard).toBeVisible();
        await expect(oCard).toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/26-panel-visible-after-draw.png`, fullPage: true });
      } },
      { name: 'panel is visible after play-again (panel is not removed by reset)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);

        await page.locator('[data-testid="new-game"]').click();
        await page.waitForTimeout(200);

        const panel = page.locator('[data-testid="identity-panel"]');
        await expect(panel).toBeVisible();

        // Both cards still present and structurally intact
        const xCard = panel.locator('[data-player-mark="X"]');
        const oCard = panel.locator('[data-bot-mark="O"]');
        await expect(xCard).toBeVisible();
        await expect(oCard).toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/27-panel-visible-after-play-again.png`, fullPage: true });
      } },
      { name: 'panel display/visibility style is not none/hidden at any game state', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const panel = page.locator('[data-testid="identity-panel"]');

        // Before first move
        let styles = await panel.evaluate((el) => {
          const s = getComputedStyle(el);
          return { display: s.display, visibility: s.visibility };
        });
        expect(styles.display, 'Panel display must not be none before first move').not.toBe('none');
        expect(styles.visibility, 'Panel visibility must not be hidden before first move').not.toBe('hidden');

        // After first move
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();

        styles = await panel.evaluate((el) => {
          const s = getComputedStyle(el);
          return { display: s.display, visibility: s.visibility };
        });
        expect(styles.display, 'Panel display must not be none after first move').not.toBe('none');
        expect(styles.visibility, 'Panel visibility must not be hidden after first move').not.toBe('hidden');

        await page.screenshot({ path: `${SCREENSHOTS}/28-panel-styles-visible.png`, fullPage: true });
      } },
      { name: 'panel element stays in the DOM throughout the entire game lifecycle', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        // Before
        expect(await page.locator('[data-testid="identity-panel"]').count()).toBe(1);

        // After first move
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        expect(await page.locator('[data-testid="identity-panel"]').count()).toBe(1);

        await page.screenshot({ path: `${SCREENSHOTS}/29-panel-in-dom.png`, fullPage: true });
      } },
      { name: 'identity panel is visible at all times (PRD-004 picture-only UI)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J29);
        await page.addInitScript(() => { (window as any).Math.random = () => 0; });
        await page.goto('/');

        const identityPanel = page.locator('[data-testid="identity-panel"]');
        await expect(identityPanel).toBeVisible();

        // During bot delay
        const idx = await firstEmptyIndexJ29(page);
        await cellsJ29(page).nth(idx).click();
        await expect(identityPanel).toBeVisible();

        // After bot move
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
          { timeout: BOT_TIMEOUT_J29 }
        );
        await expect(identityPanel).toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS_J29}/22-prd004-identity-panel-visible.png` });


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

// ════════════════════════════════════════════════════════════════════════════
// Owner review screenshots — all states in one test for easy visual inspection
// ════════════════════════════════════════════════════════════════════════════

test('owner review screenshots — all states of the identity panel', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);

  // 1. Initial state
  await page.goto('/');
  await page.screenshot({ path: `${SCREENSHOTS}/30-owner-initial.png`, fullPage: true });

  // 2. Mid-game
  await page.addInitScript(() => { (window as any).Math.random = () => 0; });
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  await cells.nth(0).click();
  await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  await page.screenshot({ path: `${SCREENSHOTS}/31-owner-mid-game.png`, fullPage: true });

  // 3. Player win
  await reachPlayerWin(page);
  await page.screenshot({ path: `${SCREENSHOTS}/32-owner-player-win.png`, fullPage: true });

  // 4. Bot win
  await reachBotWin(page);
  await page.screenshot({ path: `${SCREENSHOTS}/33-owner-bot-win.png`, fullPage: true });

  // 5. Draw
  await reachDraw(page);
  await page.screenshot({ path: `${SCREENSHOTS}/34-owner-draw.png`, fullPage: true });

  // 6. After play-again
  await page.locator('[data-testid="new-game"]').click();
  await page.screenshot({ path: `${SCREENSHOTS}/35-owner-after-play-again.png`, fullPage: true });

  expect(true).toBe(true);
});
