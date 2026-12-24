/**
 * J-27, added by the owner (ADR-0028 in the factory: a new test file rather than a change to the locked one).
 * Criterion: "The result picture and the play-again button do not share the same background or foreground colour".
 * Why: result-colour-shape.spec.ts compares the two colours' exact values, so a green result banner, rgb(45, 158, 45),
 * beside a green play-again button, rgb(26, 127, 26), passed: two shades a child sees as the same colour. The factory's
 * design review of v4 found it on five jobs (2026-12-22).
 *
 * Two backgrounds share a colour, as a person names colours, when both are chromatic and their hues are less than
 * 40 degrees apart. A background with little saturation (grey, white, black) is told apart by lightness instead: its
 * lightness differs from the other's by at least 0.25.
 */
import { test, expect } from '@playwright/test';

const VIEWPORT = { width: 375, height: 667 };
const BOT_TIMEOUT = 3000;
type Page = import('@playwright/test').Page;

async function play(page: Page, random: number, moves: [tap: number, botTakes: number | null][]) {
  await page.addInitScript((r) => { (window as any).Math.random = () => r; }, random);
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');
  const cells = page.locator('[data-testid="cell"]');
  for (const [tap, bot] of moves) {
    await cells.nth(tap).click();
    if (bot !== null) await expect(cells.nth(bot)).toHaveAttribute('data-mark', 'O', { timeout: BOT_TIMEOUT });
  }
  await expect(page.locator('[data-testid="result-announcement"]')).toBeVisible({ timeout: BOT_TIMEOUT });
}

const STATES: [name: string, random: number, moves: [number, number | null][]][] = [
  ['child wins', 0, [[0, 1], [2, 3], [4, 5], [6, null]]],
  ['robot wins', 0.9999, [[0, 8], [1, 7], [3, null]]],
  ['draw', 0, [[4, 0], [1, 2], [6, 3], [5, 7], [8, null]]],
];

function hsl(css: string): { h: number; s: number; l: number } {
  const m = css.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (!m) throw new Error(`not an rgb colour: ${css}`);
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => Number(x) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { h: (h + 360) % 360, s, l };
}

function sameColour(a: string, b: string): boolean {
  const x = hsl(a), y = hsl(b);
  if (x.s >= 0.2 && y.s >= 0.2) {
    const dh = Math.abs(x.h - y.h);
    return Math.min(dh, 360 - dh) < 40;
  }
  return Math.abs(x.l - y.l) < 0.25;
}

test('the helper tells two greens apart from green and red', () => {
  expect(sameColour('rgb(45, 158, 45)', 'rgb(26, 127, 26)')).toBe(true);
  expect(sameColour('rgb(200, 40, 40)', 'rgb(26, 127, 26)')).toBe(false);
  expect(sameColour('rgb(240, 240, 240)', 'rgb(30, 30, 30)')).toBe(false);
});

for (const [name, random, moves] of STATES) {
  test(`${name}: the result's background and the play-again button's are not the same colour to a person [PRD-004-C27, PRD-004-C29]`, async ({ page }) => {
    await play(page, random, moves);
    const bg = (sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el).backgroundColor);
    const result = await bg('[data-testid="result-announcement"]');
    const button = await bg('[data-testid="new-game"]');
    await page.screenshot({ path: `tests/J-27/screenshots/distinct-colour-${name.replace(/ /g, '-')}.png`, fullPage: true });
    expect(sameColour(result, button), `result ${result} and button ${button} on ${name}`).toBe(false);
  });
}
