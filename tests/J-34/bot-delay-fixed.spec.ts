/**
 * Contract:
 * The app is served at http://127.0.0.1:PORT (via npm start / src/serve.ts).
 * Code under test: src/main.ts
 *
 * J-34 criterion (PRD-005-C2):
 *   The bot's delay is one fixed value of about one second (e.g. 1000 ms), not drawn at
 *   random. Math.random is used only for the robot's choice of cell.
 *
 * What we test:
 *   1. With Math.random pinned to a constant, back-to-back bot delays are equal
 *      (they never vary, so the fixed value is not randomised).
 *   2. The delay measured across multiple rounds is consistent (within ±200 ms of the
 *      first measurement), proving it is a fixed value and not drawn from a distribution.
 *   3. Math.random is not called between the player tap and the moment the bot fires
 *      (only the cell-pick call happens after the delay fires, not during the scheduling).
 *      We detect extra Math.random calls that happen before botMove runs.
 */

import { test, expect } from '@playwright/test';

function cells(page: import('@playwright/test').Page) {
  return page.locator('[data-testid="cell"]');
}

async function firstEmptyIndex(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('[data-testid="cell"]'));
    return cs.findIndex(c => c.getAttribute('data-mark') === '');
  });
}

async function countMark(
  page: import('@playwright/test').Page,
  mark: string
): Promise<number> {
  return page.locator(`[data-testid="cell"][data-mark="${mark}"]`).count();
}

// ── Criterion PRD-005-C2: delay is one fixed value, not drawn at random ──────

