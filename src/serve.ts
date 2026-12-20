import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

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

// Rewrite .ts imports to .js so the browser can fetch them
function rewriteTsImports(code: string): string {
  // Rewrite: from './foo.ts' or from "./foo.ts" -> './foo.js' / "./foo.js"
  return code.replace(/(from\s+['"])([^'"]+\.ts)(['"])/g, (_, prefix, p, suffix) => {
    return prefix + p.replace(/\.ts$/, '.js') + suffix;
  });
}

http.createServer((req, res) => {
  let urlPath = req.url ?? '/';
  // Strip query string
  urlPath = urlPath.split('?')[0];

  if (urlPath === '/' || urlPath === '') {
    urlPath = '/index.html';
  }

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
    // Rewrite .ts imports to .js before stripping types
    content = rewriteTsImports(content);
    // Use Node 22.18's built-in stripTypeScriptTypes
    content = stripTypeScriptTypes(content);
    mimeType = 'application/javascript; charset=utf-8';
  }

  res.writeHead(200, { 'Content-Type': mimeType });
  res.end(content);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Tic Tac Toe server running at http://127.0.0.1:${PORT}`);
});
