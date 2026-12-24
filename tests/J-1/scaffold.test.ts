// Contract:
// - index.html exists at repo root (anchor: index.html)
// - A JS/TS entry point exists at src/main.ts (or src/main.js) (anchor: src/)
// - A CSS file exists at src/style.css (or src/main.css) (anchor: src/)
//
// No imports from the code under test are needed: these tests assert file-system presence and content.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Resolve repo root relative to this test file (tests/J-1/ -> ../..
// Use import.meta.url so it works with Node type-stripping.
const repoRoot = path.resolve(new URL('.', import.meta.url).pathname, '..', '..');

function repoPath(...parts: string[]): string {
  return path.join(repoRoot, ...parts);
}

describe('J-1 – Project scaffold', () => {
  const htmlPath = repoPath('index.html');
  const mainCandidates = [repoPath('src', 'main.ts'), repoPath('src', 'main.js')];
  const cssCandidates = [repoPath('src', 'style.css'), repoPath('src', 'main.css'), repoPath('src', 'index.css')];

  // One test per criterion (kit 0.19.0): each case was a test of its own, and keeps every assertion it had; a failure
  // names its case.
  async function runCases(cases: { name: string; run: () => void }[]) {
    for (const c of cases) {
      try { c.run(); } catch (e) { throw new Error(`case "${c.name}" failed: ${(e as Error).message}`, { cause: e }); }
    }
  }

  it('the project has index.html, a main entry point and a CSS file at known paths [PRD-001-C2]', async () => {
    await runCases([
      { name: 'index.html exists at the repo root', run: () => {
        assert.ok(fs.existsSync(htmlPath), `Expected index.html to exist at ${htmlPath}`);
      } },
      { name: 'index.html is a non-empty file', run: () => {
        const stat = fs.statSync(htmlPath);
        assert.ok(stat.size > 0, 'index.html must not be empty');
      } },
      { name: 'index.html contains a valid HTML doctype declaration', run: () => {
        const content = fs.readFileSync(htmlPath, 'utf8');
        assert.match(content, /<!doctype\s+html>/i, 'index.html must contain a DOCTYPE declaration');
      } },
      { name: 'index.html contains an <html> element', run: () => {
        const content = fs.readFileSync(htmlPath, 'utf8');
        assert.match(content, /<html[\s>]/i, 'index.html must contain an <html> element');
      } },
      { name: 'index.html references a JS/TS entry-point script', run: () => {
        const content = fs.readFileSync(htmlPath, 'utf8');
        // Expects a <script> tag that points to a src path containing "main"
        assert.match(content, /<script[^>]+src=["'][^"']*main[^"']*["']/i, 'index.html must contain a <script src="…main…"> tag');
      } },
      { name: 'index.html references a CSS file', run: () => {
        const content = fs.readFileSync(htmlPath, 'utf8');
        // Expects a <link rel="stylesheet"> pointing to a .css file
        assert.match(content, /<link[^>]+rel=["']stylesheet["'][^>]+href=["'][^"']*\.css[^"']*["']/i, 'index.html must contain a <link rel="stylesheet" href="….css"> tag');
      } },
      { name: 'the entry point exists under src/', run: () => {
        const found = mainCandidates.some(fs.existsSync);
        assert.ok(found, `Expected one of ${mainCandidates.join(', ')} to exist`);
      } },
      { name: 'the entry point is a non-empty file', run: () => {
        const existing = mainCandidates.find(fs.existsSync);
        assert.ok(existing, 'No main entry point found under src/');
        const stat = fs.statSync(existing!);
        assert.ok(stat.size > 0, `${existing} must not be empty`);
      } },
      { name: 'the CSS file exists under src/', run: () => {
        const found = cssCandidates.some(fs.existsSync);
        assert.ok(found, `Expected one of ${cssCandidates.join(', ')} to exist`);
      } },
      { name: 'the CSS file is a non-empty file', run: () => {
        const existing = cssCandidates.find(fs.existsSync);
        assert.ok(existing, 'No CSS file found under src/');
        const stat = fs.statSync(existing!);
        assert.ok(stat.size > 0, `${existing} must not be empty`);
      } },
    ]);
  });

  it('a developer runs the app locally with a single command [PRD-001-C1]', async () => {
    await runCases([
      { name: 'package.json defines a "dev" or "start" script for local development', run: () => {
        const pkgPath = repoPath('package.json');
        assert.ok(fs.existsSync(pkgPath), 'package.json must exist');
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as Record<string, unknown>;
        const scripts = (pkg.scripts ?? {}) as Record<string, string>;
        const hasDevScript = 'dev' in scripts || 'start' in scripts;
        assert.ok(hasDevScript, 'package.json must have a "dev" or "start" script so a developer can run the app with a single command');
      } },
      { name: 'the dev/start script is a non-empty string', run: () => {
        const pkgPath = repoPath('package.json');
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as Record<string, unknown>;
        const scripts = (pkg.scripts ?? {}) as Record<string, string>;
        const scriptValue = scripts['dev'] ?? scripts['start'];
        assert.ok(typeof scriptValue === 'string' && scriptValue.trim().length > 0, 'The dev/start script command must be a non-empty string');
      } },
    ]);
  });
});
