// Contract:
// src/main.ts (already exists) renders into #app.
// J-7 requires:
//   - (The game name heading was J-7#1; v8 replaced it, owner-confirmed: J-32 checks that no title is shown.)
//   - An invitation graphic/phrase, e.g. <div data-testid="tap-invitation"> visible before the first move
//   - The invitation is hidden/removed after the first move
//   - After play-again (data-testid="new-game") is clicked and before the first move, the invitation is visible again

import { test, expect } from '@playwright/test';
import path from 'node:path';

test.describe('J-7: Welcome header and tap-to-start invitation', () => {

  test('an invitation graphic is visible before the first move [PRD-002-C2]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'invitation graphic is visible before first move', run: async (page) => {
        await page.goto('/');

        const invitation = page.locator('[data-testid="tap-invitation"]');
        await expect(invitation).toBeVisible();

        // The invitation must have some meaningful text or content
        const invitationText = await invitation.textContent();
        // Should be non-empty (a phrase or label inviting the child)
        expect(invitationText!.trim().length).toBeGreaterThan(0);

        await page.screenshot({ path: 'tests/J-7/screenshots/02-invitation-visible-before-move.png', fullPage: true });
      } },
      { name: 'invitation graphic has visible dimensions before first move', run: async (page) => {
        await page.goto('/');

        const invitation = page.locator('[data-testid="tap-invitation"]');
        await expect(invitation).toBeVisible();

        const box = await invitation.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);

        await page.screenshot({ path: 'tests/J-7/screenshots/09-invitation-dimensions.png', fullPage: true });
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

  test('the invitation graphic is hidden after the first move and does not reappear during play [PRD-002-C3]', async ({ page }) => {
    // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
    // Each case after the first runs on a fresh page; test.step names the case that fails.
    const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
      { name: 'invitation graphic is hidden or replaced after the first move', run: async (page) => {
        await page.goto('/');

        // Confirm invitation is initially visible
        const invitation = page.locator('[data-testid="tap-invitation"]');
        await expect(invitation).toBeVisible();

        // Make first move by clicking the first cell
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();

        // Invitation must now be hidden or removed from the DOM
        // Either not visible or not attached
        const isVisible = await invitation.isVisible().catch(() => false);
        expect(isVisible).toBe(false);

        await page.screenshot({ path: 'tests/J-7/screenshots/03-invitation-hidden-after-move.png', fullPage: true });
      } },
      { name: 'invitation graphic does not reappear during ongoing play', run: async (page) => {
        await page.goto('/');

        const invitation = page.locator('[data-testid="tap-invitation"]');

        // Make first move
        const cells = page.locator('[data-testid="cell"]');
        await cells.nth(0).click();

        // Wait briefly for bot move
        await page.waitForTimeout(400);

        // Invitation must still be hidden mid-game
        const isVisible = await invitation.isVisible().catch(() => false);
        expect(isVisible).toBe(false);

        // Make second move if the game is still going
        const secondCell = cells.nth(1);
        const secondMark = await secondCell.getAttribute('data-mark');
        if (secondMark === '') {
          await secondCell.click();
          await page.waitForTimeout(400);
        }

        const isVisibleAfterSecond = await invitation.isVisible().catch(() => false);
        expect(isVisibleAfterSecond).toBe(false);

        await page.screenshot({ path: 'tests/J-7/screenshots/04-invitation-stays-hidden-during-play.png', fullPage: true });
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

  test('invitation graphic reappears after play-again, before first move of new game [PRD-002-C4]', async ({ page }) => {
    await page.goto('/');

    const invitation = page.locator('[data-testid="tap-invitation"]');
    const cells = page.locator('[data-testid="cell"]');

    // Make first move to hide invitation
    await cells.nth(0).click();

    // Confirm hidden
    const hiddenAfterMove = await invitation.isVisible().catch(() => false);
    expect(hiddenAfterMove).toBe(false);

    await page.screenshot({ path: 'tests/J-7/screenshots/05-invitation-hidden-mid-game.png', fullPage: true });

    // Click play-again / new-game button
    const newGameBtn = page.locator('[data-testid="new-game"]');
    await newGameBtn.click();

    // After reset, before any move, invitation must be visible again
    await expect(invitation).toBeVisible();

    await page.screenshot({ path: 'tests/J-7/screenshots/06-invitation-visible-after-new-game.png', fullPage: true });
  });

});
