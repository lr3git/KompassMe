// Content guard: keeps real school material, photos and private packs out of the repository.
// Fails if image/PDF/pack files appear outside the allowed folders, or if any JSON/pack file
// contains private material markers (source-photo pictures or packs marked private).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const BLOCKED_EXTENSIONS = [
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'heic',
  'heif',
  'bmp',
  'tif',
  'tiff',
  'pdf',
  'svg',
  'lernpaket',
];

export const ALLOWED_PREFIXES = [
  'examples/',
  'packages/pictures/',
  'packages/ui/fonts/',
  'apps/reader/public/',
  'apps/studio/public/',
  'docs/media/',
];

const PRIVATE_MARKERS = [/"origin"\s*:\s*"source-photo"/, /"private"\s*:\s*true/];

// Tooling files use "private": true for a different meaning (npm publishing), so they are not scanned.
const TOOLING_FILES = /(^|\/)(package(-lock)?\.json|tsconfig[^/]*\.json)$/;

function extensionOf(path) {
  const dot = path.lastIndexOf('.');
  return dot === -1 ? '' : path.slice(dot + 1).toLowerCase();
}

/**
 * @param {string[]} paths repository-relative paths
 * @param {(path: string) => string} read returns a file's text
 * @returns {string[]} problems found, empty when clean
 */
export function checkFiles(paths, read) {
  const problems = [];
  for (const path of paths) {
    const ext = extensionOf(path);
    if (BLOCKED_EXTENSIONS.includes(ext) && !ALLOWED_PREFIXES.some((p) => path.startsWith(p))) {
      problems.push(`${path}: .${ext} files are only allowed in ${ALLOWED_PREFIXES.join(', ')}`);
    }
    if ((ext === 'json' || ext === 'lernpaket') && !TOOLING_FILES.test(path)) {
      const text = read(path);
      for (const marker of PRIVATE_MARKERS) {
        if (marker.test(text)) {
          problems.push(
            `${path}: contains private material (${marker.source}); keep it outside the repository`,
          );
        }
      }
    }
  }
  return problems;
}

function listRepositoryFiles() {
  const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
  });
  return out.split('\n').filter(Boolean);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = checkFiles(listRepositoryFiles(), (p) => readFileSync(p, 'utf8'));
  if (problems.length > 0) {
    console.error('Content guard failed:\n' + problems.map((p) => '  - ' + p).join('\n'));
    process.exit(1);
  }
  console.log('Content guard: OK');
}
