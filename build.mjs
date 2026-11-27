// Bundles src/ into one self-contained page: dist/index.html (for local renders)
// and docs/index.html (served by GitHub Pages).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

mkdirSync('dist', { recursive: true });
mkdirSync('docs', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: 'dist/app.js', legalComments: 'none' });
const js = readFileSync('dist/app.js', 'utf8');
const tpl = readFileSync('src/page.html', 'utf8');
const html = tpl.replace('/*__BUNDLE__*/', () => js.replace(/<\/script>/g, '<\\/script>'));
writeFileSync('dist/index.html', html);
writeFileSync('docs/index.html', html);
console.log('built', (html.length / 1024).toFixed(0), 'KB -> dist/index.html, docs/index.html');
