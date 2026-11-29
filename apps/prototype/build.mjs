// Builds the prototype into dist/ (for GitHub Pages under /prototype/) and one self-contained
// HTML file dist-single/index.html (for a Claude artifact).
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tokensCss } from '../../packages/ui/src/tokens.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const out = join(here, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'fonts'), { recursive: true });

const common = {
  entryPoints: [join(here, 'src/main.tsx')],
  bundle: true,
  format: 'esm',
  target: ['safari15', 'chrome100', 'firefox100'],
  jsx: 'automatic',
  jsxImportSource: 'preact',
  minify: true,
  loader: { '.svg': 'text' },
  logLevel: 'warning',
};
await build({ ...common, outfile: join(out, 'app.js') });

const css =
  tokensCss() +
  '\n' +
  readFileSync(join(root, 'packages/ui/src/kit.css'), 'utf8') +
  '\n' +
  readFileSync(join(here, 'src/app.css'), 'utf8');
writeFileSync(join(out, 'app.css'), css);
for (const w of ['400', '700'])
  cpSync(
    join(root, `packages/ui/fonts/AtkinsonHyperlegible-${w}.woff2`),
    join(out, `fonts/AtkinsonHyperlegible-${w}.woff2`),
  );
cpSync(join(root, 'packages/ui/fonts/OFL.txt'), join(out, 'fonts/OFL.txt'));
const html = (head, body) => `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>KompassMe – Prototyp</title>
${head}
</head>
<body>
<div id="app"></div>
${body}
</body>
</html>
`;
writeFileSync(
  join(out, 'index.html'),
  html(
    '<link rel="stylesheet" href="./app.css">',
    '<script type="module" src="./app.js"></script>',
  ),
);

// Single file: fonts as data URIs, script and styles inline.
const single = join(here, 'dist-single');
rmSync(single, { recursive: true, force: true });
mkdirSync(single, { recursive: true });
const font = (w) =>
  'data:font/woff2;base64,' +
  readFileSync(join(root, `packages/ui/fonts/AtkinsonHyperlegible-${w}.woff2`)).toString('base64');
const cssInline = css
  .replace('./fonts/AtkinsonHyperlegible-400.woff2', font('400'))
  .replace('./fonts/AtkinsonHyperlegible-700.woff2', font('700'));
const js = readFileSync(join(out, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
writeFileSync(
  join(single, 'index.html'),
  html(`<style>${cssInline}</style>`, `<script type="module">${js}</script>`),
);
console.log('prototype built');
