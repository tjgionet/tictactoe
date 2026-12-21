// Contract:
// The app is served at the base URL by `npm start`.
// After a game ends, the page shows:
//   - [data-testid="result-announcement"] – the result message
//   - [data-testid="new-game"]             – the play-again button
// Other interactive elements include the board cells ([data-testid="cell"]).
// The play-again button must be more visually prominent than any other
// interactive element once the game ends (larger rendered area, or larger
// font-size / visual weight).
// Clicking [data-testid="new-game"] resets the board (all cells empty).
// On a 375 px wide viewport the play-again button must be fully in-viewport
// without scrolling.

import { test, expect } from '@playwright/test';

// Helper: reach a finished game by pinning Math.random so the bot always
// picks the first available empty cell, then playing moves until someone wins
// or the board is full.
async function reachGameOver(page: import('@playwright/test').Page) {
  // Pin Math.random to always return 0 so bot picks the lowest-index empty cell.
  await page.addInitScript(() => {
    (window as any).Math = Object.assign({}, Math, { random: () => 0 });
  });
  await page.goto('/');

  // Play moves: X always picks the lowest-index empty cell too.
  // With random=0 the bot also picks lowest empty.
  // Sequence (0-indexed): X→0, O→1, X→2, O→3, X→4, O→5, X→6 → X wins (0,2,4 is not a line).
  // Let's think: lines are [0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]
  // X:0 O:1 X:2 O:3 X:4 O:5 X:6 → check X on [0,2,4]? no. [0,3,6]? yes! X wins after move 7.
  // Moves: click 0 (X), bot→1(O), click 2(X), bot→3(O), click 4(X), bot→5(O), click 6(X) → [0,3,6] X wins.

  const cells = page.locator('[data-testid="cell"]');

  // Click cell 0
  await cells.nth(0).click();
  // Wait for bot move (cell 1 should be O)
  await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  // Click cell 2
  await cells.nth(2).click();
  await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  // Click cell 4
  await cells.nth(4).click();
  await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });

  // Click cell 6 → X wins via [0,3,6]
  await cells.nth(6).click();

  // Wait for result to appear
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });
}

