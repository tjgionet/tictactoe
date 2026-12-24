// Contract: tests for J-21 – Replace the pre-game text invitation with a wordless animated graphic
//
// All code under test lives in src/main.ts, src/style.css, and index.html
// (anchors: src/, index.html).
//
// The tap-invitation element ([data-testid="tap-invitation"]) must:
//   1. Show NO visible text before the first move.
//   2. Contain a picture or motion cue (img, svg, or an element with a CSS
//      animation/transition applied — such as a pointing-hand graphic or
//      animated emoji).
//   3. Have an accessible name (aria-label, aria-describedby, title, or
//      role + text that screen-readers can read) containing descriptive text.
//   4. Be hidden (display:none, visibility:hidden, or width/height 0) once
//      the first move is made — same as before J-21.

import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

// Helpers -------------------------------------------------------------------

/** True if the element has at least one rendered child with positive dimensions
 * that looks like an image or svg (i.e. a graphic / picture cue). */
async function invitationHasGraphic(page: import('@playwright/test').Page): Promise<boolean> {
  return page.evaluate(() => {
    const el = document.querySelector('[data-testid="tap-invitation"]');
    if (!el) return false;
    // Check for <svg> or <img> inside (direct picture)
    if (el.querySelector('svg, img')) return true;
    // Check for a child element that is visually rendered (a graphic wrapper)
    // We also accept canvas or video
    if (el.querySelector('canvas, video')) return true;
    // Accept an element that uses a CSS background-image (picture via CSS)
    const children = Array.from(el.querySelectorAll('*'));
    for (const child of children) {
      const bg = getComputedStyle(child).backgroundImage;
      if (bg && bg !== 'none') return true;
    }
    // Accept if the invitation element itself has a background-image
    const selfBg = getComputedStyle(el).backgroundImage;
    if (selfBg && selfBg !== 'none') return true;
    return false;
  });
}

/** True if any element inside the invitation has a CSS animation or transition
 * that is not 'none' / '0s' (i.e. there is some motion cue). */
async function invitationHasMotionCue(page: import('@playwright/test').Page): Promise<boolean> {
  return page.evaluate(() => {
    const el = document.querySelector('[data-testid="tap-invitation"]');
    if (!el) return false;
    const all: Element[] = [el, ...Array.from(el.querySelectorAll('*'))];
    for (const node of all) {
      const st = getComputedStyle(node);
      // animation-name is not 'none' means an animation is declared
      if (st.animationName && st.animationName !== 'none') return true;
      // animation-duration > 0s
      if (st.animationDuration && st.animationDuration !== '0s') return true;
      // transition other than 'none'
      if (st.transition && st.transition !== 'none' && !st.transition.startsWith('all 0s')) return true;
    }
    return false;
  });
}

/** Returns the concatenated visible text content of the tap-invitation element,
 * excluding text that is visually hidden (position:absolute with 1px clip
 * or visibility:hidden or zero width/height). */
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
      // clip / clip-path based hiding
      if (st.overflow === 'hidden' && rect.width <= 1) return true;
      // position:absolute + tiny dimensions = SR-only pattern
      if (st.position === 'absolute' && rect.width <= 1 && rect.height <= 1) return true;
      return false;
    }

    // Walk text nodes; skip those inside visually-hidden ancestors
    function collectVisible(node: Node): string {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent ?? '';
      }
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

// ---------------------------------------------------------------------------
// Criterion 1 – No visible text before the first move
// ---------------------------------------------------------------------------

test('invitation shows no visible text before the first move [PRD-004-C1]', async ({ page }) => {
  await page.goto('/');

  const invitation = page.locator('[data-testid="tap-invitation"]');
  await expect(invitation).toBeVisible();

  await page.screenshot({ path: 'tests/J-21/screenshots/01-invitation-before-move.png', fullPage: true });

  const visibleText = await visibleTextInInvitation(page);
  // Strip emoji and whitespace – pure emoji characters are not "text" in the
  // traditional sense but we still allow them as long as there are no readable
  // words / sentences. We strip them out before checking.
  const withoutEmoji = visibleText
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}]/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .trim();

  expect(withoutEmoji.length).toBe(0);
});

// ---------------------------------------------------------------------------
// Criterion 2 – A picture or motion cue is shown
// ---------------------------------------------------------------------------