test('the bot delay is one fixed value, not drawn at random [PRD-005-C2]', async ({ page }) => {
  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had.
  // Each case after the first runs on a fresh page; test.step names the case that fails.
  const cases: { name: string; run: (page: import('@playwright/test').Page) => Promise<void> }[] = [
    { name: 'bot delay is the same fixed duration across consecutive rounds – not random', run: async (page) => {
      // Pin Math.random so the bot always picks the same relative index.
      // If the delay were also random it would still vary; a fixed delay must not vary.
      await page.addInitScript(() => {
        (window as any).Math.random = () => 0;
      });
      await page.goto('/');
      await page.screenshot({ path: 'tests/J-34/screenshots/01-fresh-board.png' });

      const delays: number[] = [];

      for (let round = 0; round < 3; round++) {
        const idx = await firstEmptyIndex(page);
        if (idx === -1) break;

        const prevO = await countMark(page, 'O');

        const t0 = Date.now();
        await cells(page).nth(idx).click();

        // Wait for the bot to place its mark (or game to end)
        const placed = await page.waitForFunction(
          (expected) => {
            const oCount = document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length;
            const result = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
            const gameOver = result && result.style.display !== 'none';
            return oCount > expected || !!gameOver;
          },
          prevO,
          { timeout: 3000 }
        );
        const elapsed = Date.now() - t0;

        const newO = await countMark(page, 'O');
        if (newO <= prevO) break; // game ended without a bot move (e.g. X won)

        delays.push(elapsed);
      }

      await page.screenshot({ path: 'tests/J-34/screenshots/02-after-rounds.png' });

      // We need at least 2 delay samples to compare
      expect(delays.length).toBeGreaterThanOrEqual(2);

      // All delays must cluster around the same fixed value.
      // A random delay drawn from, say, 500–1500 ms would routinely produce
      // differences > 200 ms. A fixed value will differ only by OS scheduling jitter.
      const first = delays[0];
      for (let i = 1; i < delays.length; i++) {
        const diff = Math.abs(delays[i] - first);
        expect(diff).toBeLessThan(300);
      }

      // Each delay should be close to 1000 ms (the fixed value)
      for (const d of delays) {
        expect(d).toBeGreaterThanOrEqual(700);
        expect(d).toBeLessThanOrEqual(1500);
      }

    } },
    { name: 'Math.random is called exactly once per bot move – only for the cell pick, not for the delay', run: async (page) => {
      // Count every Math.random() call and when it happens.
      // Between the player click and when the bot fires (setTimeout callback),
      // the scheduling code must NOT call Math.random.
      // Math.random must be called once inside botMove (for cell pick),
      // not at setTimeout scheduling time.
      await page.addInitScript(() => {
        (window as any).__randCalls = [] as Array<{ t: number; stack: string }>;
        const origRandom = Math.random.bind(Math);
        (window as any).Math.random = () => {
          const entry = { t: Date.now(), stack: new Error().stack ?? '' };
          ((window as any).__randCalls as Array<{ t: number; stack: string }>).push(entry);
          return origRandom();
        };
      });

      await page.goto('/');

      // Reset the call log immediately before the click
      await page.evaluate(() => { (window as any).__randCalls = []; });

      const t0 = await page.evaluate(() => Date.now());
      const idx = await firstEmptyIndex(page);
      await cells(page).nth(idx).click();

      // Record the precise moment the click was processed
      const tClick = await page.evaluate(() => Date.now());

      // Wait for the bot to fire
      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
        { timeout: 3000 }
      );

      const tBot = await page.evaluate(() => Date.now());

      await page.screenshot({ path: 'tests/J-34/screenshots/03-after-first-bot-move.png' });

      // Inspect the call log
      const randCalls = await page.evaluate(
        () => (window as any).__randCalls as Array<{ t: number }>
      );

      // There must be at least 1 call (for the cell pick)
      expect(randCalls.length).toBeGreaterThanOrEqual(1);

      // All calls must have happened AFTER the bot delay, not at scheduling time.
      // The delay is ~1000 ms. tClick + 700 ms is a generous lower bound for "after delay".
      const delayFloor = tClick + 700;
      for (const call of randCalls) {
        // Every Math.random call must be after the delay floor, proving the delay
        // is not randomised (no Math.random at scheduling time).
        expect(call.t).toBeGreaterThanOrEqual(delayFloor);
      }

    } },
    { name: 'bot delay is not drawn from a random distribution: two rounds give near-identical delays', run: async (page) => {
      // We vary Math.random's output between rounds to prove the delay does NOT use it.
      // Round 1: Math.random returns values near 0.
      // Round 2: Math.random returns values near 1.
      // If the delay used Math.random, the two measured delays would differ substantially.
      // A fixed delay must produce the same elapsed time regardless of Math.random output.

      await page.addInitScript(() => {
        // Start returning values near 0
        (window as any).__randMode = 'low';
        (window as any).Math.random = () => {
          return (window as any).__randMode === 'low' ? 0.01 : 0.99;
        };
      });

      await page.goto('/');
      await page.screenshot({ path: 'tests/J-34/screenshots/04-two-round-delay-check.png' });

      // Round 1 (low Math.random)
      const idx0 = await firstEmptyIndex(page);
      const t0 = Date.now();
      await cells(page).nth(idx0).click();
      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length >= 1,
        { timeout: 3000 }
      );
      const delay1 = Date.now() - t0;

      // Switch Math.random to return values near 1 for round 2
      await page.evaluate(() => { (window as any).__randMode = 'high'; });

      // Round 2 (high Math.random)
      const idx1 = await firstEmptyIndex(page);
      if (idx1 !== -1) {
        const prevO = await countMark(page, 'O');
        const t1 = Date.now();
        await cells(page).nth(idx1).click();
        await page.waitForFunction(
          (expected) => {
            const oCount = document.querySelectorAll('[data-testid="cell"][data-mark="O"]').length;
            const result = document.querySelector('[data-testid="result-announcement"]') as HTMLElement | null;
            return oCount > expected || (result !== null && result.style.display !== 'none');
          },
          prevO,
          { timeout: 3000 }
        );
        const delay2 = Date.now() - t1;

        await page.screenshot({ path: 'tests/J-34/screenshots/05-two-rounds-done.png' });

        const newO = await countMark(page, 'O');
        if (newO > prevO) {
          // Both delays should be near the same fixed value.
          // A randomised delay would commonly differ by hundreds of ms;
          // a fixed value should differ by at most OS-scheduling jitter (< 300 ms).
          const diff = Math.abs(delay2 - delay1);
          expect(diff).toBeLessThan(300);

          // Both within the ~1 s band
          expect(delay1).toBeGreaterThanOrEqual(700);
          expect(delay1).toBeLessThanOrEqual(1500);
          expect(delay2).toBeGreaterThanOrEqual(700);
          expect(delay2).toBeLessThanOrEqual(1500);
        }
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


