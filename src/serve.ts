import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.ts':   'application/javascript; charset=utf-8',
  '.png':  'image/png',
  '.ico':  'image/x-icon',
};

// Minimal TypeScript → JavaScript transformer for browser delivery
function stripTypes(ts: string): string {
  // Remove import type statements
  ts = ts.replace(/^import\s+type\s+[^;]+;?$/gm, '');
  // Remove export interface/type blocks
  ts = ts.replace(/^export\s+(interface|type)\s+\w[\s\S]*?^}/gm, '');
  // Remove interface/type declarations
  ts = ts.replace(/^(interface|type)\s+\w[^=\n]*[\s\S]*?^}/gm, '');
  // Remove inline type imports: import { type Foo, Bar } -> import { Bar }
  ts = ts.replace(/,?\s*type\s+[A-Za-z_][A-Za-z0-9_]*\s*,?/g, '');
  // Convert .ts imports to .js (for browser)
  ts = ts.replace(/from\s+['"](.+)\.ts['"]\s*;?/g, "from '$1.js';");
  // Remove type parameters from functions/classes: <T>, <T extends ...>
  ts = ts.replace(/<[A-Za-z][A-Za-z0-9,\s_|&.?\[\]]*>/g, '');
  // Remove parameter type annotations: (x: Type, y: Type)
  ts = ts.replace(/(\w)\s*:\s*[A-Za-z_][A-Za-z0-9_.\[\]|&?\s]*((?=[,)=\n])|(?=\s*[,)=\n]))/g, '$1');
  // Remove return type annotations: ): Type {
  ts = ts.replace(/\)\s*:\s*[A-Za-z_][A-Za-z0-9_.\[\]|&?\s<>,]*(?=\s*\{)/g, ')');
  // Remove ! non-null assertions
  ts = ts.replace(/!(?=[.\[;,\)\s])/g, '');
  // Remove 'as Type' casts
  ts = ts.replace(/\s+as\s+[A-Za-z_][A-Za-z0-9_.<>\[\]|&?,\s]*/g, '');
  return ts;
}

http.createServer((req, res) => {
  let urlPath = req.url ?? '/';
  // Strip query string
  urlPath = urlPath.split('?')[0];

  if (urlPath === '/' || urlPath === '') {
    urlPath = '/index.html';
  }

  // Map src/main.ts requests to src/main.js (compiled on the fly)
  // But index.html references src/main.js, so we serve src/main.ts as JS
  let filePath = path.join(repoRoot, urlPath);

  // If requesting .js file but only .ts exists, serve the .ts transpiled
  if (!fs.existsSync(filePath) && filePath.endsWith('.js')) {
    const tsPath = filePath.replace(/\.js$/, '.ts');
    if (fs.existsSync(tsPath)) {
      filePath = tsPath;
    }
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath);
  let content = fs.readFileSync(filePath, 'utf8');

  let mimeType = MIME[ext] ?? 'text/plain; charset=utf-8';

  if (ext === '.ts') {
    // Serve TypeScript as JavaScript after stripping types
    content = stripTypes(content);
    mimeType = 'application/javascript; charset=utf-8';
  }

  res.writeHead(200, { 'Content-Type': mimeType });
  res.end(content);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Tic Tac Toe server running at http://127.0.0.1:${PORT}`);
});
