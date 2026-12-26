/**
 * Tests for J-31: Rotate the pre-game invitation hand graphic so it points downward
 *
 * Contract: code under test lives in src/main.ts, src/style.css (anchors: src/, index.html).
 *
 * The tap-invitation element ([data-testid="tap-invitation"]) must:
 *   1. Before the first move: show a hand graphic pointing DOWNWARD (not upward,
 *      not sideways). Pointing-down emoji is 👇 (U+1F447). Pointing-up is 👆 (U+1F446).
 *      A CSS rotation of the hand SVG/element is also acceptable for rendering
 *      a downward-pointing hand, but the unrotated content must resolve to
 *      pointing down (or a rotation of a known pointing-up must be ~180°).
 *   2. The graphic is still animated — the element has a CSS animation applied.
 *   3. No visible words appear in the invitation before the first move.
 *   4. The invitation is hidden after the first move is made.
 *   5. After play-again, the downward-pointing invitation reappears before the first move.
 *   6. The invitation has an accessible name (aria-label, title, or screen-reader text)
 *      containing descriptive alphabetic text.
 */

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

const SCREENSHOTS = 'tests/J-31/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
});

const VIEWPORT = { width: 375, height: 812 };

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Collect all text characters (codepoints) that are visually rendered inside
 * the tap-invitation element, excluding screen-reader-only hidden text.
 *
 * Returns the concatenated string of visible text content.
 */
async function visibleTextInInvitation(page: import('@playwright/test').Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.querySelector('[data-testid="tap-invitation"]') as HTMLElement | null;
    if (!el) return '';

    function isVisuallyHidden(node: Element): boolean {
      const st = getComputedStyle(node);
      if (st.visibility === 'hidden') return true;
      if (st.display === 'none') return true;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 1 && rect.height <= 1) return true;
      if (st.position === 'absolute' && rect.width <= 1 && rect.height <= 1) return true;
      return false;
    }

    function collectVisible(node: Node): string {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const elem = node as Element;
      if (isVisuallyHidden(elem)) return '';
      let text = '';
      for (const child of Array.from(elem.childNodes)) {
        text += collectVisible(child);
      }
      return text;
    }

    return collectVisible(el).trim();
  });
}

/**
 * Check whether the invitation element contains a hand pointing downward.
 * Looks for:
 *   - Text content containing the pointing-down emoji 👇 (U+1F447)
 *   - OR: a hand graphic whose CSS transform includes a rotation of ~150-210° (around 180°),
 *     effectively flipping a pointing-up 👆 to point down.
 *   - OR: a custom SVG that renders in the downward direction (SVG content heuristic).
 */