test.describe('J-13: play-again button prominence after game ends', () => {

  test('play-again button is larger than any other interactive element after game ends', async ({ page }) => {
    await reachGameOver(page);

    await page.screenshot({ path: 'tests/J-13/screenshots/game-over-state.png', fullPage: true });

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();
    const btnBox = await btn.boundingBox();
    expect(btnBox).not.toBeNull();
    const btnArea = btnBox!.width * btnBox!.height;

    // All cells are interactive elements on screen; measure the largest one.
    const cells = page.locator('[data-testid="cell"]');
    const count = await cells.count();
    let maxCellArea = 0;
    for (let i = 0; i < count; i++) {
      const box = await cells.nth(i).boundingBox();
      if (box) {
        const area = box.width * box.height;
        if (area > maxCellArea) maxCellArea = area;
      }
    }

    // The play-again button's rendered area must exceed every cell's area.
    expect(btnArea).toBeGreaterThan(maxCellArea);
  });

  test('result announcement is visible at the same time as the play-again button', async ({ page }) => {
    await reachGameOver(page);

    const resultEl = page.locator('[data-testid="result-announcement"]');
    const btnEl = page.locator('[data-testid="new-game"]');

    await expect(resultEl).toBeVisible();
    await expect(btnEl).toBeVisible();

    await page.screenshot({ path: 'tests/J-13/screenshots/result-and-button-together.png', fullPage: true });

    // Both are within the viewport simultaneously (no scrolling required to see either).
    const resultBox = await resultEl.boundingBox();
    const btnBox = await btnEl.boundingBox();
    const viewportSize = page.viewportSize();

    expect(resultBox).not.toBeNull();
    expect(btnBox).not.toBeNull();
    expect(viewportSize).not.toBeNull();

    // Result must be within viewport height
    expect(resultBox!.y).toBeGreaterThanOrEqual(0);
    expect(resultBox!.y + resultBox!.height).toBeLessThanOrEqual(viewportSize!.height);

    // Button must be within viewport height
    expect(btnBox!.y).toBeGreaterThanOrEqual(0);
    expect(btnBox!.y + btnBox!.height).toBeLessThanOrEqual(viewportSize!.height);
  });

  test('one tap on play-again button starts a new game (all cells empty, result hidden)', async ({ page }) => {
    await reachGameOver(page);

    await page.screenshot({ path: 'tests/J-13/screenshots/before-play-again.png', fullPage: true });

    const btn = page.locator('[data-testid="new-game"]');
    await btn.click();

    await page.screenshot({ path: 'tests/J-13/screenshots/after-play-again.png', fullPage: true });

    // Result should be hidden
    const resultEl = page.locator('[data-testid="result-announcement"]');
    await expect(resultEl).toBeHidden();

    // All cells should be empty
    const cells = page.locator('[data-testid="cell"]');
    const count = await cells.count();
    expect(count).toBe(9);
    for (let i = 0; i < count; i++) {
      await expect(cells.nth(i)).toHaveAttribute('data-mark', '');
    }
  });

  test('play-again button label uses only simple words or is accompanied by a picture/emoji', async ({ page }) => {
    await reachGameOver(page);

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();

    const btnText = await btn.textContent();
    expect(btnText).not.toBeNull();

    // The button text should contain simple words: "Play" and/or "Again" (five-year-old vocabulary)
    // OR contain an emoji/picture symbol.
    // We check that either:
    //   (a) the text includes at least one of the simple words: play, again, go, yes, more, new, start, try
    //   (b) the text/content includes an emoji or the button contains an SVG/img child element.
    const lowerText = btnText!.toLowerCase();
    const hasFriendlyWord = /play|again|go|yes|more|new|start|try/.test(lowerText);

    // Check for SVG icon child
    const hasSvg = await btn.locator('svg').count() > 0;
    // Check for emoji character (a simple heuristic: non-ASCII printable with codepoint > 0x2000)
    const hasEmoji = /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}]/u.test(btnText!);

    expect(hasFriendlyWord || hasSvg || hasEmoji).toBe(true);

    await page.screenshot({ path: 'tests/J-13/screenshots/button-label.png' });
  });

  test('on 375 px wide viewport play-again button is fully visible without scrolling and most prominent', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    await reachGameOver(page);

    await page.screenshot({ path: 'tests/J-13/screenshots/mobile-375-game-over.png', fullPage: false });

    const btn = page.locator('[data-testid="new-game"]');
    await expect(btn).toBeVisible();

    const btnBox = await btn.boundingBox();
    expect(btnBox).not.toBeNull();

    const viewportSize = page.viewportSize();
    expect(viewportSize).not.toBeNull();

    // Button must be fully within viewport (no scrolling needed)
    expect(btnBox!.x).toBeGreaterThanOrEqual(0);
    expect(btnBox!.y).toBeGreaterThanOrEqual(0);
    expect(btnBox!.x + btnBox!.width).toBeLessThanOrEqual(viewportSize!.width + 1); // +1 for rounding
    expect(btnBox!.y + btnBox!.height).toBeLessThanOrEqual(viewportSize!.height + 1);

    // Button area must exceed any cell's area on this viewport
    const btnArea = btnBox!.width * btnBox!.height;
    const cells = page.locator('[data-testid="cell"]');
    const count = await cells.count();
    let maxCellArea = 0;
    for (let i = 0; i < count; i++) {
      const box = await cells.nth(i).boundingBox();
      if (box) {
        const area = box.width * box.height;
        if (area > maxCellArea) maxCellArea = area;
      }
    }

    expect(btnArea).toBeGreaterThan(maxCellArea);

    await page.screenshot({ path: 'tests/J-13/screenshots/mobile-375-button-prominent.png', fullPage: false });
  });

  test('play-again button is more prominent before game ends too – control: during game it may be smaller', async ({ page }) => {
    // This is the contrast test: before game ends, the button does not need to dominate.
    // After game ends it must. We verify the button's size GROWS or was already largest.
    // Specifically: the rendered area of the button after game-over >= its area during play.
    await page.addInitScript(() => {
      (window as any).Math = Object.assign({}, Math, { random: () => 0 });
    });
    await page.goto('/');

    const btn = page.locator('[data-testid="new-game"]');
    const beforeBox = await btn.boundingBox();
    expect(beforeBox).not.toBeNull();
    const beforeArea = beforeBox!.width * beforeBox!.height;

    await page.screenshot({ path: 'tests/J-13/screenshots/button-before-game-over.png' });

    // Now reach game over
    const cells = page.locator('[data-testid="cell"]');
    await cells.nth(0).click();
    await expect(cells.nth(1)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
    await cells.nth(2).click();
    await expect(cells.nth(3)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
    await cells.nth(4).click();
    await expect(cells.nth(5)).toHaveAttribute('data-mark', 'O', { timeout: 2000 });
    await cells.nth(6).click();
    await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: 2000 });

    const afterBox = await btn.boundingBox();
    expect(afterBox).not.toBeNull();
    const afterArea = afterBox!.width * afterBox!.height;

    await page.screenshot({ path: 'tests/J-13/screenshots/button-after-game-over.png' });

    // After game ends, the button must be at least as large as before,
    // and must exceed the cell area (already tested above, here we confirm growth direction).
    expect(afterArea).toBeGreaterThanOrEqual(beforeArea);
  });

});