test('the invitation shows a picture or motion cue instead of words [PRD-004-C2]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'invitation contains a graphic element (img, svg, or CSS background) or motion cue', run: async (page) => {
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      await page.screenshot({ path: 'tests/J-21/screenshots/02-invitation-graphic.png', fullPage: true });

      const hasGraphic = await invitationHasGraphic(page);
      const hasMotion = await invitationHasMotionCue(page);

      // At least one of: a graphic element or a CSS animation/transition
      expect(hasGraphic || hasMotion).toBe(true);
    } },
    { name: 'invitation graphic is rendered with positive dimensions', run: async (page) => {
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      // Look for svg or img inside the invitation
      const svgEl = invitation.locator('svg').first();
      const imgEl = invitation.locator('img').first();

      const svgCount = await svgEl.count();
      const imgCount = await imgEl.count();

      if (svgCount > 0) {
        const box = await svgEl.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);
        await page.screenshot({ path: 'tests/J-21/screenshots/03-invitation-svg-size.png', fullPage: true });
      } else if (imgCount > 0) {
        const box = await imgEl.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);
        await page.screenshot({ path: 'tests/J-21/screenshots/03-invitation-img-size.png', fullPage: true });
      } else {
        // No svg/img means the motion/background cue must give the element itself
        // a non-trivial area
        const box = await invitation.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);
        await page.screenshot({ path: 'tests/J-21/screenshots/03-invitation-wrapper-size.png', fullPage: true });
      }
    } },
    { name: 'invitation does not contain cell-mark content (X or O SVG marks)', run: async (page) => {
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      const html = await invitation.innerHTML();
      // The cell marks are SVGs that contain line/circle elements with specific
      // class 'cell-mark-svg'. The invitation must not reuse these mark SVGs.
      expect(html).not.toContain('cell-mark-svg');
    } },
    { name: 'invitation bounding box is non-zero before first move and invisible after', run: async (page) => {
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      const boxBefore = await invitation.boundingBox();
      expect(boxBefore).not.toBeNull();
      expect(boxBefore!.width).toBeGreaterThan(0);
      expect(boxBefore!.height).toBeGreaterThan(0);

      await page.screenshot({ path: 'tests/J-21/screenshots/10-invitation-box-before.png', fullPage: true });

      await page.locator('[data-testid="cell"]').nth(0).click();

      // After the move: either hidden (display:none) or bounding box is zero/null
      const isVisible = await invitation.isVisible().catch(() => false);
      if (!isVisible) {
        // Fine – completely hidden
      } else {
        const boxAfter = await invitation.boundingBox();
        // If still technically in the DOM as visible, dimensions must be zero
        expect(!boxAfter || boxAfter.width === 0 || boxAfter.height === 0).toBe(true);
      }

      await page.screenshot({ path: 'tests/J-21/screenshots/11-invitation-box-after.png', fullPage: true });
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

// ---------------------------------------------------------------------------
// Criterion 3 – Accessible name contains descriptive text
// ---------------------------------------------------------------------------

test('the invitation keeps an accessible name a screen reader reads, not shown on screen [PRD-004-C3]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'invitation has an accessible label readable by screen readers', run: async (page) => {
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      await page.screenshot({ path: 'tests/J-21/screenshots/04-invitation-a11y.png', fullPage: true });

      // Check for any of: aria-label, aria-describedby (pointing to a text node),
      // title attribute, or a visually-hidden child element with text.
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
          if (target && (target.textContent ?? '').trim().length > 0)
            return target.textContent!.trim();
        }

        // aria-describedby
        const describedBy = el.getAttribute('aria-describedby');
        if (describedBy) {
          const target = document.getElementById(describedBy);
          if (target && (target.textContent ?? '').trim().length > 0)
            return target.textContent!.trim();
        }

        // title attribute
        const title = el.getAttribute('title');
        if (title && title.trim().length > 0) return title;

        // role="img" with aria-label on an inner element
        const inner = el.querySelector('[role="img"][aria-label], [aria-label]');
        if (inner) {
          const innerLabel = inner.getAttribute('aria-label');
          if (innerLabel && innerLabel.trim().length > 0) return innerLabel;
        }

        // A visually-hidden child element (screen-reader only text)
        const allChildren = Array.from(el.querySelectorAll('*')) as HTMLElement[];
        for (const child of allChildren) {
          const st = getComputedStyle(child);
          const rect = child.getBoundingClientRect();
          const isSROny =
            (st.position === 'absolute' && rect.width <= 1 && rect.height <= 1) ||
            (st.clip && st.clip !== 'auto') ||
            (st.clipPath && st.clipPath !== 'none' && st.clipPath !== 'clip-path: none');
          if (isSROny && (child.textContent ?? '').trim().length > 0) {
            return child.textContent!.trim();
          }
        }

        return '';
      });

      // The accessible label must be non-empty and contain at least some alphabetic text
      expect(accessibleLabel.trim().length).toBeGreaterThan(0);
      expect(/[a-zA-Z]/.test(accessibleLabel)).toBe(true);
    } },
    { name: 'invitation accessible label text is not visually rendered', run: async (page) => {
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      // We already verified in Criterion 1 that visible text is empty.
      // Here we confirm that the accessible description exists but is hidden.
      const accessibleLabel = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="tap-invitation"]') as HTMLElement | null;
        if (!el) return '';
        return (
          el.getAttribute('aria-label') ??
          el.getAttribute('title') ??
          ''
        );
      });

      if (accessibleLabel.trim().length === 0) {
        // The label might be in a hidden child – verify the hidden child exists
        const hiddenChildCount = await page.evaluate(() => {
          const el = document.querySelector('[data-testid="tap-invitation"]');
          if (!el) return 0;
          return Array.from(el.querySelectorAll('*')).filter(child => {
            const st = getComputedStyle(child);
            const rect = child.getBoundingClientRect();
            return (
              ((st.position === 'absolute' && rect.width <= 1 && rect.height <= 1) ||
               st.visibility === 'hidden') &&
              (child.textContent ?? '').trim().length > 0
            );
          }).length;
        });
        expect(hiddenChildCount).toBeGreaterThan(0);
      }
      // If the label is an aria-label or title attribute, it's inherently not rendered.
      // This test is satisfied.
      await page.screenshot({ path: 'tests/J-21/screenshots/05-invitation-hidden-label.png', fullPage: true });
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

