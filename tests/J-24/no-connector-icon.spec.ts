// J-24, added by the owner (ADR-0028: a new test file rather than a change to the locked one).
// Criterion: "No link icon, arrow, 'vs', '=', or any other connector symbol appears between the two player-mark pairs."
// Why: identity-panel-redesign.spec.ts checks only the connector's text, so a two-ring "link" icon drawn as an SVG
// (no text) passed it. J-24 was proven on 2026-12-22 (#117) with that icon still on the page.
//
// Between the child's card ([data-player-mark="X"]) and the robot's card ([data-bot-mark="O"]) there may be space,
// or a plain divider: an element that draws no picture (no svg, img, canvas or emoji) and shows no text.
import { test, expect } from '@playwright/test';

const VIEWPORT = { width: 375, height: 667 };

test('nothing between the two player-mark pairs draws a picture or shows text [PRD-004-C13]', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/');

  const panel = page.locator('[data-testid="identity-panel"]');
  await expect(panel).toBeVisible();

  const between = await panel.evaluate((el) => {
    const x = el.querySelector('[data-player-mark="X"]');
    const o = el.querySelector('[data-bot-mark="O"]');
    if (!x || !o) return { error: 'missing a player card' };
    const [first, last] = x.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING ? [x, o] : [o, x];
    const found: string[] = [];
    // Every node after the first card and before the second, at any depth, that is not inside either card.
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let inside = false;
    for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
      if (n === last) break;
      if (n === first) { inside = true; continue; }
      if (!inside || first.contains(n)) continue;
      if (n.nodeType === Node.TEXT_NODE) {
        if ((n.textContent ?? '').trim() !== '') found.push(`text ${JSON.stringify(n.textContent!.trim())}`);
        continue;
      }
      const e = n as Element;
      const style = getComputedStyle(e);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (/^(svg|img|canvas|picture|object|embed)$/i.test(e.tagName)) found.push(`<${e.tagName.toLowerCase()}> in ${e.parentElement?.className || e.parentElement?.tagName}`);
      for (const pseudo of ['::before', '::after']) {
        const c = getComputedStyle(e, pseudo).content;
        if (c && c !== 'none' && c !== 'normal' && c !== '""' && c !== "''") found.push(`${pseudo} content ${c}`);
      }
    }
    return { found };
  });

  expect(between.error, between.error).toBeUndefined();
  expect(between.found, `between the pairs: ${between.found?.join('; ')}`).toEqual([]);
  await panel.screenshot({ path: 'tests/J-24/screenshots/no-connector-icon.png' });
});
