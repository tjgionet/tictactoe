/**
 * Tests for J-22: Show game result (win, loss, draw) using pictures only, no visible words.
 *
 * Contract (code under test lives in src/main.ts, src/style.css, index.html):
 *   - The app is served at http://127.0.0.1:PORT/ from index.html + src/main.ts.
 *   - After a game ends, [data-testid="result-announcement"] is visible.
 *   - The result area shows ONLY a picture/icon (emoji, SVG, or img) with NO
 *     visible text — the entire result is conveyed through pictures alone.
 *   - Three distinct pictures are used:
 *       • child wins  → e.g. 🏆  (trophy)
 *       • robot wins  → e.g. 🤖  (robot face)
 *       • draw        → e.g. 🤝  (handshake)
 *   - The accessible name (aria-label, aria-labelledby, or visually-hidden text)
 *     still contains descriptive text readable by screen readers.
 *   - The three result pictures differ from one another by SHAPE/SYMBOL (unique
 *     codepoint or unique SVG), NOT by colour alone.
 *
 * Helpers shared with J-5 / J-20:
 *   - Math.random is pinned via addInitScript.
 *   - We play through the UI to reach each state; never inject text ourselves.
 */

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-22/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

const VIEWPORT = { width: 375, height: 667 };
const BOT_TIMEOUT = 2000;

// ── deterministic game helpers ───────────────────────────────────────────────

/**
 * Reach a player-X-wins state.
 * Math.random = 0  →  bot always picks the first empty cell.
 * X=0,O=1; X=2,O=3; X=4,O=5; X=6  → X wins anti-diagonal [2,4,6].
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
 * Reach a bot-O-wins state.
 * Math.random = 0.9999  →  bot always picks the last empty cell.
 * X=0,O=8; X=1,O=7; X=3,O=6  → O wins bottom row [6,7,8].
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
 * Reach a draw.
 * Math.random = 0  →  bot always picks the first empty cell.
 * X=4,O=0; X=1,O=2; X=6,O=3; X=5,O=7; X=8  → all full, no winner.
 * Board: [O,X,O,O,X,X,X,O,X] — verified draw.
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

// ── utility: extract emoji codepoints from a string ─────────────────────────

function extractEmojiCodepoints(text: string): number[] {
  // Collect code points above 0x2500 (geometric shapes and beyond) which covers
  // all emoji and pictographic symbols.
  const cps: number[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp > 0x2500) cps.push(cp);
  }
  return cps;
}

/** True when the string contains at least one emoji/pictograph. */
function hasEmoji(text: string): boolean {
  return extractEmojiCodepoints(text).length > 0;
}

// ════════════════════════════════════════════════════════════════════════════
// Criterion 1: After game ends, result area shows ONLY a picture — no visible words.
// ════════════════════════════════════════════════════════════════════════════