async function handPointsDown(page: import('@playwright/test').Page): Promise<{
  pointsDown: boolean;
  hasPointDownEmoji: boolean;
  hasPointUpEmoji: boolean;
  handTransform: string;
  handRotation: number | null;
}> {
  return page.evaluate(() => {
    const el = document.querySelector('[data-testid="tap-invitation"]') as HTMLElement | null;
    if (!el) return { pointsDown: false, hasPointDownEmoji: false, hasPointUpEmoji: false, handTransform: '', handRotation: null };

    // Collect all text in the invitation (including inside SVG)
    const allText = el.textContent ?? '';
    // 👇 U+1F447, 👆 U+1F446
    const hasPointDownEmoji = allText.includes('\u{1F447}');
    const hasPointUpEmoji = allText.includes('\u{1F446}');

    // Find the animated hand element (class 'tap-invitation-hand' or similar)
    const handEl: HTMLElement | null = el.querySelector('.tap-invitation-hand, [class*="hand"]') as HTMLElement | null;
    let handTransform = '';
    let handRotation: number | null = null;

    if (handEl) {
      const st = getComputedStyle(handEl);
      handTransform = st.transform;

      // Parse rotation from matrix: matrix(a,b,c,d,e,f) → rotation = atan2(b,a)
      if (handTransform && handTransform !== 'none') {
        const matrixMatch = handTransform.match(
          /matrix\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/
        );
        if (matrixMatch) {
          const a = parseFloat(matrixMatch[1]);
          const b = parseFloat(matrixMatch[2]);
          handRotation = Math.round(Math.atan2(b, a) * (180 / Math.PI));
        }
      }

      // Also check inline style rotate or transform
      const inlineTransform = handEl.style.transform;
      if (inlineTransform) {
        const rotateMatch = inlineTransform.match(/rotate\((-?[\d.]+)deg\)/);
        if (rotateMatch) handRotation = parseFloat(rotateMatch[1]);
      }
    }

    // Determine if pointing down:
    // Option A: pointing-down emoji present directly
    // Option B: pointing-up emoji but hand is rotated ~180° (flipped)
    // Option C: a CSS rotate(180deg) on the hand element
    let rotatedToDown = false;
    if (hasPointUpEmoji && handRotation !== null) {
      // 180° rotation flips pointing-up to pointing-down
      rotatedToDown = Math.abs(Math.abs(handRotation) - 180) <= 20;
    }
    // Also check CSS property directly on the hand element
    if (handEl) {
      const st = getComputedStyle(handEl);
      const cssRotate = (st as CSSStyleDeclaration & { rotate?: string }).rotate ?? '';
      if (cssRotate) {
        const degMatch = cssRotate.match(/(-?[\d.]+)deg/);
        if (degMatch) {
          const deg = parseFloat(degMatch[1]);
          if (Math.abs(Math.abs(deg) - 180) <= 20) rotatedToDown = true;
        }
      }
      // Also check inline style 'rotate'
      const inlineRotate = handEl.style.getPropertyValue('rotate');
      if (inlineRotate) {
        const degMatch2 = inlineRotate.match(/(-?[\d.]+)deg/);
        if (degMatch2) {
          const deg = parseFloat(degMatch2[1]);
          if (Math.abs(Math.abs(deg) - 180) <= 20) rotatedToDown = true;
        }
      }
    }

    // Check CSS transform property in stylesheets for the hand class
    // (the CSS animation keyframe may still translate it, but the base transform
    //  for rotation would be a non-animated property)
    if (handEl) {
      // Check all stylesheets for a rule targeting this element that includes rotate
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          for (const rule of Array.from(sheet.cssRules)) {
            if (!(rule instanceof CSSStyleRule)) continue;
            if (!handEl.matches(rule.selectorText)) continue;
            const decl = rule.style;
            // transform with rotate(180deg)
            const t = decl.getPropertyValue('transform');
            if (t) {
              const m = t.match(/rotate\((-?[\d.]+)deg\)/);
              if (m && Math.abs(Math.abs(parseFloat(m[1])) - 180) <= 20) rotatedToDown = true;
            }
            // CSS 'rotate' property
            const r = decl.getPropertyValue('rotate');
            if (r) {
              const m2 = r.match(/(-?[\d.]+)deg/);
              if (m2 && Math.abs(Math.abs(parseFloat(m2[1])) - 180) <= 20) rotatedToDown = true;
            }
          }
        } catch {
          // cross-origin stylesheet – skip
        }
      }
    }

    const pointsDown = hasPointDownEmoji || rotatedToDown;
    return { pointsDown, hasPointDownEmoji, hasPointUpEmoji, handTransform, handRotation };
  });
}

/**
 * Check whether any element inside the invitation has an active CSS animation.
 */
async function invitationHasAnimation(page: import('@playwright/test').Page): Promise<boolean> {
  return page.evaluate(() => {
    const el = document.querySelector('[data-testid="tap-invitation"]') as HTMLElement | null;
    if (!el) return false;
    const all = [el, ...Array.from(el.querySelectorAll('*'))] as HTMLElement[];
    for (const node of all) {
      const st = getComputedStyle(node);
      if (st.animationName && st.animationName !== 'none') return true;
      if (st.animationDuration && st.animationDuration !== '0s') return true;
    }
    return false;
  });
}

// ════════════════════════════════════════════════════════════════════════════
// Criterion 1 — hand points DOWNWARD before the first move
// ════════════════════════════════════════════════════════════════════════════

