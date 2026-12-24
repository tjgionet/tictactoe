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

  describe('index.html', () => {
    const htmlPath = repoPath('index.html');

    it('exists at the repo root [PRD-001-C2]', () => {
      assert.ok(
        fs.existsSync(htmlPath),
        `Expected index.html to exist at ${htmlPath}`
      );
    });

    it('is a non-empty file [PRD-001-C2]', () => {
      const stat = fs.statSync(htmlPath);
      assert.ok(stat.size > 0, 'index.html must not be empty');
    });

    it('contains a valid HTML doctype declaration [PRD-001-C2]', () => {
      const content = fs.readFileSync(htmlPath, 'utf8');
      assert.match(
        content,
        /<!doctype\s+html>/i,
        'index.html must contain a DOCTYPE declaration'
      );
    });

    it('contains an <html> element [PRD-001-C2]', () => {
      const content = fs.readFileSync(htmlPath, 'utf8');
      assert.match(content, /<html[\s>]/i, 'index.html must contain an <html> element');
    });

    it('references a JS/TS entry-point script [PRD-001-C2]', () => {
      const content = fs.readFileSync(htmlPath, 'utf8');
      // Expects a <script> tag that points to a src path containing "main"
      assert.match(
        content,
        /<script[^>]+src=["'][^"']*main[^"']*["']/i,
        'index.html must contain a <script src="…main…"> tag'
      );
    });

    it('references a CSS file [PRD-001-C2]', () => {
      const content = fs.readFileSync(htmlPath, 'utf8');
      // Expects a <link rel="stylesheet"> pointing to a .css file
      assert.match(
        content,
        /<link[^>]+rel=["']stylesheet["'][^>]+href=["'][^"']*\.css[^"']*["']/i,
        'index.html must contain a <link rel="stylesheet" href="….css"> tag'
      );
    });
  });

  describe('src/ entry point (main.ts or main.js)', () => {
    it('exists under src/ [PRD-001-C2]', () => {
      const candidates = [
        repoPath('src', 'main.ts'),
        repoPath('src', 'main.js'),
      ];
      const found = candidates.some(fs.existsSync);
      assert.ok(
        found,
        `Expected one of ${candidates.join(', ')} to exist`
      );
    });

    it('is a non-empty file [PRD-001-C2]', () => {
      const candidates = [
        repoPath('src', 'main.ts'),
        repoPath('src', 'main.js'),
      ];
      const existing = candidates.find(fs.existsSync);
      assert.ok(existing, 'No main entry point found under src/');
      const stat = fs.statSync(existing!);
      assert.ok(stat.size > 0, `${existing} must not be empty`);
    });
  });

  describe('src/ CSS file', () => {
    it('exists under src/ [PRD-001-C2]', () => {
      const candidates = [
        repoPath('src', 'style.css'),
        repoPath('src', 'main.css'),
        repoPath('src', 'index.css'),
      ];
      const found = candidates.some(fs.existsSync);
      assert.ok(
        found,
        `Expected one of ${candidates.join(', ')} to exist`
      );
    });

    it('is a non-empty file [PRD-001-C2]', () => {
      const candidates = [
        repoPath('src', 'style.css'),
        repoPath('src', 'main.css'),
        repoPath('src', 'index.css'),
      ];
      const existing = candidates.find(fs.existsSync);
      assert.ok(existing, 'No CSS file found under src/');
      const stat = fs.statSync(existing!);
      assert.ok(stat.size > 0, `${existing} must not be empty`);
    });
  });

  describe('single-command local run', () => {
    it('package.json defines a "dev" or "start" script for local development [PRD-001-C1]', () => {
      const pkgPath = repoPath('package.json');
      assert.ok(fs.existsSync(pkgPath), 'package.json must exist');
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as Record<string, unknown>;
      const scripts = (pkg.scripts ?? {}) as Record<string, string>;
      const hasDevScript = 'dev' in scripts || 'start' in scripts;
      assert.ok(
        hasDevScript,
        'package.json must have a "dev" or "start" script so a developer can run the app with a single command'
      );
    });

    it('the dev/start script is a non-empty string [PRD-001-C1]', () => {
      const pkgPath = repoPath('package.json');
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as Record<string, unknown>;
      const scripts = (pkg.scripts ?? {}) as Record<string, string>;
      const scriptValue = scripts['dev'] ?? scripts['start'];
      assert.ok(
        typeof scriptValue === 'string' && scriptValue.trim().length > 0,
        'The dev/start script command must be a non-empty string'
      );
    });
  });

});
