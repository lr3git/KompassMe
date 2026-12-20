#!/usr/bin/env node
/**
 * KompassMe command line.
 *
 *   kompassme new   <folder>                     copy the example into a new folder
 *   kompassme build <folder> [--out <dir>] [--today YYYY-MM-DD]
 *
 * build reads <folder>/quelle.json (pictures from <folder>), optional zweitlesung.json and material.txt,
 * and writes into the output folder (default: <folder>):
 *   KompassMe_<Fach>_<Titel>[_Test-Datum].lernpaket   the pack the app loads
 *   kurzpruefung.md  the short review for the parent (about five minutes)
 *   pruefbericht.md  the full report
 *   zweitlesung.md   the task for the independent second reader
 * It stops with exit code 1 when a check fails; then only pruefbericht.md is written (when possible).
 */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkQuestions,
  claims,
  compile,
  dateStr,
  migrateQuelle,
  overlapCheck,
  packFileName,
  readSecondReading,
  secondReadingTask,
  type FileResolver,
} from '../../packages/core/src/index.ts';
import { fullReport, shortReview } from './reports.ts';

const MIME: Record<string, string> = {
  '.jpg': 'jpeg',
  '.jpeg': 'jpeg',
  '.png': 'png',
  '.webp': 'webp',
  '.gif': 'gif',
};

export const fsResolver =
  (dir: string): FileResolver =>
  (file) => {
    const path = join(dir, file);
    if (!existsSync(path)) return { error: `Das Bild "${file}" wurde nicht gefunden.` };
    const ext = extname(path).toLowerCase();
    if (ext === '.svg') return { kind: 'svg', svg: readFileSync(path, 'utf8').trim() };
    if (MIME[ext])
      return {
        kind: 'data',
        data: `data:image/${MIME[ext]};base64,` + readFileSync(path).toString('base64'),
      };
    return {
      error: `Bilder vom Typ ${ext} werden nicht unterstützt (nimm .jpg, .png, .webp oder .svg).`,
    };
  };

export interface BuildResult {
  ok: boolean;
  written: string[];
  messages: string[];
}

export function build(dir: string, opts: { out?: string; today?: string } = {}): BuildResult {
  const out = opts.out || dir,
    today = opts.today || dateStr(new Date()),
    messages: string[] = [],
    written: string[] = [];
  const file = join(dir, 'quelle.json');
  if (!existsSync(file)) return { ok: false, written, messages: [`Keine quelle.json in ${dir}`] };
  let src;
  try {
    src = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    return {
      ok: false,
      written,
      messages: [`quelle.json ist kein gültiges JSON: ${(e as Error).message}`],
    };
  }
  const { pack, errors, warnings, coverage, grammar } = compile(migrateQuelle(src), {
    resolveFile: fsResolver(dir),
    today,
  });
  if (errors.length)
    return {
      ok: false,
      written,
      messages: ['Fehler in quelle.json:', ...errors.map((e) => `- ${e.where}: ${e.message}`)],
    };
  mkdirSync(out, { recursive: true });
  const check = checkQuestions(pack, 40),
    cl = claims(pack);
  const verdictsFile = join(dir, 'zweitlesung.json');
  let verdicts = null;
  if (existsSync(verdictsFile)) {
    try {
      verdicts = JSON.parse(readFileSync(verdictsFile, 'utf8'));
    } catch (e) {
      messages.push(`zweitlesung.json ist kein gültiges JSON: ${(e as Error).message}`);
    }
  }
  const second = readSecondReading(verdicts, cl);
  const materialFile = join(dir, 'material.txt');
  const overlap = existsSync(materialFile)
    ? overlapCheck(pack, [readFileSync(materialFile, 'utf8')])
    : [];
  if (!second.done)
    warnings.push({
      level: 'warning',
      where: 'Zweitlesung',
      message:
        'Die Zweitlesung fehlt noch. Gib zweitlesung.md und das Material an eine unabhängige Leserin oder einen Leser (zum Beispiel einen neuen Claude-Chat).',
    });
  const ctx = { today, coverage, second, warnings, overlap, grammar };
  const write = (name: string, text: string) => {
    writeFileSync(join(out, name), text);
    written.push(name);
  };
  warnings.forEach((w) => messages.push(`Hinweis: ${w.where}: ${w.message}`));
  const problems = check.problems.concat(second.errors);
  if (problems.length) {
    messages.push(
      `${problems.length} Probleme gefunden:`,
      ...problems.slice(0, 40).map((p) => '- ' + p),
    );
    write('pruefbericht.md', fullReport(pack, check, ctx));
    if (!check.problems.length) write('zweitlesung.md', secondReadingTask(pack, cl));
    return { ok: false, written, messages };
  }
  write(packFileName(pack), JSON.stringify(pack) + '\n');
  write('kurzpruefung.md', shortReview(pack, ctx));
  write('pruefbericht.md', fullReport(pack, check, ctx));
  write('zweitlesung.md', secondReadingTask(pack, cl));
  const core = pack.units.filter((u) => u.scope === 'core');
  messages.push(
    `OK: ${pack.units.length} Einheiten (${core.length} Schulstoff, ${pack.units.length - core.length} Bonus), ${pack.images.length} Bilder, ${check.questions} Fragen geprüft.${pack.pack.private ? ' Privat: enthält Bilder aus dem Material.' : ''}`,
  );
  return { ok: true, written, messages };
}

export function create(dir: string): BuildResult {
  if (existsSync(join(dir, 'quelle.json')))
    return { ok: false, written: [], messages: [`${dir} hat schon eine quelle.json`] };
  const here = dirname(fileURLToPath(import.meta.url));
  const template = [join(here, '../../examples/sonnensystem'), join(here, 'vorlage')].find((p) =>
    existsSync(join(p, 'quelle.json')),
  );
  if (!template) return { ok: false, written: [], messages: ['Die Vorlage wurde nicht gefunden.'] };
  cpSync(template, dir, { recursive: true });
  return {
    ok: true,
    written: ['quelle.json'],
    messages: [
      `${dir} aus der Vorlage angelegt. Bearbeite quelle.json, lege Bilder in img/ ab und starte: kompassme build ${dir}`,
    ],
  };
}

function main(argv: string[]) {
  const [cmd, dir, ...rest] = argv;
  const opt = (name: string) => {
    const i = rest.indexOf(name);
    return i >= 0 ? rest[i + 1] : undefined;
  };
  let r: BuildResult;
  if (cmd === 'build' && dir)
    r = build(resolve(dir), {
      out: opt('--out') && resolve(opt('--out') as string),
      today: opt('--today'),
    });
  else if (cmd === 'new' && dir) r = create(resolve(dir));
  else {
    console.log(
      'Aufruf:\n  kompassme new <ordner>\n  kompassme build <ordner> [--out <ordner>] [--today JJJJ-MM-TT]',
    );
    process.exit(cmd ? 1 : 0);
  }
  r.messages.forEach((m) => (r.ok ? console.log(m) : console.error(m)));
  if (r.written.length) console.log(`Geschrieben: ${r.written.join(', ')}`);
  process.exit(r.ok ? 0 : 1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2));
