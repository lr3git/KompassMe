// Puts the app and the prototype together into site/ for GitHub Pages: the app at /, the prototype at /prototype/.
import { cpSync, rmSync } from 'node:fs';
rmSync('site', { recursive: true, force: true });
cpSync('apps/reader/dist', 'site', { recursive: true });
cpSync('apps/prototype/dist', 'site/prototype', { recursive: true });
console.log('site assembled');
