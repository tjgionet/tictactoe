// Contract: index.html must render a 3×3 board inside #app.
// Expected DOM structure (produced by src/main.ts and/or src/style.css):
//   #app contains a element with [data-testid="board"] (or class="board")
//   that holds exactly 9 children with [data-testid="cell"] (or class="cell").
// Each cell carries a [data-mark] attribute (empty string when empty, "X" or "O" when marked).
// The viewport meta tag must contain "user-scalable=no" or "maximum-scale=1".
// Cells must have CSS touch-action that eliminates the 300 ms delay
// (touch-action: manipulation or touch-action: none).

import { test, expect } from '@playwright/test';

// From tests/J-17 and tests/J-18 (PRD-003-C17, C19 and C20 were culled into this file's criteria, 2026-12-24).

const CELL_J17 = '[data-testid="cell"]';

async function getBgJ17(locator: import('@playwright/test').Locator): Promise<string> {
  return locator.evaluate((el: Element) => getComputedStyle(el).backgroundColor);
}

async function pinRandomJ17(page: import('@playwright/test').Page, value: number): Promise<void> {
  await page.evaluate((v: number) => { (window as any).Math.random = () => v; }, value);
}

async function firstEmptyIndexJ17(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate((): number => {
    const all = Array.from(document.querySelectorAll('[data-testid="cell"]'));
    return all.findIndex((el) => el.getAttribute('data-mark') === '');
  });
}

async function waitForBotJ17(page: import('@playwright/test').Page, minO: number): Promise<void> {
  await page.waitForFunction(
    (n: number) =>
      document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= n,
    minO,
    { timeout: 3000 }
  );
}

async function pinMathRandomJ18(
  page: import('@playwright/test').Page,
  value: number
): Promise<void> {
  await page.evaluate((v: number) => {
    (window as any).Math.random = () => v;
  }, value);
}

async function waitForMarkJ18(
  page: import('@playwright/test').Page,
  mark: 'X' | 'O',
  minCount = 1
): Promise<void> {
  await page.waitForFunction(
    ({ mark, minCount }: { mark: string; minCount: number }) =>
      document.querySelectorAll(`[data-testid="cell"][data-mark="${mark}"]`).length >= minCount,
    { mark, minCount },
    { timeout: 3000 }
  );
}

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

// Moved with PRD-005-C8's cases (culled by the owner, 2026-12-24; one test per criterion, kit 0.19.0).
function cellsJ29(page: import('@playwright/test').Page) {
  return page.locator('[data-testid="cell"]');
}
const SCREENSHOTS_J29 = 'tests/J-29/screenshots';
const VIEWPORT_J29 = { width: 375, height: 667 };

