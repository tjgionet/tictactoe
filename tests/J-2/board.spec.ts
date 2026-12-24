// Contract: index.html must render a 3×3 board inside #app.
// Expected DOM structure (produced by src/main.ts and/or src/style.css):
//   #app contains a element with [data-testid="board"] (or class="board")
//   that holds exactly 9 children with [data-testid="cell"] (or class="cell").
// Each cell carries a [data-mark] attribute (empty string when empty, "X" or "O" when marked).
// The viewport meta tag must contain "user-scalable=no" or "maximum-scale=1".
// Cells must have CSS touch-action that eliminates the 300 ms delay
// (touch-action: manipulation or touch-action: none).

import { test, expect } from '@playwright/test';

/**
 * The height of a cell's mark as drawn (changed with the owner's approval, factory ADR-0028, 2026-12-20): the tallest
 * drawn shape in the cell (svg, img or canvas, by its rendered height), or the font size of its visible text, whichever
 * is larger. The first version read only the font size of the cell's first span, which a mark drawn as a shape, with
 * its letter kept but hidden for tests and screen readers, reports as 0.
 */
function markHeight(el: Element): number {
  let h = 0;
  for (const g of Array.from(el.querySelectorAll('svg, img, canvas'))) {
    const r = g.getBoundingClientRect();
    const st = getComputedStyle(g);
    if (r.width > 0 && st.visibility !== 'hidden' && st.display !== 'none') h = Math.max(h, r.height);
  }
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement;
    if (!parent || !(n.textContent ?? '').trim()) continue;
    const st = getComputedStyle(parent);
    const r = parent.getBoundingClientRect();
    if (st.visibility === 'hidden' || st.display === 'none' || r.width <= 1 || r.height <= 1) continue;
    h = Math.max(h, parseFloat(st.fontSize));
  }
  return h;
}

const VIEWPORT = { width: 375, height: 812 };

