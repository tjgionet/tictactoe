// Contract:
// src/main.ts (already exists) renders into #app.
// J-7 requires:
//   - A game name heading, e.g. <h1 data-testid="game-title"> containing "Tic Tac Toe" (or similar)
//   - An invitation graphic/phrase, e.g. <div data-testid="tap-invitation"> visible before the first move
//   - The invitation is hidden/removed after the first move
//   - After play-again (data-testid="new-game") is clicked and before the first move, the invitation is visible again

import { test, expect } from '@playwright/test';
import path from 'node:path';

test.describe('J-7: Welcome header and tap-to-start invitation', () => {

  test('game name is visible before first move', async ({ page }) => {
    await page.goto('/');

    // The game title element must exist and be visible
    const title = page.locator('[data-testid="game-title"]');
    await expect(title).toBeVisible();

    // Must contain the game name
    const titleText = await title.textContent();
    expect(titleText?.toLowerCase()).toContain('tic tac toe');

    await page.screenshot({ path: 'tests/J-7/screenshots/01-game-title-visible.png', fullPage: true });
  });

  test('invitation graphic is visible before first move', async ({ page }) => {
    await page.goto('/');

    const invitation = page.locator('[data-testid="tap-invitation"]');
    await expect(invitation).toBeVisible();

    // The invitation must have some meaningful text or content
    const invitationText = await invitation.textContent();
    // Should be non-empty (a phrase or label inviting the child)
    expect(invitationText!.trim().length).toBeGreaterThan(0);

    await page.screenshot({ path: 'tests/J-7/screenshots/02-invitation-visible-before-move.png', fullPage: true });
  });

  test('invitation graphic is hidden or replaced after the first move', async ({ page }) => {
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
  });

  test('invitation graphic does not reappear during ongoing play', async ({ page }) => {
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
  });

  test('invitation graphic reappears after play-again, before first move of new game', async ({ page }) => {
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

  test('game title is visible at all times (during and after play)', async ({ page }) => {
    await page.goto('/');

    const title = page.locator('[data-testid="game-title"]');

    // Visible before move
    await expect(title).toBeVisible();

    // Make a move
    const cells = page.locator('[data-testid="cell"]');
    await cells.nth(0).click();
    await page.waitForTimeout(400);

    // Still visible after move
    await expect(title).toBeVisible();

    await page.screenshot({ path: 'tests/J-7/screenshots/07-title-visible-after-move.png', fullPage: true });

    // Click new game
    const newGameBtn = page.locator('[data-testid="new-game"]');
    await newGameBtn.click();

    // Still visible after reset
    await expect(title).toBeVisible();

    await page.screenshot({ path: 'tests/J-7/screenshots/08-title-visible-after-reset.png', fullPage: true });
  });

  test('invitation graphic has visible dimensions before first move', async ({ page }) => {
    await page.goto('/');

    const invitation = page.locator('[data-testid="tap-invitation"]');
    await expect(invitation).toBeVisible();

    const box = await invitation.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);

    await page.screenshot({ path: 'tests/J-7/screenshots/09-invitation-dimensions.png', fullPage: true });
  });

});