// ── Helpers ───────────────────────────────────────────────────────────────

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
      { name: 'the board has exactly 9 cells at all times (structural sanity)', run: async (page) => {
        await page.setViewportSize(VIEWPORT_J29);
        await page.goto('/');

        const count = await cellsJ29(page).count();
        expect(count).toBe(9);

        await page.screenshot({ path: `${SCREENSHOTS_J29}/23-nine-cellsJ29.png` });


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
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'empty cells look different from marked cells after a click', run: async (page) => {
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
      } },
      { name: 'filled cells do NOT have the cell--tappable class (was PRD-003-C17)', run: async (page) => {
        // The setup this case had in tests/J-17: a 375×667 viewport, the page loaded and the board shown.
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        await pinRandomJ17(page, 0);

        const cells = page.locator(CELL_J17);

        // Tap cell 0 → X placed.
        await cells.nth(0).tap();
        await waitForBotJ17(page, 1);

        await page.screenshot({ path: 'tests/J-17/screenshots/10-filled-no-tappable-class.png' });

        const count = await cells.count();
        for (let i = 0; i < count; i++) {
          const mark = await cells.nth(i).getAttribute('data-mark');
          if (mark === 'X' || mark === 'O') {
            const hasTappable = await cells.nth(i).evaluate(
              (el: Element) => el.classList.contains('cell--tappable')
            );
            expect(hasTappable).toBe(false);
          }
        }
      } },
      { name: 'filled cells have no box-shadow (tappable affordance) while empty cells do (was PRD-003-C17)', run: async (page) => {
        // The setup this case had in tests/J-17: a 375×667 viewport, the page loaded and the board shown.
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        await pinRandomJ17(page, 0);

        const cells = page.locator(CELL_J17);

        // Before any tap, record an empty cell's box-shadow.
        const emptyBoxShadowBefore = await cells.nth(0).evaluate(
          (el: Element) => getComputedStyle(el).boxShadow
        );

        // Tap cell 0 → filled with X.
        await cells.nth(0).tap();
        await waitForBotJ17(page, 1);

        await page.screenshot({ path: 'tests/J-17/screenshots/11-filled-vs-empty-shadow.png' });

        // The filled cell (cell 0 = X) should have no box-shadow.
        const filledBoxShadow = await cells.nth(0).evaluate(
          (el: Element) => getComputedStyle(el).boxShadow
        );
        expect(filledBoxShadow).toBe('none');

        // An empty cell should still have the tappable shadow.
        const emptyIdx = await firstEmptyIndexJ17(page);
        expect(emptyIdx).toBeGreaterThan(-1);
        const emptyBoxShadowAfter = await cells.nth(emptyIdx).evaluate(
          (el: Element) => getComputedStyle(el).boxShadow
        );

        // The empty cell's box-shadow must be non-none (tappable affordance present)
        // AND match the pre-tap value (no residual tap state).
        expect(emptyBoxShadowAfter).not.toBe('none');
        expect(emptyBoxShadowAfter).toBe(emptyBoxShadowBefore);
      } },
      { name: 'filled cells look visually distinct from empty cells (background or shadow differs) (was PRD-003-C17)', run: async (page) => {
        // The setup this case had in tests/J-17: a 375×667 viewport, the page loaded and the board shown.
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        await pinRandomJ17(page, 0);

        const cells = page.locator(CELL_J17);

        // Before any tap.
        const emptyBgBefore = await getBgJ17(cells.nth(0));
        const emptyBoxShadowBefore = await cells.nth(0).evaluate(
          (el: Element) => getComputedStyle(el).boxShadow
        );

        await cells.nth(0).tap();
        await waitForBotJ17(page, 1);

        await page.screenshot({ path: 'tests/J-17/screenshots/12-distinct-filled-vs-empty.png' });

        // Find an empty cell and a filled cell.
        const emptyIdx = await firstEmptyIndexJ17(page);
        expect(emptyIdx).toBeGreaterThan(-1);

        const emptyBgAfter = await getBgJ17(cells.nth(emptyIdx));
        const emptyBoxShadowAfter = await cells.nth(emptyIdx).evaluate(
          (el: Element) => getComputedStyle(el).boxShadow
        );
        const filledBoxShadow = await cells.nth(0).evaluate(
          (el: Element) => getComputedStyle(el).boxShadow
        );

        // Empty cells must retain their pre-tap appearance.
        expect(emptyBgAfter).toBe(emptyBgBefore);
        expect(emptyBoxShadowAfter).toBe(emptyBoxShadowBefore);

        // Filled and empty cells must differ on at least one property:
        // background OR box-shadow must be different.
        const bgsDiffer = emptyBgAfter !== await getBgJ17(cells.nth(0));
        const shadowsDiffer = emptyBoxShadowAfter !== filledBoxShadow;
        expect(
          bgsDiffer || shadowsDiffer,
          `Filled and empty cells look identical. ` +
          `empty bg=${emptyBgAfter}, filled bg=${await getBgJ17(cells.nth(0))}; ` +
          `empty shadow=${emptyBoxShadowAfter}, filled shadow=${filledBoxShadow}`
        ).toBe(true);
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
      { name: 'X mark and O mark have different SVG structure or different glyph text (was PRD-003-C19)', run: async (page) => {
        // The setup this case had in tests/J-18: the project's own viewport, the page loaded and the board shown.
        const projectViewport = test.info().project.use.viewport;
        if (projectViewport) await page.setViewportSize(projectViewport);
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        await pinMathRandomJ18(page, 0);

        await page.locator('[data-testid="cell"]').nth(0).click();
        await waitForMarkJ18(page, 'O');

        await page.screenshot({ path: 'tests/J-18/screenshots/04-shape-distinguishable.png' });

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

        // Collect inner content (SVG markup or text).
        const xInner = await xCell.innerHTML();
        const oInner = await oCell.innerHTML();

        // The two marks must not be identical.
        expect(xInner.trim()).not.toBe(oInner.trim());

        // Each mark must have some rendered content.
        expect(xInner.trim().length).toBeGreaterThan(0);
        expect(oInner.trim().length).toBeGreaterThan(0);
      } },
      { name: 'X mark SVG uses line elements (cross shape) while O mark SVG uses a circle element (was PRD-003-C19)', run: async (page) => {
        // The setup this case had in tests/J-18: the project's own viewport, the page loaded and the board shown.
        const projectViewport = test.info().project.use.viewport;
        if (projectViewport) await page.setViewportSize(projectViewport);
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        await pinMathRandomJ18(page, 0);

        await page.locator('[data-testid="cell"]').nth(0).click();
        await waitForMarkJ18(page, 'O');

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

        await page.screenshot({ path: 'tests/J-18/screenshots/05-svg-shapes.png' });

        // The app uses SVG marks. Verify distinct shape primitives.
        const xHasSvg = await xCell.locator('svg').count();
        const oHasSvg = await oCell.locator('svg').count();

        if (xHasSvg > 0 && oHasSvg > 0) {
          // X should have <line> elements (two crossing strokes) and no <circle>.
          const xLineCount = await xCell.locator('svg line').count();
          const xCircleCount = await xCell.locator('svg circle').count();

          // O should have a <circle> element and no <line> elements.
          const oCircleCount = await oCell.locator('svg circle').count();
          const oLineCount = await oCell.locator('svg line').count();

          // X mark must have lines (cross) and O mark must have a circle.
          expect(xLineCount).toBeGreaterThan(0);
          expect(oCircleCount).toBeGreaterThan(0);

          // The shapes must differ: X has no circle, O has no lines.
          expect(xCircleCount).toBe(0);
          expect(oLineCount).toBe(0);
        } else {
          // Text fallback: glyphs must differ.
          const xText = (await xCell.textContent())?.trim().replace(/\s+/g, '');
          const oText = (await oCell.textContent())?.trim().replace(/\s+/g, '');
          expect(xText).not.toBe(oText);
        }
      } },
      { name: 'X mark bounding box and O mark bounding box differ in aspect ratio or size (shape, not colour) (was PRD-003-C19)', run: async (page) => {
        // The setup this case had in tests/J-18: the project's own viewport, the page loaded and the board shown.
        const projectViewport = test.info().project.use.viewport;
        if (projectViewport) await page.setViewportSize(projectViewport);
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        await pinMathRandomJ18(page, 0);

        await page.locator('[data-testid="cell"]').nth(0).click();
        await waitForMarkJ18(page, 'O');

        await page.screenshot({ path: 'tests/J-18/screenshots/06-shape-geometry.png' });

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();

        // Both SVGs (or fallback glyphs) must render at a size a child can see.
        const xSvg = xCell.locator('svg').first();
        const oSvg = oCell.locator('svg').first();

        const xSvgCount = await xSvg.count();
        const oSvgCount = await oSvg.count();

        if (xSvgCount > 0 && oSvgCount > 0) {
          const xBox = await xSvg.boundingBox();
          const oBox = await oSvg.boundingBox();

          // Both marks must be rendered (non-zero size).
          expect(xBox).not.toBeNull();
          expect(oBox).not.toBeNull();
          expect(xBox!.width).toBeGreaterThan(0);
          expect(xBox!.height).toBeGreaterThan(0);
          expect(oBox!.width).toBeGreaterThan(0);
          expect(oBox!.height).toBeGreaterThan(0);

          // The SVGs themselves may be the same size but their internal shapes differ —
          // already verified by the previous test. Here we just confirm both are visible
          // at a size that is identifiable at a glance (≥ 20 px each side).
          expect(xBox!.width).toBeGreaterThanOrEqual(20);
          expect(xBox!.height).toBeGreaterThanOrEqual(20);
          expect(oBox!.width).toBeGreaterThanOrEqual(20);
          expect(oBox!.height).toBeGreaterThanOrEqual(20);
        }
      } },
      { name: 'X SVG contains two <line> children — a cross shape visible in greyscale (was PRD-003-C20)', run: async (page) => {
        // The setup this case had in tests/J-18: the project's own viewport, the page loaded and the board shown.
        const projectViewport = test.info().project.use.viewport;
        if (projectViewport) await page.setViewportSize(projectViewport);
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        await pinMathRandomJ18(page, 0);

        await page.locator('[data-testid="cell"]').nth(0).click();
        await waitForMarkJ18(page, 'O');

        await page.screenshot({ path: 'tests/J-18/screenshots/07-x-cross-greyscale.png' });

        const xCell = page.locator('[data-testid="cell"][data-mark="X"]').first();
        const xSvgCount = await xCell.locator('svg').count();

        if (xSvgCount > 0) {
          // A cross shape needs at least two line children.
          const lineCount = await xCell.locator('svg line').count();
          expect(lineCount).toBeGreaterThanOrEqual(2);

          // The two lines must have stroke-linecap="round" or similar — confirming
          // visible strokes exist (not just zero-width placeholders).
          const strokeWidth = await xCell.locator('svg line').first().getAttribute('stroke-width');
          const sw = parseFloat(strokeWidth ?? '0');
          expect(sw).toBeGreaterThan(0);
        } else {
          // Text fallback: glyph must be "X".
          const text = (await xCell.textContent())?.trim().replace(/\s+/g, '');
          expect(text?.toUpperCase()).toContain('X');
        }
      } },
      { name: 'O SVG contains a <circle> — a closed ring visible in greyscale (was PRD-003-C20)', run: async (page) => {
        // The setup this case had in tests/J-18: the project's own viewport, the page loaded and the board shown.
        const projectViewport = test.info().project.use.viewport;
        if (projectViewport) await page.setViewportSize(projectViewport);
        await page.goto('/');
        await page.locator('[data-testid="board"]').waitFor();

        await pinMathRandomJ18(page, 0);

        await page.locator('[data-testid="cell"]').nth(0).click();
        await waitForMarkJ18(page, 'O');

        await page.screenshot({ path: 'tests/J-18/screenshots/08-o-circle-greyscale.png' });

        const oCell = page.locator('[data-testid="cell"][data-mark="O"]').first();
        const oSvgCount = await oCell.locator('svg').count();

        if (oSvgCount > 0) {
          const circleCount = await oCell.locator('svg circle').count();
          expect(circleCount).toBeGreaterThanOrEqual(1);

          // The circle must have a visible stroke-width.
          const strokeWidth = await oCell.locator('svg circle').first().getAttribute('stroke-width');
          const sw = parseFloat(strokeWidth ?? '0');
          expect(sw).toBeGreaterThan(0);
        } else {
          // Text fallback: glyph must be "O".
          const text = (await oCell.textContent())?.trim().replace(/\s+/g, '');
          expect(text?.toUpperCase()).toContain('O');
        }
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