// ---------------------------------------------------------------------------
// Criterion 4 – Invitation disappears after the first move
// ---------------------------------------------------------------------------

test('the invitation disappears once the first move is made and stays hidden [PRD-004-C4]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'invitation is hidden after the first move is made', run: async (page) => {
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      await page.screenshot({ path: 'tests/J-21/screenshots/06-before-first-move.png', fullPage: true });

      // Click the first empty cell
      const cells = page.locator('[data-testid="cell"]');
      await cells.nth(0).click();

      // Invitation must now not be visible
      const isVisible = await invitation.isVisible().catch(() => false);
      expect(isVisible).toBe(false);

      await page.screenshot({ path: 'tests/J-21/screenshots/07-after-first-move.png', fullPage: true });
    } },
    { name: 'invitation stays hidden during continued play (not just after one move)', run: async (page) => {
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');

      // Click first cell to trigger first move
      const cells = page.locator('[data-testid="cell"]');
      await cells.nth(0).click();

      // Wait for bot to respond
      await page.waitForTimeout(400);

      expect(await invitation.isVisible().catch(() => false)).toBe(false);

      // Find an empty cell for the second player move
      const count = await cells.count();
      for (let i = 0; i < count; i++) {
        const mark = await cells.nth(i).getAttribute('data-mark');
        if (mark === '') {
          await cells.nth(i).click();
          break;
        }
      }

      await page.waitForTimeout(400);

      expect(await invitation.isVisible().catch(() => false)).toBe(false);

      await page.screenshot({ path: 'tests/J-21/screenshots/08-invitation-stays-hidden.png', fullPage: true });
    } },
    { name: 'invitation bounding box is non-zero before first move and invisible after', run: async (page) => {
      await page.goto('/');

      const invitation = page.locator('[data-testid="tap-invitation"]');
      await expect(invitation).toBeVisible();

      const boxBefore = await invitation.boundingBox();
      expect(boxBefore).not.toBeNull();
      expect(boxBefore!.width).toBeGreaterThan(0);
      expect(boxBefore!.height).toBeGreaterThan(0);

      await page.screenshot({ path: 'tests/J-21/screenshots/10-invitation-box-before.png', fullPage: true });

      await page.locator('[data-testid="cell"]').nth(0).click();

      // After the move: either hidden (display:none) or bounding box is zero/null
      const isVisible = await invitation.isVisible().catch(() => false);
      if (!isVisible) {
        // Fine – completely hidden
      } else {
        const boxAfter = await invitation.boundingBox();
        // If still technically in the DOM as visible, dimensions must be zero
        expect(!boxAfter || boxAfter.width === 0 || boxAfter.height === 0).toBe(true);
      }

      await page.screenshot({ path: 'tests/J-21/screenshots/11-invitation-box-after.png', fullPage: true });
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

test('invitation reappears after the new-game button is clicked', async ({ page }) => {
  await page.goto('/');

  const invitation = page.locator('[data-testid="tap-invitation"]');
  const cells = page.locator('[data-testid="cell"]');

  // Make first move
  await cells.nth(0).click();
  expect(await invitation.isVisible().catch(() => false)).toBe(false);

  // Click Play Again
  await page.locator('[data-testid="new-game"]').click();

  // Invitation should be visible again (and still wordless)
  await expect(invitation).toBeVisible();

  // Confirm still no visible words after reset
  const visibleText = await visibleTextInInvitation(page);
  const withoutEmoji = visibleText
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}]/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .trim();
  expect(withoutEmoji.length).toBe(0);

  await page.screenshot({ path: 'tests/J-21/screenshots/09-invitation-after-reset.png', fullPage: true });
});

// ---------------------------------------------------------------------------
// Visual diff: invitation state before move vs after move
// ---------------------------------------------------------------------------