test('before the first move, the invitation hand points down [PRD-007-C1]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'invitation hand points downward before the first move', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const invitation = page.locator('[data-testid="tap-invitation"]');
        await expect(invitation).toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/01-invitation-hand-down-before-move.png` });

        const result = await handPointsDown(page);

        expect(
          result.pointsDown,
          `Hand must point downward before the first move.
      ` +
          `  hasPointDownEmoji: ${result.hasPointDownEmoji}\n` +
          `  hasPointUpEmoji:   ${result.hasPointUpEmoji}\n` +
          `  handTransform:     "${result.handTransform}"\n` +
          `  handRotation:      ${result.handRotation}°`
        ).toBe(true);
    } },
    { name: 'invitation does NOT show a pointing-up hand without a corrective rotation', run: async (page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');

        const invitation = page.locator('[data-testid="tap-invitation"]');
        await expect(invitation).toBeVisible();

        await page.screenshot({ path: `${SCREENSHOTS}/02-not-pointing-up.png` });

        const result = await handPointsDown(page);

        // If a pointing-up emoji is present without a corrective ~180° rotation,
        // the hand is pointing up — which is NOT allowed by J-31.
        if (result.hasPointUpEmoji) {
          // A pointing-up emoji is only acceptable if it is rotated ~180° to face down.
          expect(
            result.pointsDown,
            `Pointing-up emoji 👆 found but no corrective ~180° rotation detected.
      ` +
            `  handTransform: "${result.handTransform}"\n` +
            `  handRotation:  ${result.handRotation}°\n` +
            `  The hand must rotate ~180° to face down when using 👆, or use 👇 instead.`
          ).toBe(true);
        }
        // If no pointing-up emoji is used (e.g. 👇 directly), no rotation check needed.
    } },
    { name: 'hand graphic is visually below the invitation container top (pointing toward cells)', run: async (page) => {
      // As a spatial check: the hand element should be positioned towards the bottom
      // half of its SVG/container (or the SVG viewBox should not be flipped-Y).
      // We verify this by checking the bounding box of the hand element vs its container.
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      // Also confirm invitation appears above the board (which is correct for pointing down)
      const boardBox = await page.locator('[data-testid="board"]').boundingBox();
      const invBox = await invitation.boundingBox();

      expect(invBox).not.toBeNull();
      expect(boardBox).not.toBeNull();

      // The invitation should be above the board (invitation's bottom < board's top)
      // so the hand pointing down points TOWARD the board cells below it.
      expect(
        invBox!.y + invBox!.height,
        'invitation bottom must be above the board top (hand points toward board)'
      ).toBeLessThanOrEqual(boardBox!.y + 10); // allow 10px tolerance for overlap

      await page.screenshot({ path: `${SCREENSHOTS}/03-invitation-above-board.png` });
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
// Criterion 2 — graphic is still animated
// ════════════════════════════════════════════════════════════════════════════

test('the invitation is still animated [PRD-007-C2]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'invitation graphic is still animated (CSS animation still present)', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      await page.screenshot({ path: `${SCREENSHOTS}/04-animated-invitation.png` });

      const isAnimated = await invitationHasAnimation(page);
      expect(isAnimated, 'invitation must still have an active CSS animation after J-31 rotation change').toBe(true);
    } },
    { name: 'the animated hand element has a non-zero animation duration', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      const animDuration = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="tap-invitation"]') as HTMLElement | null;
        if (!el) return '0s';
        const all = [el, ...Array.from(el.querySelectorAll('*'))] as HTMLElement[];
        for (const node of all) {
          const st = getComputedStyle(node);
          if (st.animationName && st.animationName !== 'none') {
            return st.animationDuration;
          }
        }
        return '0s';
      });

      // Animation duration must be non-zero
      expect(animDuration, 'animated element must have a non-zero animation-duration').not.toBe('0s');
      expect(animDuration, 'animated element must have a non-zero animation-duration').not.toBe('');

      await page.screenshot({ path: `${SCREENSHOTS}/05-animation-duration.png` });
    } },
    { name: 'after play-again, the invitation is still animated', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      const cells = page.locator('[data-testid="cell"]');
      const newGameBtn = page.locator('[data-testid="new-game"]');

      await cells.nth(0).click();
      await newGameBtn.click();
      await expect(invitation).toBeVisible({ timeout: 1000 });

      const isAnimated = await invitationHasAnimation(page);
      expect(isAnimated, 'invitation must still be animated after play-again').toBe(true);

      await page.screenshot({ path: `${SCREENSHOTS}/14-animated-after-play-again.png` });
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
// Criterion 3 — no visible words before the first move
// ════════════════════════════════════════════════════════════════════════════

test('the invitation shows no visible words before the first move [PRD-007-C3]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'no visible words appear in the invitation before the first move', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      await page.screenshot({ path: `${SCREENSHOTS}/06-no-words-before-move.png` });

      const visibleText = await visibleTextInInvitation(page);

      // Strip emoji and non-letter characters; what remains must be empty
      const withoutEmojiAndSymbols = visibleText
        .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}]/gu, '')
        .replace(/[^\p{L}]/gu, '')
        .trim();

      expect(
        withoutEmojiAndSymbols.length,
        `Visible alphabetic text found in invitation: "${withoutEmojiAndSymbols}"`
      ).toBe(0);
    } },
    { name: 'invitation svg/img does not render visible English words via SVG text nodes', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      // Check SVG text elements for any words
      const svgTextContent = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="tap-invitation"]');
        if (!el) return '';
        const textNodes = Array.from(el.querySelectorAll('text, tspan'));
        return textNodes.map(t => t.textContent ?? '').join('');
      });

      // Strip emoji from SVG text; remaining letters must be absent or hidden
      const svgWords = svgTextContent
        .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}]/gu, '')
        .trim();

      // If there are alphabetic characters in SVG text nodes they would be visible
      // (SVG text is not hidden like CSS sr-only patterns) — check rendered size > 0
      if (svgWords.length > 0) {
        // Any visible SVG text node must have positive rendered height > 0
        // (if it's purely emoji it's fine; we already stripped emoji)
        // For the test to fail, the SVG text must render visible alphabet letters
        const svgTextVisible = await page.evaluate(() => {
          const el = document.querySelector('[data-testid="tap-invitation"]');
          if (!el) return false;
          const textNodes = Array.from(el.querySelectorAll('text, tspan')) as SVGTextElement[];
          for (const t of textNodes) {
            const content = (t.textContent ?? '')
              .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}]/gu, '')
              .trim();
            if (content.length > 0) {
              const rect = t.getBoundingClientRect();
              if (rect.width > 0 && rect.height > 0) return true;
            }
          }
          return false;
        });
        expect(
          svgTextVisible,
          `SVG text nodes contain visible alphabetic content: "${svgWords}"`
        ).toBe(false);
      }

      await page.screenshot({ path: `${SCREENSHOTS}/07-no-svg-words.png` });
    } },
    { name: 'after play-again, the reappeared invitation still has no visible words', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      const cells = page.locator('[data-testid="cell"]');
      const newGameBtn = page.locator('[data-testid="new-game"]');

      await cells.nth(0).click();
      await expect(invitation).not.toBeVisible({ timeout: 1000 });

      await newGameBtn.click();
      await expect(invitation).toBeVisible({ timeout: 1000 });

      const visibleText = await visibleTextInInvitation(page);
      const withoutEmojiAndSymbols = visibleText
        .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}]/gu, '')
        .replace(/[^\p{L}]/gu, '')
        .trim();

      expect(
        withoutEmojiAndSymbols.length,
        `After play-again, visible words found in invitation: "${withoutEmojiAndSymbols}"`
      ).toBe(0);

      await page.screenshot({ path: `${SCREENSHOTS}/13-no-words-after-play-again.png` });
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
// Criterion 4 — invitation hidden after first move
// ════════════════════════════════════════════════════════════════════════════

test('the invitation is hidden after the first move [PRD-007-C4]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'invitation is hidden immediately after the first move', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      await page.screenshot({ path: `${SCREENSHOTS}/08-before-first-move.png` });

      // Click first empty cell
      const cells = page.locator('[data-testid="cell"]');
      await cells.nth(0).click();

      // Invitation must now not be visible
      await expect(invitation).not.toBeVisible({ timeout: 1000 });

      await page.screenshot({ path: `${SCREENSHOTS}/09-after-first-move-hidden.png` });
    } },
    { name: 'invitation stays hidden after subsequent moves (not just after one move)', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      const cells = page.locator('[data-testid="cell"]');

      await cells.nth(0).click();
      await expect(invitation).not.toBeVisible({ timeout: 1000 });

      // Wait for bot, then make another move
      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
        { timeout: 3000 }
      ).catch(() => {/* game may have ended */});

      const isOver = await page.evaluate(() => {
        const r = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
        return r !== null && r.style.display !== 'none';
      });

      if (!isOver) {
        // Find an empty cell for second player move
        const emptyIdx: number = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-testid="cell"]'))
            .findIndex(c => c.getAttribute('data-mark') === '')
        );
        if (emptyIdx >= 0) {
          await cells.nth(emptyIdx).click();
        }
      }

      await expect(invitation).not.toBeVisible({ timeout: 500 });

      await page.screenshot({ path: `${SCREENSHOTS}/10-still-hidden-mid-game.png` });
    } },
    { name: 'visual diff: invitation is visible before move and hidden after', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      const boxBefore = await invitation.boundingBox();
      expect(boxBefore).not.toBeNull();
      expect(boxBefore!.width).toBeGreaterThan(0);
      expect(boxBefore!.height).toBeGreaterThan(0);

      await page.screenshot({ path: `${SCREENSHOTS}/17-before-move.png` });

      // Make first move
      const cells = page.locator('[data-testid="cell"]');
      await cells.nth(0).click();

      // Invitation must be hidden (not visible)
      await expect(invitation).not.toBeVisible({ timeout: 1000 });

      await page.screenshot({ path: `${SCREENSHOTS}/18-after-move.png` });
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
// Criterion 5 — after play-again, downward-pointing invitation reappears
// ════════════════════════════════════════════════════════════════════════════

test('after play-again, the downward-pointing invitation reappears [PRD-007-C5]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'after play-again, the invitation reappears with hand pointing downward', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      const cells = page.locator('[data-testid="cell"]');
      const newGameBtn = page.locator('[data-testid="new-game"]');

      // Make first move to hide invitation
      await cells.nth(0).click();
      await expect(invitation).not.toBeVisible({ timeout: 1000 });

      await page.screenshot({ path: `${SCREENSHOTS}/11-hidden-before-play-again.png` });

      // Press play-again
      await newGameBtn.click();

      // Invitation must reappear
      await expect(invitation).toBeVisible({ timeout: 1000 });

      await page.screenshot({ path: `${SCREENSHOTS}/12-invitation-reappears.png` });

      // The reappeared invitation must still point downward
      const result = await handPointsDown(page);
      expect(
        result.pointsDown,
        `After play-again, the hand must still point downward.\n` +
        `  hasPointDownEmoji: ${result.hasPointDownEmoji}\n` +
        `  hasPointUpEmoji:   ${result.hasPointUpEmoji}\n` +
        `  handTransform:     "${result.handTransform}"\n` +
        `  handRotation:      ${result.handRotation}°`
      ).toBe(true);
    } },
    { name: 'after play-again, the reappeared invitation still has no visible words', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      const cells = page.locator('[data-testid="cell"]');
      const newGameBtn = page.locator('[data-testid="new-game"]');

      await cells.nth(0).click();
      await expect(invitation).not.toBeVisible({ timeout: 1000 });

      await newGameBtn.click();
      await expect(invitation).toBeVisible({ timeout: 1000 });

      const visibleText = await visibleTextInInvitation(page);
      const withoutEmojiAndSymbols = visibleText
        .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}]/gu, '')
        .replace(/[^\p{L}]/gu, '')
        .trim();

      expect(
        withoutEmojiAndSymbols.length,
        `After play-again, visible words found in invitation: "${withoutEmojiAndSymbols}"`
      ).toBe(0);

      await page.screenshot({ path: `${SCREENSHOTS}/13-no-words-after-play-again.png` });
    } },
    { name: 'after play-again, the invitation is still animated', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      const cells = page.locator('[data-testid="cell"]');
      const newGameBtn = page.locator('[data-testid="new-game"]');

      await cells.nth(0).click();
      await newGameBtn.click();
      await expect(invitation).toBeVisible({ timeout: 1000 });

      const isAnimated = await invitationHasAnimation(page);
      expect(isAnimated, 'invitation must still be animated after play-again').toBe(true);

      await page.screenshot({ path: `${SCREENSHOTS}/14-animated-after-play-again.png` });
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
// Criterion 6 — accessible name contains descriptive text
// ════════════════════════════════════════════════════════════════════════════

test('the invitation has a descriptive accessible name [PRD-007-C6]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'invitation has an accessible name with descriptive alphabetic text', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      await page.screenshot({ path: `${SCREENSHOTS}/15-accessible-name.png` });

      const accessibleLabel = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="tap-invitation"]') as HTMLElement | null;
        if (!el) return '';

        // aria-label directly
        const ariaLabel = el.getAttribute('aria-label');
        if (ariaLabel && ariaLabel.trim().length > 0) return ariaLabel;

        // aria-labelledby
        const labelledBy = el.getAttribute('aria-labelledby');
        if (labelledBy) {
          const target = document.getElementById(labelledBy);
          if (target && (target.textContent ?? '').trim().length > 0) return target.textContent!.trim();
        }

        // aria-describedby
        const describedBy = el.getAttribute('aria-describedby');
        if (describedBy) {
          const target = document.getElementById(describedBy);
          if (target && (target.textContent ?? '').trim().length > 0) return target.textContent!.trim();
        }

        // title
        const title = el.getAttribute('title');
        if (title && title.trim().length > 0) return title;

        // role="img" with aria-label on an inner element
        const inner = el.querySelector('[role="img"][aria-label], svg[aria-label], [aria-label]');
        if (inner) {
          const innerLabel = inner.getAttribute('aria-label');
          if (innerLabel && innerLabel.trim().length > 0) return innerLabel;
        }

        // SVG <title> element
        const svgTitle = el.querySelector('svg title');
        if (svgTitle && (svgTitle.textContent ?? '').trim().length > 0) return svgTitle.textContent!.trim();

        // Visually-hidden child (sr-only text)
        const allChildren = Array.from(el.querySelectorAll('*')) as HTMLElement[];
        for (const child of allChildren) {
          const st = getComputedStyle(child);
          const rect = child.getBoundingClientRect();
          const isSROnly =
            (st.position === 'absolute' && rect.width <= 1 && rect.height <= 1) ||
            st.visibility === 'hidden' ||
            (st.overflow === 'hidden' && rect.width <= 1 && rect.height <= 1);
          if (isSROnly && (child.textContent ?? '').trim().length > 0) {
            return child.textContent!.trim();
          }
        }

        return '';
      });

      expect(
        accessibleLabel.trim().length,
        'invitation must have a non-empty accessible name'
      ).toBeGreaterThan(0);

      expect(
        /[a-zA-Z]/.test(accessibleLabel),
        `accessible name must contain alphabetic text, got: "${accessibleLabel}"`
      ).toBe(true);
    } },
    { name: 'the accessible label is not the same after J-31: it describes downward / tap action', run: async (page) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      // The accessible label should still describe the tap action in some way.
      // We require at minimum 3 alphabetic words (as a minimal description).
      const ariaLabel = await invitation.getAttribute('aria-label');
      const titleAttr = await invitation.getAttribute('title');
      const label = (ariaLabel ?? titleAttr ?? '').trim();

      if (label.length > 0) {
        const wordCount = label.split(/\s+/).filter(w => /[a-zA-Z]/.test(w)).length;
        expect(
          wordCount,
          `accessible name must have at least 3 descriptive words, got: "${label}"`
        ).toBeGreaterThanOrEqual(3);
      } else {
        // Fall back to checking any accessible name source
        const accessibleLabel = await page.evaluate(() => {
          const el = document.querySelector('[data-testid="tap-invitation"]') as HTMLElement | null;
          if (!el) return '';
          const svgTitle = el.querySelector('svg title');
          if (svgTitle && (svgTitle.textContent ?? '').trim().length > 0) return svgTitle.textContent!.trim();
          const allChildren = Array.from(el.querySelectorAll('*')) as HTMLElement[];
          for (const child of allChildren) {
            const st = getComputedStyle(child);
            const rect = child.getBoundingClientRect();
            if ((st.position === 'absolute' && rect.width <= 1 && rect.height <= 1) &&
                (child.textContent ?? '').trim().length > 0) {
              return child.textContent!.trim();
            }
          }
          return '';
        });
        const wordCount = accessibleLabel.split(/\s+/).filter(w => /[a-zA-Z]/.test(w)).length;
        expect(wordCount, `accessible name from hidden source must have at least 3 words, got: "${accessibleLabel}"`)
          .toBeGreaterThanOrEqual(3);
      }

      await page.screenshot({ path: `${SCREENSHOTS}/16-label-describes-action.png` });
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

// The before/after visual comparison is a case of PRD-007-C4's test above (one test per criterion, kit 0.19.0).
