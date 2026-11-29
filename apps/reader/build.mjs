// Builds the reader into dist/: bundles src/main.tsx and copies index.html and public/.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [join(here, 'src/main.tsx')],
  bundle: true,
  format: 'esm',
  target: ['safari15', 'chrome100', 'firefox100'],
  jsx: 'automatic',
  jsxImportSource: 'preact',
  minify: true,
  sourcemap: false,
  outfile: join(out, 'app.js'),
  logLevel: 'info',
});

cpSync(join(here, 'index.html'), join(out, 'index.html'));
cpSync(join(here, 'public'), out, { recursive: true });