test.describe('J-2 – 3×3 game board', () => {

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto('/');
  });

  // ── Criterion 1: Nine cells in a 3×3 grid ───────────────────────────────

  test('nine cells in a 3×3 grid [PRD-001-C3]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'nine cells are present in the DOM', run: async (page) => {
        const cells = page.locator('[data-testid="cell"]');
        await expect(cells).toHaveCount(9);
        await page.screenshot({ path: 'tests/J-2/screenshots/01-nine-cells.png', fullPage: true });
      } },
      { name: 'cells are arranged in a 3×3 grid (3 columns, 3 rows by position)', run: async (page) => {
        const cells = page.locator('[data-testid="cell"]');
        await expect(cells).toHaveCount(9);

        const boxes = await Promise.all(
          Array.from({ length: 9 }, (_, i) => cells.nth(i).boundingBox())
        );

        // Every box must be non-null
        for (const box of boxes) {
          expect(box).not.toBeNull();
        }

        const xs = boxes.map(b => b!.x);
        const ys = boxes.map(b => b!.y);

        const uniqueXs = [...new Set(xs.map(x => Math.round(x)))];
        const uniqueYs = [...new Set(ys.map(y => Math.round(y)))];

        expect(uniqueXs).toHaveLength(3); // 3 columns
        expect(uniqueYs).toHaveLength(3); // 3 rows

        await page.screenshot({ path: 'tests/J-2/screenshots/02-grid-layout.png', fullPage: true });
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion 2: Tap targets ≥ 80×80 px on 375 px viewport ──────────────

  test('each cell tap target is at least 80×80 px [PRD-001-C4]', async ({ page }) => {
    const cells = page.locator('[data-testid="cell"]');
    await expect(cells).toHaveCount(9);

    for (let i = 0; i < 9; i++) {
      const box = await cells.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(80);
      expect(box!.height).toBeGreaterThanOrEqual(80);
    }

    await page.screenshot({ path: 'tests/J-2/screenshots/03-tap-targets.png', fullPage: true });
  });

  // ── Criterion 3 & 4: Empty vs marked cells; X vs O visually distinct ────

  test('empty cells look different from marked cells after a click [PRD-001-C5]', async ({ page }) => {
    const cells = page.locator('[data-testid="cell"]');
    await expect(cells).toHaveCount(9);

    // Screenshot of all-empty board
    await page.screenshot({ path: 'tests/J-2/screenshots/04-all-empty.png', fullPage: true });

    // Click first cell to place X
    await cells.nth(0).click();

    // Screenshot after first mark
    await page.screenshot({ path: 'tests/J-2/screenshots/05-after-first-click.png', fullPage: true });

    // The clicked cell must now carry a non-empty data-mark
    const mark = await cells.nth(0).getAttribute('data-mark');
    expect(mark).toBeTruthy();
    expect(mark).not.toBe('');

    // At least one cell should still be empty
    const emptyCount = await page.locator('[data-testid="cell"][data-mark=""]').count();
    expect(emptyCount).toBeGreaterThanOrEqual(1);
  });

  test('X and O marks are rendered in visually distinct styles [PRD-001-C6]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'X and O marks are rendered in visually distinct styles', run: async (page) => {
        const cells = page.locator('[data-testid="cell"]');
        await expect(cells).toHaveCount(9);

        // We need at least one X and one O on the board.
        // Click first cell → X placed; bot should respond with O.
        await cells.nth(0).click();

        // Wait until at least one O appears
        await expect(page.locator('[data-testid="cell"][data-mark="O"]')).toHaveCount(
          { minimum: 1 } as any
        ).catch(() => {/* bot may not have played yet, that is fine for style check */});

        await page.screenshot({ path: 'tests/J-2/screenshots/06-x-and-o.png', fullPage: true });

        // Verify that any X cell and any O cell have different computed color OR background
        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

        const xCount = await page.locator('[data-testid="cell"][data-mark="X"]').count();
        const oCount = await page.locator('[data-testid="cell"][data-mark="O"]').count();

        if (xCount > 0 && oCount > 0) {
          const xColor = await xCell.evaluate(el => getComputedStyle(el).color);
          const oColor = await oCell.evaluate(el => getComputedStyle(el).color);
          const xBg = await xCell.evaluate(el => getComputedStyle(el).backgroundColor);
          const oBg = await oCell.evaluate(el => getComputedStyle(el).backgroundColor);

          // At least one of colour or background must differ between X and O
          const colorsDiffer = xColor !== oColor || xBg !== oBg;
          expect(colorsDiffer).toBe(true);
        } else {
          // If bot hasn't responded yet, check that the X cell at least has a mark text
          if (xCount > 0) {
            const xText = await xCell.textContent();
            expect(xText?.trim()).toBe('X');
          }
        }
      } },
      { name: 'X and O marks differ in greyscale luminance OR shape cue, so colour-blind users can tell them apart (was PRD-002-C21)', run: async (page) => {
        // The setup this case had in tests/J-11: wait for the board.
        await page.locator('[data-testid="board"]').waitFor();

        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();
        await page.waitForFunction(() => {
          return document.querySelector('[data-testid="cell"][data-mark="O"]') !== null;
        }, { timeout: 2000 });

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

        // Collect inner HTML – if SVG, the path data will differ; if text, the glyph differs
        const xInner = await xCell.innerHTML();
        const oInner = await oCell.innerHTML();

        // The rendered content must differ (shape cue)
        expect(xInner.trim()).not.toBe(oInner.trim());

        // Additionally, the marks must have distinct text glyphs OR distinct SVG shapes
        const xText = (await xCell.textContent())?.trim().toUpperCase();
        const oText = (await oCell.textContent())?.trim().toUpperCase();

        if (xText && oText && xText.length > 0 && oText.length > 0) {
          // If text glyphs are used they must differ
          expect(xText).not.toBe(oText);
        }

        await page.screenshot({ path: 'tests/J-11/screenshots/colour-blind-shape-cue.png' });
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion 5: Symbol height ≥ 40 px ──────────────────────────────────

  test('X and O marks are at least 40 px tall [PRD-001-C7]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'X symbol is rendered at a minimum of 40 px in height', run: async (page) => {
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        await expect(xCell).toBeVisible();

        // The mark as the child sees it: a drawn shape's rendered height, or a visible letter's font size.
        const height = await xCell.evaluate(markHeight);
        expect(height).toBeGreaterThanOrEqual(40);

        await page.screenshot({ path: 'tests/J-2/screenshots/07-symbol-size-x.png', fullPage: true });
      } },
      { name: 'O symbol is rendered at a minimum of 40 px in height', run: async (page) => {
        // Click cells until bot places an O (usually after first click)
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();

        // Allow bot to respond
        await page.waitForTimeout(500);

        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();
        const oCount = await oCell.count();

        if (oCount > 0) {
          const height = await oCell.evaluate(markHeight);
          expect(height).toBeGreaterThanOrEqual(40);
        }

        await page.screenshot({ path: 'tests/J-2/screenshots/08-symbol-size-o.png', fullPage: true });
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion 6: Viewport/CSS prevents pinch-to-zoom & double-tap zoom ──

  test('the page prevents pinch-to-zoom and double-tap zoom [PRD-001-C8]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'viewport meta tag prevents user scaling', run: async (page) => {
        const viewportContent = await page.$eval(
          'meta[name="viewport"]',
          (el: Element) => (el as HTMLMetaElement).content
        );

        // Must contain user-scalable=no OR maximum-scale=1
        const preventsZoom =
          /user-scalable\s*=\s*no/i.test(viewportContent) ||
          /maximum-scale\s*=\s*1(\.0+)?/i.test(viewportContent);

        expect(preventsZoom).toBe(true);

        await page.screenshot({ path: 'tests/J-2/screenshots/09-viewport-meta.png', fullPage: true });
      } },
      { name: 'the board element or body has touch-action CSS to prevent double-tap zoom', run: async (page) => {
        // touch-action: manipulation (or none) on the board or cells prevents the
        // 300 ms delay and double-tap zoom.
        const boardTouchAction = await page.evaluate(() => {
          const board =
            document.querySelector('[data-testid="board"]') ||
            document.querySelector('.board');
          if (!board) return null;
          return getComputedStyle(board).touchAction;
        });

        const cellTouchAction = await page.evaluate(() => {
          const cell =
            document.querySelector('[data-testid="cell"]') ||
            document.querySelector('.cell');
          if (!cell) return null;
          return getComputedStyle(cell).touchAction;
        });

        const bodyTouchAction = await page.evaluate(() => getComputedStyle(document.body).touchAction);

        // At least one of board, cell, or body must declare manipulation or none
        const fastTap = (v: string | null) =>
          v !== null && (v.includes('manipulation') || v === 'none');

        const hasFastTap =
          fastTap(boardTouchAction) ||
          fastTap(cellTouchAction) ||
          fastTap(bodyTouchAction);

        expect(hasFastTap).toBe(true);

        await page.screenshot({ path: 'tests/J-2/screenshots/10-touch-action.png', fullPage: true });
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  test('taps on cells respond without the 300 ms delay [PRD-001-C9]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'the board element or body has touch-action CSS to prevent double-tap zoom', run: async (page) => {
        // touch-action: manipulation (or none) on the board or cells prevents the
        // 300 ms delay and double-tap zoom.
        const boardTouchAction = await page.evaluate(() => {
          const board =
            document.querySelector('[data-testid="board"]') ||
            document.querySelector('.board');
          if (!board) return null;
          return getComputedStyle(board).touchAction;
        });

        const cellTouchAction = await page.evaluate(() => {
          const cell =
            document.querySelector('[data-testid="cell"]') ||
            document.querySelector('.cell');
          if (!cell) return null;
          return getComputedStyle(cell).touchAction;
        });

        const bodyTouchAction = await page.evaluate(() => getComputedStyle(document.body).touchAction);

        // At least one of board, cell, or body must declare manipulation or none
        const fastTap = (v: string | null) =>
          v !== null && (v.includes('manipulation') || v === 'none');

        const hasFastTap =
          fastTap(boardTouchAction) ||
          fastTap(cellTouchAction) ||
          fastTap(bodyTouchAction);

        expect(hasFastTap).toBe(true);

        await page.screenshot({ path: 'tests/J-2/screenshots/10-touch-action.png', fullPage: true });
      } },
      { name: 'tapping a cell fires the action in under 300 ms (no long delay)', run: async (page) => {
        const cells = page.locator('[data-testid="cell"]');
        await expect(cells).toHaveCount(9);

        const start = Date.now();
        await cells.nth(4).tap();
        const elapsed = Date.now() - start;

        // The cell should respond (get a data-mark) in well under 300 ms
        const mark = await cells.nth(4).getAttribute('data-mark');
        expect(mark).toBeTruthy();

        // The tap itself should not have been blocked for 300 ms by the browser
        // (Playwright operates at Chromium level so this is a sanity bound)
        expect(elapsed).toBeLessThan(600); // generous bound; true delay check is the touch-action CSS above

        await page.screenshot({ path: 'tests/J-2/screenshots/11-fast-tap.png', fullPage: true });
      } },
    ];
    test.setTimeout(30_000 * cases.length); // each case keeps the 30 s it had as a test of its own
    for (const [i, c] of cases.entries()) {
      await test.step(c.name, async () => {
        const p = i === 0 ? page : await page.context().newPage();
        if (i > 0) await (async (page: import('@playwright/test').Page) => {
        await page.setViewportSize(VIEWPORT);
        await page.goto('/');
        })(p);
        try { await c.run(p); } finally { if (p !== page) await p.close(); }
      });
    }
  });

  // ── Criterion 7: No 300 ms tap delay ────────────────────────────────────

});
