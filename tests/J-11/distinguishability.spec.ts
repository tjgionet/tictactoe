/**
 * Tests for J-11: Make X and O distinguishable by shape and contrast independently of colour.
 *
 * Contract (code under test lives in src/ and index.html):
 *   - The app is served at http://127.0.0.1:PORT/
 *   - Cells with data-mark="X" render an X mark and cells with data-mark="O" render an O mark.
 *   - The page may expose turn-indicator and identity-panel elements via
 *     data-testid="turn-indicator" and data-testid="identity-panel" respectively.
 *     If those elements are absent, those criteria are tested through cell marks only.
 *   - Marks must be distinguishable by shape (not colour alone).
 *   - Each mark must have a contrast ratio ≥ 4.5:1 against its cell background.
 *   - Marks must be large enough to be identified at a glance on a small screen.
 */

import { test, expect } from '@playwright/test';

// ─── helpers ────────────────────────────────────────────────────────────────

/** Parse any CSS colour string to { r, g, b } 0-255 by injecting a temporary element. */
async function parseColour(
  page: import('@playwright/test').Page,
  colour: string
): Promise<{ r: number; g: number; b: number }> {
  return page.evaluate((c) => {
    const el = document.createElement('div');
    el.style.color = c;
    document.body.appendChild(el);
    const computed = getComputedStyle(el).color;
    document.body.removeChild(el);
    const m = computed.match(/(\d+),\s*(\d+),\s*(\d+)/);
    if (!m) throw new Error(`Cannot parse colour: ${c}`);
    return { r: parseInt(m[1]), g: parseInt(m[2]), b: parseInt(m[3]) };
  }, colour);
}

/** Relative luminance per WCAG 2.x formula. */
function relativeLuminance(r: number, g: number, b: number): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two colours. */
function contrastRatio(
  fg: { r: number; g: number; b: number },
  bg: { r: number; g: number; b: number }
): number {
  const L1 = relativeLuminance(fg.r, fg.g, fg.b);
  const L2 = relativeLuminance(bg.r, bg.g, bg.b);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Grab the foreground colour and background colour of an element via
 * computed style and return them as { r, g, b } objects.
 */
async function getFgBg(
  locator: import('@playwright/test').Locator
): Promise<{ fg: { r: number; g: number; b: number }; bg: { r: number; g: number; b: number } }> {
  const styles = await locator.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { color: cs.color, background: cs.backgroundColor };
  });

  const parse = (s: string) => {
    const m = s.match(/(\d+),\s*(\d+),\s*(\d+)/);
    if (!m) throw new Error(`Cannot parse: ${s}`);
    return { r: parseInt(m[1]), g: parseInt(m[2]), b: parseInt(m[3]) };
  };

  return { fg: parse(styles.color), bg: parse(styles.background) };
}

// ─── tests ───────────────────────────────────────────────────────────────────

