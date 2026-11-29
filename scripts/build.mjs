// Bundles the game into one self-contained HTML file: dist/oathbound.html.
// Usage: node scripts/build.mjs [--fragment]
//   --fragment  omit the <!doctype>/<html>/<head>/<body> wrapper (for hosts
//               that supply their own document skeleton).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fragment = process.argv.includes('--fragment');
const html = readFileSync(join(root, 'index.html'), 'utf8');

const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
const js = scripts.map(src => `/* ${src} */\n` + readFileSync(join(root, src), 'utf8')).join('\n');
const css = [...html.matchAll(/<link rel="stylesheet" href="(css\/[^"]+)">/g)].map(m => readFileSync(join(root, m[1]), 'utf8')).join('\n');
const fonts = html.match(/<link rel="stylesheet" href="(https:\/\/fonts[^"]+)">/)[1];
const body = html.match(/<!--BUNDLE:BODY-->([\s\S]*?)<!--\/BUNDLE:BODY-->/)[1].trim();

const head = `<title>Oathbound</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${fonts}">
<style>
${css}
</style>`;
const boot = `<script>
${js}
(function () {
  var hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(function () { OB.boot(); }); else OB.boot();
})();
</script>`;

const out = fragment
  ? `${head}\n${body}\n${boot}\n`
  : `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${head}\n</head>\n<body>\n${body}\n${boot}\n</body>\n</html>\n`;

mkdirSync(join(root, 'dist'), { recursive: true });
const file = join(root, 'dist', fragment ? 'oathbound.fragment.html' : 'oathbound.html');
writeFileSync(file, out);
console.log(`wrote ${file} (${(out.length / 1024).toFixed(1)} KB)`);
