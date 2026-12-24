// Contract:
// The app is served at the base URL by `npm start`.
// The play-again button has [data-testid="new-game"].
// After J-23 the button must:
//   1. Display NO visible text – only a recognisable icon (e.g. circular replay SVG).
//   2. Still carry an accessible name (aria-label or title) for screen readers.
//   3. Still reset the game when clicked.
//
// The code under test lives in src/main.ts (anchors: src/, index.html).
// The button is built in src/main.ts at the [data-testid="new-game"] element.

import { test, expect } from '@playwright/test';

const VIEWPORT = { width: 375, height: 667 };

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Navigate to the page and pin Math.random so the bot's moves are deterministic. */
async function loadPage(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    // Bot always picks the lowest-index empty cell.
    Math.random = () => 0;
  });
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');
}

/**
 * Reach a game-over state.
 * With Math.random=0:
 *   X→0, O→1, X→2, O→3, X→4, O→5, X→6 → X wins column [0,3,6].
 */
async function reachGameOver(page: import('@playwright/test').Page) {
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

// ── Criterion 1: button displays NO visible text, only an icon ──────────────

test.describe('J-23: play-again button is wordless with icon', () => {

  test('1a. button contains no visible text – only an SVG icon (initial page load) [PRD-004-C10]', async ({ page }) => {
    await loadPage(page);

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();

    await page.screenshot({ path: 'tests/J-23/screenshots/01a-initial-state.png' });

    // The button must NOT contain any rendered text node with alphabetic characters.
    // We collect every text node that is actually visible (non-zero rendered box).
    const visibleText = await btn.evaluate((el: Element) => {
      // Walk all text nodes inside the button.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let visible = '';
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node.textContent ?? '';
        // Skip pure whitespace.
        if (!text.trim()) continue;
        // Skip text whose parent element is visually hidden (sr-only / clip / size-zero).
        const parent = node.parentElement;
        if (!parent) continue;
        const style = window.getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        // If the element is clipped / 1px / overflow:hidden it's sr-only.
        const rect = parent.getBoundingClientRect();
        if (rect.width <= 1 && rect.height <= 1) continue;
        // Also skip if clip / clip-path hides it.
        if (style.overflow === 'hidden' && rect.width <= 1) continue;
        visible += text.trim();
      }
      return visible;
    });

    // Strip out emoji / symbol characters – what remains must be empty.
    // Keep only ASCII letters A-Z a-z (and digits) which form readable words.
    const alphabeticOnly = visibleText.replace(/[^A-Za-z]/g, '');
    expect(alphabeticOnly).toBe('');
  });

  test('1b. button contains no visible text after game ends (prominent state) [PRD-004-C10]', async ({ page }) => {
    await loadPage(page);
    await reachGameOver(page);

    await page.screenshot({ path: 'tests/J-23/screenshots/01b-game-over-no-text.png' });

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();

    const visibleText = await btn.evaluate((el: Element) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let visible = '';
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node.textContent ?? '';
        if (!text.trim()) continue;
        const parent = node.parentElement;
        if (!parent) continue;
        const style = window.getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const rect = parent.getBoundingClientRect();
        if (rect.width <= 1 && rect.height <= 1) continue;
        if (style.overflow === 'hidden' && rect.width <= 1) continue;
        visible += text.trim();
      }
      return visible;
    });

    const alphabeticOnly = visibleText.replace(/[^A-Za-z]/g, '');
    expect(alphabeticOnly).toBe('');
  });

  test('1c. button contains a recognisable icon – an SVG element with positive rendered size [PRD-004-C10]', async ({ page }) => {
    await loadPage(page);

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();

    // There must be at least one <svg> inside the button.
    const svgCount = await btn.locator('svg').count();
    expect(svgCount).toBeGreaterThan(0);

    // That SVG must be rendered with positive area (not display:none, not 0×0).
    const svgBox = await btn.locator('svg').first().boundingBox();
    expect(svgBox).not.toBeNull();
    expect(svgBox!.width).toBeGreaterThan(0);
    expect(svgBox!.height).toBeGreaterThan(0);

    await page.screenshot({ path: 'tests/J-23/screenshots/01c-icon-rendered.png' });
  });

  test('1d. icon looks like a circular replay arrow – SVG has an arc/path or circle element [PRD-004-C10]', async ({ page }) => {
    await loadPage(page);

    const btn = page.locator('[data-testid="new-game"]');
    const svg = btn.locator('svg').first();
    await expect(svg).toBeVisible();

    // A replay/refresh icon is typically made from a <path> (arc) or <circle> element.
    // We just require the SVG to contain at least one meaningful shape element.
    const shapeCount = await svg.evaluate((el: Element) =>
      el.querySelectorAll('path, circle, polyline, polygon, ellipse, rect, line').length
    );
    expect(shapeCount).toBeGreaterThan(0);

    await page.screenshot({ path: 'tests/J-23/screenshots/01d-icon-shape.png' });
  });

  // ── Criterion 2: accessible name for screen readers ───────────────────────

  test('2a. button has an accessible name via aria-label attribute [PRD-004-C11]', async ({ page }) => {
    await loadPage(page);

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();

    // The accessible name must come from aria-label (or title) on the button itself.
    const ariaLabel = await btn.getAttribute('aria-label');
    const titleAttr = await btn.getAttribute('title');

    // At least one must be present and non-empty.
    const accessibleName = (ariaLabel ?? '') + (titleAttr ?? '');
    expect(accessibleName.trim().length).toBeGreaterThan(0);

    await page.screenshot({ path: 'tests/J-23/screenshots/02a-aria-label.png' });
  });

  test('2b. accessible name contains descriptive text (not just symbols or empty) [PRD-004-C11]', async ({ page }) => {
    await loadPage(page);

    const btn = page.locator('[data-testid="new-game"]');
    const ariaLabel = await btn.getAttribute('aria-label') ?? '';
    const titleAttr = await btn.getAttribute('title') ?? '';
    const combined = (ariaLabel + ' ' + titleAttr).trim();

    // The name should contain at least one alphabetic word.
    const hasLetters = /[A-Za-z]/.test(combined);
    expect(hasLetters).toBe(true);

    // The accessible name should be reasonably descriptive (at least 4 chars of letters).
    const lettersOnly = combined.replace(/[^A-Za-z]/g, '');
    expect(lettersOnly.length).toBeGreaterThanOrEqual(4);

    await page.screenshot({ path: 'tests/J-23/screenshots/02b-accessible-name-text.png' });
  });

  test('2c. accessible name is still present after game ends (prominent state) [PRD-004-C11]', async ({ page }) => {
    await loadPage(page);
    await reachGameOver(page);

    const btn = page.locator('[data-testid="new-game"]');
    const ariaLabel = await btn.getAttribute('aria-label');
    const titleAttr = await btn.getAttribute('title');
    const combined = ((ariaLabel ?? '') + (titleAttr ?? '')).trim();
    expect(combined.length).toBeGreaterThan(0);

    await page.screenshot({ path: 'tests/J-23/screenshots/02c-aria-label-game-over.png' });
  });

  // ── Criterion 3: activating the button still starts a new game ─────────────

  test('3a. clicking button after game ends resets the board to all empty [PRD-004-C12]', async ({ page }) => {
    await loadPage(page);
    await reachGameOver(page);

    await page.screenshot({ path: 'tests/J-23/screenshots/03a-before-reset.png' });

    const btn = page.locator('[data-testid="new-game"]');
    await btn.click();

    await page.screenshot({ path: 'tests/J-23/screenshots/03a-after-reset.png' });

    // All 9 cells must be empty.
    const cells = page.locator('[data-testid="cell"]');
    await expect(cells).toHaveCount(9);
    for (let i = 0; i < 9; i++) {
      await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
    }
  });

  test('3b. clicking button hides the result announcement [PRD-004-C12]', async ({ page }) => {
    await loadPage(page);
    await reachGameOver(page);

    const result = page.locator('[data-testid="result-announcement"]');
    await expect(result).toBeVisible();

    const btn = page.locator('[data-testid="new-game"]');
    await btn.click();

    await page.screenshot({ path: 'tests/J-23/screenshots/03b-result-hidden.png' });
    await expect(result).toBeHidden();
  });

  test('3c. after clicking button a new game can be played (player can click a cell) [PRD-004-C12]', async ({ page }) => {
    await loadPage(page);
    await reachGameOver(page);

    const btn = page.locator('[data-testid="new-game"]');
    await btn.click();

    // The player should be able to click a cell and have it marked X.
    const cells = page.locator('[data-testid="cell"]');
    await cells.nth(4).click();
    await expect(cells.nth(4)).toHaveAttribute('data-mark', 'X', { timeout: 2000 });

    await page.screenshot({ path: 'tests/J-23/screenshots/03c-new-game-playable.png' });
  });

  test('3d. button is also functional during an in-progress game (mid-game reset) [PRD-004-C12]', async ({ page }) => {
    await loadPage(page);

    // Play one move.
    const cells = page.locator('[data-testid="cell"]');
    await cells.nth(4).click();
    await expect(cells.nth(4)).toHaveAttribute('data-mark', 'X', { timeout: 2000 });

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();
    await btn.click();

    await page.screenshot({ path: 'tests/J-23/screenshots/03d-mid-game-reset.png' });

    // Board should be cleared.
    for (let i = 0; i < 9; i++) {
      await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
    }
  });

  // ── Visual contrast: before vs after removing text ────────────────────────

  test('4. button inner text node width is zero or absent (text is fully replaced by icon) [PRD-004-C10]', async ({ page }) => {
    await loadPage(page);

    const btn = page.locator('[data-testid="new-game"]');

    // Check that any <span> children whose text is purely alphabetic have been
    // removed, are display:none, or are sr-only (rect ≤ 1px).
    const hasVisibleAlphabeticSpan = await btn.evaluate((el: Element) => {
      const spans = el.querySelectorAll('span');
      for (const span of spans) {
        const text = span.textContent ?? '';
        // Does this span contain alphabetic characters?
        if (!/[A-Za-z]/.test(text)) continue;
        const style = window.getComputedStyle(span);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const rect = span.getBoundingClientRect();
        // If the rect is larger than 1×1 it is visible.
        if (rect.width > 1 && rect.height > 1) return true;
      }
      return false;
    });

    expect(hasVisibleAlphabeticSpan).toBe(false);

    await page.screenshot({ path: 'tests/J-23/screenshots/04-no-visible-text-span.png' });
  });

});