test.describe('J-22 — picture-only result display', () => {

  /**
   * Criterion 1: no visible text words in the result area.
   *
   * We measure visibility the same way a sighted user does: an element is
   * "visible text" if it has a non-zero bounding box AND its computed colour is
   * not fully transparent AND it is not clipped to 0×0.
   *
   * Text nodes that are inside elements with clip-rect(0,0,0,0) or
   * width:1px height:1px are screen-reader-only and are NOT visible — they
   * satisfy the accessible-name criterion (criterion 3) without being visible
   * words.
   *
   * Strategy: for every child of the result element, check whether it renders
   * any visible characters (letters A-Z, a-z) with a non-zero bounding box.
   * Emoji characters are allowed; letters are not.
   */
  test('after any result the result area shows only a picture, no words [PRD-004-C5]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'criterion 1 – win: result area contains no visibly rendered word characters', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/01-win-no-text.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        await expect(resultEl).toBeVisible();

        // Check that the result element itself (or its visible children) contain no
        // rendered Latin letters. We walk all descendant text-containing nodes and
        // check their bounding boxes.
        const hasVisibleWords = await resultEl.evaluate((root: Element) => {
          // Returns true if the element renders visible Latin text
          function isVisiblyHiddenByClip(el: Element): boolean {
            const s = getComputedStyle(el);
            // clip: rect(0 0 0 0) pattern — common screen-reader-only technique
            if (s.clip && s.clip !== 'auto') {
              return true;
            }
            // Very small size combined with overflow:hidden
            const w = parseFloat(s.width);
            const h = parseFloat(s.height);
            if (w <= 1 && h <= 1 && s.overflow === 'hidden') {
              return true;
            }
            // position: absolute + tiny dimensions
            if (s.position === 'absolute' && w <= 1 && h <= 1) {
              return true;
            }
            return false;
          }

          // Gather all leaf text nodes inside root
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode();
          while (node) {
            const text = (node.textContent ?? '').trim();
            // Does the text contain any Latin letter?
            if (/[A-Za-z]/.test(text)) {
              const parent = node.parentElement;
              if (parent) {
                // Check if the parent (or any ancestor up to root) is visibly hidden
                let el: Element | null = parent;
                let hidden = false;
                while (el && el !== root.parentElement) {
                  if (isVisiblyHiddenByClip(el)) {
                    hidden = true;
                    break;
                  }
                  el = el.parentElement;
                }
                if (!hidden) {
                  // The text is potentially visible — verify by bounding box
                  const rect = parent.getBoundingClientRect();
                  if (rect.width > 0 && rect.height > 0) {
                    return true; // visible Latin text found
                  }
                }
              }
            }
            node = walker.nextNode();
          }
          return false;
        });

        expect(hasVisibleWords, 'Win result area must not contain visible word characters').toBe(false);
      } },
      { name: 'criterion 1 – loss: result area contains no visibly rendered word characters', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachBotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/02-loss-no-text.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        await expect(resultEl).toBeVisible();

        const hasVisibleWords = await resultEl.evaluate((root: Element) => {
          function isVisiblyHiddenByClip(el: Element): boolean {
            const s = getComputedStyle(el);
            if (s.clip && s.clip !== 'auto') return true;
            const w = parseFloat(s.width);
            const h = parseFloat(s.height);
            if (w <= 1 && h <= 1 && s.overflow === 'hidden') return true;
            if (s.position === 'absolute' && w <= 1 && h <= 1) return true;
            return false;
          }
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode();
          while (node) {
            const text = (node.textContent ?? '').trim();
            if (/[A-Za-z]/.test(text)) {
              const parent = node.parentElement;
              if (parent) {
                let el: Element | null = parent;
                let hidden = false;
                while (el && el !== root.parentElement) {
                  if (isVisiblyHiddenByClip(el)) { hidden = true; break; }
                  el = el.parentElement;
                }
                if (!hidden) {
                  const rect = parent.getBoundingClientRect();
                  if (rect.width > 0 && rect.height > 0) return true;
                }
              }
            }
            node = walker.nextNode();
          }
          return false;
        });

        expect(hasVisibleWords, 'Loss result area must not contain visible word characters').toBe(false);
      } },
      { name: 'criterion 1 – draw: result area contains no visibly rendered word characters', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/03-draw-no-text.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        await expect(resultEl).toBeVisible();

        const hasVisibleWords = await resultEl.evaluate((root: Element) => {
          function isVisiblyHiddenByClip(el: Element): boolean {
            const s = getComputedStyle(el);
            if (s.clip && s.clip !== 'auto') return true;
            const w = parseFloat(s.width);
            const h = parseFloat(s.height);
            if (w <= 1 && h <= 1 && s.overflow === 'hidden') return true;
            if (s.position === 'absolute' && w <= 1 && h <= 1) return true;
            return false;
          }
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode();
          while (node) {
            const text = (node.textContent ?? '').trim();
            if (/[A-Za-z]/.test(text)) {
              const parent = node.parentElement;
              if (parent) {
                let el: Element | null = parent;
                let hidden = false;
                while (el && el !== root.parentElement) {
                  if (isVisiblyHiddenByClip(el)) { hidden = true; break; }
                  el = el.parentElement;
                }
                if (!hidden) {
                  const rect = parent.getBoundingClientRect();
                  if (rect.width > 0 && rect.height > 0) return true;
                }
              }
            }
            node = walker.nextNode();
          }
          return false;
        });

        expect(hasVisibleWords, 'Draw result area must not contain visible word characters').toBe(false);
      } },
      { name: 'criterion 1 – win: result area shows a picture or icon (emoji/SVG/img)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/04-win-has-picture.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        const resultText = await resultEl.innerText();
        const resultHTML = await resultEl.innerHTML();

        const hasPicture = hasEmoji(resultText) || /<img|<svg/i.test(resultHTML);
        expect(hasPicture, 'Win result must contain a picture/icon').toBe(true);
      } },
      { name: 'criterion 1 – loss: result area shows a picture or icon', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachBotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/05-loss-has-picture.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        const resultText = await resultEl.innerText();
        const resultHTML = await resultEl.innerHTML();

        const hasPicture = hasEmoji(resultText) || /<img|<svg/i.test(resultHTML);
        expect(hasPicture, 'Loss result must contain a picture/icon').toBe(true);
      } },
      { name: 'criterion 1 – draw: result area shows a picture or icon', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/06-draw-has-picture.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        const resultText = await resultEl.innerText();
        const resultHTML = await resultEl.innerHTML();

        const hasPicture = hasEmoji(resultText) || /<img|<svg/i.test(resultHTML);
        expect(hasPicture, 'Draw result must contain a picture/icon').toBe(true);
      } },
      { name: 'criterion 1 – win: result picture is rendered with visible (non-zero) size', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/07-win-picture-size.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');

        // Check the whole result element has non-zero size
        const box = await resultEl.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);

        // If result contains an SVG or img, verify that too
        const html = await resultEl.innerHTML();
        if (/<svg/i.test(html)) {
          const svgBox = await resultEl.locator('svg').first().boundingBox();
          expect(svgBox).not.toBeNull();
          expect(svgBox!.width).toBeGreaterThan(0);
          expect(svgBox!.height).toBeGreaterThan(0);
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

  // ── Criterion 1 continued: result area must contain a picture ───────────────

  // ── Criterion 1: picture is visibly rendered (non-zero bounding box) ────────

  // ════════════════════════════════════════════════════════════════════════════
  // Criterion 2: Three distinct pictures — one per outcome
  // ════════════════════════════════════════════════════════════════════════════

  test('win, loss and draw each have their own picture [PRD-004-C6]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'criterion 2 – win and loss show different pictures', run: async (page) => {
        await page.setViewportSize(VIEWPORT);

        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/08-win-picture.png`, fullPage: true });
        const winText = await page.locator('[data-testid="result-announcement"]').innerText();
        const winHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();
        const winCPs = extractEmojiCodepoints(winText);
        // If no emoji, record first 80 chars of HTML as the signature
        const winSignature = winCPs.length > 0 ? String(winCPs[0]) : winHTML.substring(0, 80);

        await reachBotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/09-loss-picture.png`, fullPage: true });
        const lossText = await page.locator('[data-testid="result-announcement"]').innerText();
        const lossHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();
        const lossCPs = extractEmojiCodepoints(lossText);
        const lossSignature = lossCPs.length > 0 ? String(lossCPs[0]) : lossHTML.substring(0, 80);

        expect(winSignature).not.toBe(lossSignature);
      } },
      { name: 'criterion 2 – draw shows a different picture from win', run: async (page) => {
        await page.setViewportSize(VIEWPORT);

        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/10-draw-picture.png`, fullPage: true });
        const drawText = await page.locator('[data-testid="result-announcement"]').innerText();
        const drawHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();
        const drawCPs = extractEmojiCodepoints(drawText);
        const drawSignature = drawCPs.length > 0 ? String(drawCPs[0]) : drawHTML.substring(0, 80);

        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/11-win-picture-2.png`, fullPage: true });
        const winText = await page.locator('[data-testid="result-announcement"]').innerText();
        const winHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();
        const winCPs = extractEmojiCodepoints(winText);
        const winSignature = winCPs.length > 0 ? String(winCPs[0]) : winHTML.substring(0, 80);

        expect(drawSignature).not.toBe(winSignature);
      } },
      { name: 'criterion 2 – draw shows a different picture from loss', run: async (page) => {
        await page.setViewportSize(VIEWPORT);

        await reachDraw(page);
        const drawText = await page.locator('[data-testid="result-announcement"]').innerText();
        const drawHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();
        const drawCPs = extractEmojiCodepoints(drawText);
        const drawSignature = drawCPs.length > 0 ? String(drawCPs[0]) : drawHTML.substring(0, 80);

        await reachBotWin(page);
        const lossText = await page.locator('[data-testid="result-announcement"]').innerText();
        const lossHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();
        const lossCPs = extractEmojiCodepoints(lossText);
        const lossSignature = lossCPs.length > 0 ? String(lossCPs[0]) : lossHTML.substring(0, 80);

        expect(drawSignature).not.toBe(lossSignature);
      } },
      { name: 'criterion 2 – all three outcomes have distinct pictures (all different)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);

        // Collect leading emoji codepoint (the main picture) for each outcome
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/12-all-three-a.png`, fullPage: true });
        const winCPs = extractEmojiCodepoints(
          await page.locator('[data-testid="result-announcement"]').innerText()
        );

        await reachBotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/13-all-three-b.png`, fullPage: true });
        const lossCPs = extractEmojiCodepoints(
          await page.locator('[data-testid="result-announcement"]').innerText()
        );

        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/14-all-three-c.png`, fullPage: true });
        const drawCPs = extractEmojiCodepoints(
          await page.locator('[data-testid="result-announcement"]').innerText()
        );

        // Each outcome must have at least one emoji
        expect(winCPs.length, 'Win must have at least one emoji/pictograph').toBeGreaterThan(0);
        expect(lossCPs.length, 'Loss must have at least one emoji/pictograph').toBeGreaterThan(0);
        expect(drawCPs.length, 'Draw must have at least one emoji/pictograph').toBeGreaterThan(0);

        // All three leading emojis must be distinct
        expect(winCPs[0]).not.toBe(lossCPs[0]);
        expect(winCPs[0]).not.toBe(drawCPs[0]);
        expect(lossCPs[0]).not.toBe(drawCPs[0]);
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

  // ════════════════════════════════════════════════════════════════════════════
  // Criterion 3: Accessible name contains descriptive text for screen readers
  // ════════════════════════════════════════════════════════════════════════════

  test('the result picture keeps an accessible name with descriptive text [PRD-004-C7]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'criterion 3 – win: result element has an accessible name with descriptive text', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/15-win-a11y.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        await expect(resultEl).toBeVisible();

        // The accessible name may come from:
        //   (a) aria-label attribute on the result element itself
        //   (b) aria-labelledby pointing to a labelling element
        //   (c) a visually-hidden child span (clip technique)
        //   (d) alt text on an img
        // We collect the accessible name and verify it contains letters (descriptive text).
        const accessibleName = await resultEl.evaluate((el: Element) => {
          // 1. Direct aria-label
          const ariaLabel = el.getAttribute('aria-label');
          if (ariaLabel && /[A-Za-z]/.test(ariaLabel)) return ariaLabel;

          // 2. aria-labelledby
          const labelledBy = el.getAttribute('aria-labelledby');
          if (labelledBy) {
            const labelEl = document.getElementById(labelledBy);
            if (labelEl && /[A-Za-z]/.test(labelEl.textContent ?? '')) {
              return labelEl.textContent ?? '';
            }
          }

          // 3. Visually-hidden child (clip, sr-only, etc.)
          function isVisuallyHidden(e: Element): boolean {
            const s = getComputedStyle(e);
            if (s.clip && s.clip !== 'auto') return true;
            const w = parseFloat(s.width);
            const h = parseFloat(s.height);
            if (w <= 1 && h <= 1 && s.overflow === 'hidden') return true;
            if (s.position === 'absolute' && w <= 1 && h <= 1) return true;
            return false;
          }
          const all = el.querySelectorAll('*');
          for (const child of all) {
            if (isVisuallyHidden(child) && /[A-Za-z]/.test(child.textContent ?? '')) {
              return child.textContent ?? '';
            }
          }

          // 4. alt text on img
          const imgs = el.querySelectorAll('img[alt]');
          for (const img of imgs) {
            const alt = (img as HTMLImageElement).alt;
            if (/[A-Za-z]/.test(alt)) return alt;
          }

          return '';
        });

        expect(
          accessibleName.length,
          'Win result must have an accessible name with descriptive text'
        ).toBeGreaterThan(0);
        expect(/[A-Za-z]/.test(accessibleName)).toBe(true);
      } },
      { name: 'criterion 3 – loss: result element has an accessible name with descriptive text', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachBotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/16-loss-a11y.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');

        const accessibleName = await resultEl.evaluate((el: Element) => {
          const ariaLabel = el.getAttribute('aria-label');
          if (ariaLabel && /[A-Za-z]/.test(ariaLabel)) return ariaLabel;
          const labelledBy = el.getAttribute('aria-labelledby');
          if (labelledBy) {
            const labelEl = document.getElementById(labelledBy);
            if (labelEl && /[A-Za-z]/.test(labelEl.textContent ?? '')) return labelEl.textContent ?? '';
          }
          function isVisuallyHidden(e: Element): boolean {
            const s = getComputedStyle(e);
            if (s.clip && s.clip !== 'auto') return true;
            const w = parseFloat(s.width);
            const h = parseFloat(s.height);
            if (w <= 1 && h <= 1 && s.overflow === 'hidden') return true;
            if (s.position === 'absolute' && w <= 1 && h <= 1) return true;
            return false;
          }
          const all = el.querySelectorAll('*');
          for (const child of all) {
            if (isVisuallyHidden(child) && /[A-Za-z]/.test(child.textContent ?? '')) {
              return child.textContent ?? '';
            }
          }
          const imgs = el.querySelectorAll('img[alt]');
          for (const img of imgs) {
            const alt = (img as HTMLImageElement).alt;
            if (/[A-Za-z]/.test(alt)) return alt;
          }
          return '';
        });

        expect(
          accessibleName.length,
          'Loss result must have an accessible name with descriptive text'
        ).toBeGreaterThan(0);
        expect(/[A-Za-z]/.test(accessibleName)).toBe(true);
      } },
      { name: 'criterion 3 – draw: result element has an accessible name with descriptive text', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/17-draw-a11y.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');

        const accessibleName = await resultEl.evaluate((el: Element) => {
          const ariaLabel = el.getAttribute('aria-label');
          if (ariaLabel && /[A-Za-z]/.test(ariaLabel)) return ariaLabel;
          const labelledBy = el.getAttribute('aria-labelledby');
          if (labelledBy) {
            const labelEl = document.getElementById(labelledBy);
            if (labelEl && /[A-Za-z]/.test(labelEl.textContent ?? '')) return labelEl.textContent ?? '';
          }
          function isVisuallyHidden(e: Element): boolean {
            const s = getComputedStyle(e);
            if (s.clip && s.clip !== 'auto') return true;
            const w = parseFloat(s.width);
            const h = parseFloat(s.height);
            if (w <= 1 && h <= 1 && s.overflow === 'hidden') return true;
            if (s.position === 'absolute' && w <= 1 && h <= 1) return true;
            return false;
          }
          const all = el.querySelectorAll('*');
          for (const child of all) {
            if (isVisuallyHidden(child) && /[A-Za-z]/.test(child.textContent ?? '')) {
              return child.textContent ?? '';
            }
          }
          const imgs = el.querySelectorAll('img[alt]');
          for (const img of imgs) {
            const alt = (img as HTMLImageElement).alt;
            if (/[A-Za-z]/.test(alt)) return alt;
          }
          return '';
        });

        expect(
          accessibleName.length,
          'Draw result must have an accessible name with descriptive text'
        ).toBeGreaterThan(0);
        expect(/[A-Za-z]/.test(accessibleName)).toBe(true);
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

  // ════════════════════════════════════════════════════════════════════════════
  // Criterion 4: The visible result picture changes correctly for all three outcomes
  // ════════════════════════════════════════════════════════════════════════════

  test('the result picture follows the outcome, game after game [PRD-004-C8]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'criterion 4 – result picture is set for win outcome (data-result="win")', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/18-win-data-result.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        await expect(resultEl).toHaveAttribute('data-result', 'win');
        await expect(resultEl).toBeVisible();

        // The picture must actually be present (non-empty inner content)
        const innerContent = await resultEl.innerHTML();
        expect(innerContent.trim().length).toBeGreaterThan(0);
      } },
      { name: 'criterion 4 – result picture is set for loss outcome (data-result="loss")', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachBotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/19-loss-data-result.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        await expect(resultEl).toHaveAttribute('data-result', 'loss');
        await expect(resultEl).toBeVisible();

        const innerContent = await resultEl.innerHTML();
        expect(innerContent.trim().length).toBeGreaterThan(0);
      } },
      { name: 'criterion 4 – result picture is set for draw outcome (data-result="draw")', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/20-draw-data-result.png`, fullPage: true });

        const resultEl = page.locator('[data-testid="result-announcement"]');
        await expect(resultEl).toHaveAttribute('data-result', 'draw');
        await expect(resultEl).toBeVisible();

        const innerContent = await resultEl.innerHTML();
        expect(innerContent.trim().length).toBeGreaterThan(0);
      } },
      { name: 'criterion 4 – result picture changes when a new game is played and results in a different outcome', run: async (page) => {
        await page.setViewportSize(VIEWPORT);

        // First game: player wins
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/21-change-before.png`, fullPage: true });
        const winCPs = extractEmojiCodepoints(
          await page.locator('[data-testid="result-announcement"]').innerText()
        );

        // Press new-game and play for a loss
        // We need to reload (addInitScript only works before goto)
        await reachBotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/22-change-after.png`, fullPage: true });
        const lossCPs = extractEmojiCodepoints(
          await page.locator('[data-testid="result-announcement"]').innerText()
        );

        // The displayed picture must have changed
        expect(winCPs[0]).not.toBe(lossCPs[0]);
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

  // ════════════════════════════════════════════════════════════════════════════
  // Criterion 5: Pictures differ by shape/symbol, not by colour alone
  // ════════════════════════════════════════════════════════════════════════════

  test('the three result pictures differ by shape or symbol, not colour alone [PRD-004-C9]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'criterion 5 – the three result pictures differ by emoji codepoint (shape/symbol distinction)', run: async (page) => {
        await page.setViewportSize(VIEWPORT);

        // Collect the first emoji codepoint shown for each outcome
        await reachPlayerWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/23-shape-win.png`, fullPage: true });
        const winCPs = extractEmojiCodepoints(
          await page.locator('[data-testid="result-announcement"]').innerText()
        );
        expect(winCPs.length, 'Win must show at least one pictograph').toBeGreaterThan(0);

        await reachBotWin(page);
        await page.screenshot({ path: `${SCREENSHOTS}/24-shape-loss.png`, fullPage: true });
        const lossCPs = extractEmojiCodepoints(
          await page.locator('[data-testid="result-announcement"]').innerText()
        );
        expect(lossCPs.length, 'Loss must show at least one pictograph').toBeGreaterThan(0);

        await reachDraw(page);
        await page.screenshot({ path: `${SCREENSHOTS}/25-shape-draw.png`, fullPage: true });
        const drawCPs = extractEmojiCodepoints(
          await page.locator('[data-testid="result-announcement"]').innerText()
        );
        expect(drawCPs.length, 'Draw must show at least one pictograph').toBeGreaterThan(0);

        // All three leading codepoints must be mutually distinct —
        // a child who cannot distinguish red from blue can still tell the outcomes apart
        // because the shapes themselves (trophy vs robot vs handshake) differ.
        expect(winCPs[0], 'Win and loss icons share the same codepoint — they differ only in colour').not.toBe(lossCPs[0]);
        expect(winCPs[0], 'Win and draw icons share the same codepoint — they differ only in colour').not.toBe(drawCPs[0]);
        expect(lossCPs[0], 'Loss and draw icons share the same codepoint — they differ only in colour').not.toBe(drawCPs[0]);
      } },
      { name: 'criterion 5 – if SVG icons are used, they differ in structure between win, loss, and draw', run: async (page) => {
        await page.setViewportSize(VIEWPORT);

        await reachPlayerWin(page);
        const winHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();

        await reachBotWin(page);
        const lossHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();

        await reachDraw(page);
        const drawHTML = await page.locator('[data-testid="result-announcement"]').innerHTML();

        // All three HTMLs must differ — a colourblind user can tell them apart because
        // the structure (or emoji character) is different, not just CSS colour values.
        expect(winHTML).not.toBe(lossHTML);
        expect(winHTML).not.toBe(drawHTML);
        expect(lossHTML).not.toBe(drawHTML);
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

  // ════════════════════════════════════════════════════════════════════════════
  // Criterion 5 continued: screenshot of all three for the owner to verify shapes
  // ════════════════════════════════════════════════════════════════════════════

  test('owner review – screenshots of all three result states side by side', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);

    await reachPlayerWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/26-review-win.png`, fullPage: true });

    await reachBotWin(page);
    await page.screenshot({ path: `${SCREENSHOTS}/27-review-loss.png`, fullPage: true });

    await reachDraw(page);
    await page.screenshot({ path: `${SCREENSHOTS}/28-review-draw.png`, fullPage: true });

    expect(true).toBe(true); // always passes; exists for the owner to review
  });

});
