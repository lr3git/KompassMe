import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile, type FileResolver } from '../src/index.ts';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
export const readJson = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
export const fileResolver =
  (dir: string): FileResolver =>
  (f) => {
    try {
      const text = readFileSync(join(ROOT, dir, f), 'utf8');
      return f.endsWith('.svg')
        ? { kind: 'svg', svg: text.trim() }
        : { error: 'unsupported in tests' };
    } catch {
      return { error: `Das Bild "${f}" wurde nicht gefunden.` };
    }
  };
export function compileExample(name: string) {
  return compile(readJson(`examples/${name}/quelle.json`), {
    resolveFile: fileResolver(`examples/${name}`),
    today: '2026-11-29',
  });
}