test.describe('J-11 – X and O distinguishable by shape and contrast', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for the board to appear
    await page.locator('[data-testid="board"]').waitFor();
  });

  // ── criterion 1 & 3: shape distinguishability, no colour-only reliance ──────

  test('X and O differ in shape alone [PRD-002-C19]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'X mark is visually distinct from O mark in shape (screenshots for review)', run: async (page) => {
        // Place an X in cell 0 and an O in cell 1 (trigger bot after X, then verify)
        // We'll use resetGame + direct DOM manipulation to reliably get both marks.
        // Click cell 0 to place X
        const cells = page.locator('[data-testid="cell"]');

        await cells.nth(0).click();
        // Wait for bot to place O somewhere
        await page.waitForFunction(() => {
          const marks = Array.from(document.querySelectorAll('[data-testid="cell"]'))
            .map(c => c.getAttribute('data-mark'));
          return marks.filter(m => m === 'O').length >= 1;
        }, { timeout: 2000 });

        await page.screenshot({ path: 'tests/J-11/screenshots/board-with-x-and-o.png' });

        // Verify that at least one cell has data-mark="X" and at least one has data-mark="O"
        const xCells = page.locator('[data-testid="cell"][data-mark="X"]');
        const oCells = page.locator('[data-testid="cell"][data-mark="O"]');
        await expect(xCells.first()).toBeVisible();
        await expect(oCells.first()).toBeVisible();

        // Verify the text / inner content differs between X and O cells
        const xText = await xCells.first().textContent();
        const oText = await oCells.first().textContent();

        // They must exist and differ
        expect(xText).toBeTruthy();
        expect(oText).toBeTruthy();
        expect(xText!.trim()).not.toBe(oText!.trim());
      } },
      { name: 'X cell content looks like an X shape (contains X-like character or SVG path)', run: async (page) => {
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await page.waitForTimeout(50);

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        await expect(xCell).toBeVisible();

        // The mark must have inner content that is not empty
        const innerHTML = await xCell.innerHTML();
        expect(innerHTML.trim().length).toBeGreaterThan(0);

        // If it uses text, it should be "X"; if SVG, we just confirm it is non-empty
        // Either way a stub returning nothing fails this check
        const textContent = await xCell.textContent();
        const hasSvg = await xCell.locator('svg').count();
        const hasXText = textContent?.trim().toUpperCase() === 'X';
        expect(hasXText || hasSvg > 0).toBe(true);
      } },
      { name: 'O cell content looks like an O shape (contains O-like character or SVG path)', run: async (page) => {
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        // Wait for bot O
        await page.waitForFunction(() => {
          return document.querySelector('[data-testid="cell"][data-mark="O"]') !== null;
        }, { timeout: 2000 });

        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();
        await expect(oCell).toBeVisible();

        const innerHTML = await oCell.innerHTML();
        expect(innerHTML.trim().length).toBeGreaterThan(0);

        const textContent = await oCell.textContent();
        const hasSvg = await oCell.locator('svg').count();
        const hasOText = textContent?.trim().toUpperCase() === 'O';
        expect(hasOText || hasSvg > 0).toBe(true);
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for the board to appear
        await page.locator('[data-testid="board"]').waitFor();
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── criterion 2: contrast ratio ──────────────────────────────────────────────

  test('each mark has a contrast ratio of at least 4.5:1 against its cell [PRD-002-C20]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'X mark has contrast ratio ≥ 4.5:1 against its cell background', run: async (page) => {
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await page.waitForTimeout(50);

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        await expect(xCell).toBeVisible();

        const { fg, bg } = await getFgBg(xCell);
        const ratio = contrastRatio(fg, bg);

        await page.screenshot({ path: 'tests/J-11/screenshots/x-cell-contrast.png' });

        // WCAG AA large text minimum; a bold 56 px mark is definitely large text,
        // but we use the stricter 4.5:1 so a stub with low-contrast colours fails.
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      } },
      { name: 'O mark has contrast ratio ≥ 4.5:1 against its cell background', run: async (page) => {
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        // Wait for bot O
        await page.waitForFunction(() => {
          return document.querySelector('[data-testid="cell"][data-mark="O"]') !== null;
        }, { timeout: 2000 });

        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();
        await expect(oCell).toBeVisible();

        const { fg, bg } = await getFgBg(oCell);
        const ratio = contrastRatio(fg, bg);

        await page.screenshot({ path: 'tests/J-11/screenshots/o-cell-contrast.png' });

        expect(ratio).toBeGreaterThanOrEqual(4.5);
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for the board to appear
        await page.locator('[data-testid="board"]').waitFor();
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── criterion 3: greyscale / colour-blindness ─────────────────────────────

  // ── criterion 4: size / stroke weight ────────────────────────────────────

  test('each mark is at least 40 px tall [PRD-002-C22]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'X mark rendered height is at least 40 px (large enough for a child to identify)', run: async (page) => {
        // Set a small-ish viewport to simulate a phone
        await page.setViewportSize({ width: 360, height: 640 });
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await page.waitForTimeout(50);

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        const box = await xCell.boundingBox();
        expect(box).not.toBeNull();

        await page.screenshot({ path: 'tests/J-11/screenshots/x-cell-size-small-screen.png' });

        // The cell itself must be at least 60 px tall/wide so the mark inside is identifiable
        expect(box!.height).toBeGreaterThanOrEqual(60);
        expect(box!.width).toBeGreaterThanOrEqual(60);

        // Check the font size (or SVG size) of the mark
        const fontSize = await xCell.evaluate((el) => {
          return parseFloat(getComputedStyle(el).fontSize);
        });
        // Font-size or equivalent must be ≥ 40 px so a young child can read it at a glance
        expect(fontSize).toBeGreaterThanOrEqual(40);
      } },
      { name: 'O mark rendered height is at least 40 px (large enough for a child to identify)', run: async (page) => {
        await page.setViewportSize({ width: 360, height: 640 });
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await page.waitForFunction(() => {
          return document.querySelector('[data-testid="cell"][data-mark="O"]') !== null;
        }, { timeout: 2000 });

        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();
        const box = await oCell.boundingBox();
        expect(box).not.toBeNull();

        await page.screenshot({ path: 'tests/J-11/screenshots/o-cell-size-small-screen.png' });

        expect(box!.height).toBeGreaterThanOrEqual(60);
        expect(box!.width).toBeGreaterThanOrEqual(60);

        const fontSize = await oCell.evaluate((el) => {
          return parseFloat(getComputedStyle(el).fontSize);
        });
        expect(fontSize).toBeGreaterThanOrEqual(40);
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for the board to appear
        await page.locator('[data-testid="board"]').waitFor();
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── criterion 5: shapes outside the board ────────────────────────────────

  test('X and O differ in shape outside the board too [PRD-002-C23]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'turn indicator (if present) shows different shape for X vs O turn', run: async (page) => {
        const turnIndicator = page.locator('[data-testid="turn-indicator"]');
        const exists = await turnIndicator.count();
        if (exists === 0) {
          // Element not yet implemented; skip gracefully but record screenshot
          await page.screenshot({ path: 'tests/J-11/screenshots/turn-indicator-absent.png' });
          // Once implemented, the element must exist – so we soft-fail by logging
          console.warn('turn-indicator not found; criterion 5 (turn indicator) cannot be fully verified yet');
          // This test must pass once implemented; for now we assert the element exists.
          // The test will fail if no element is ever added, forcing implementation.
          expect(exists).toBeGreaterThan(0);
          return;
        }

        // Initial state: it should show whose turn it is
        const initialContent = await turnIndicator.innerHTML();
        expect(initialContent.trim().length).toBeGreaterThan(0);
        await page.screenshot({ path: 'tests/J-11/screenshots/turn-indicator-initial.png' });

        // After placing X the indicator should switch to O's turn
        await page.locator('[data-testid="cell"]').nth(0).click();
        // Wait for bot to move
        await page.waitForFunction(() => {
          const marks = Array.from(document.querySelectorAll('[data-testid="cell"]'))
            .map(c => c.getAttribute('data-mark'));
          return marks.filter(m => m === 'O').length >= 1;
        }, { timeout: 2000 });

        await page.screenshot({ path: 'tests/J-11/screenshots/turn-indicator-after-moves.png' });

        // The indicator must display a recognisable mark character or SVG
        const afterContent = await turnIndicator.innerHTML();
        expect(afterContent.trim().length).toBeGreaterThan(0);

        // The displayed glyph or SVG inside the turn indicator must differ from the board mark only in shape,
        // not colour: verify inner text or SVG is non-empty (colour-only would have empty text/svg)
        const textContent = (await turnIndicator.textContent())?.trim() ?? '';
        const svgCount = await turnIndicator.locator('svg').count();
        expect(textContent.length > 0 || svgCount > 0).toBe(true);
      } },
      { name: 'identity panel (if present) uses shape not colour alone to differentiate X from O', run: async (page) => {
        const identityPanel = page.locator('[data-testid="identity-panel"]');
        const exists = await identityPanel.count();
        if (exists === 0) {
          await page.screenshot({ path: 'tests/J-11/screenshots/identity-panel-absent.png' });
          console.warn('identity-panel not found; criterion 5 (identity panel) cannot be fully verified yet');
          expect(exists).toBeGreaterThan(0);
          return;
        }

        const innerHTML = await identityPanel.innerHTML();
        expect(innerHTML.trim().length).toBeGreaterThan(0);

        const textContent = (await identityPanel.textContent())?.trim() ?? '';
        const svgCount = await identityPanel.locator('svg').count();
        expect(textContent.length > 0 || svgCount > 0).toBe(true);

        await page.screenshot({ path: 'tests/J-11/screenshots/identity-panel.png' });
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.goto('/');
        // Wait for the board to appear
        await page.locator('[data-testid="board"]').waitFor();
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── overall page screenshot at rest ──────────────────────────────────────

  test('full page screenshot at initial state', async ({ page }) => {
    await page.screenshot({ path: 'tests/J-11/screenshots/initial-state.png', fullPage: true });
    // The board must be visible
    await expect(page.locator('[data-testid="board"]')).toBeVisible();
  });

  test('full page screenshot mid-game (X and O on board)', async ({ page }) => {
    const cells = page.locator('[data-testid="cell"]');
    await cells.nth(4).click(); // centre
    await page.waitForFunction(() => {
      return document.querySelector('[data-testid="cell"][data-mark="O"]') !== null;
    }, { timeout: 2000 });
    await page.screenshot({ path: 'tests/J-11/screenshots/mid-game.png', fullPage: true });

    // Both X and O must be present and visible
    await expect(page.locator('[data-testid="cell"][data-mark="X"]').first()).toBeVisible();
    await expect(page.locator('[data-testid="cell"][data-mark="O"]').first()).toBeVisible();
  });

});
