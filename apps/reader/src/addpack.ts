/** Reads what a parent pasted or opened: a finished .lernpaket or a Quelle from an AI chat. */
import {
  compile,
  migratePack,
  migrateQuelle,
  readPack,
  validatePack,
  type Issue,
  type Pack,
} from '../../../packages/core/src/index.ts';
import catalog from '../../../packages/pictures/index.json' with { type: 'json' };

const CATALOG_IDS = catalog.pictures.map((p: { id: string }) => p.id);

export interface ReadOutcome {
  pack: Pack | null;
  errors: Issue[];
  warnings: Issue[];
  repairs: string[];
  grammar: string | null;
  /** true when the text was a finished pack file, not an AI chat answer */
  file: boolean;
}

export function readInput(text: string, day: string): ReadOutcome {
  const r = readPack(text);
  if (!r.ok)
    return {
      pack: null,
      errors: [{ level: 'error', where: 'Text', message: r.error! }],
      warnings: [],
      repairs: r.repairs,
      grammar: null,
      file: false,
    };
  const v = r.value;
  if (v && typeof v === 'object' && v.pack && Array.isArray(v.units)) {
    let pack: Pack;
    try {
      pack = migratePack(v);
    } catch (e) {
      return {
        pack: null,
        errors: [{ level: 'error', where: 'Datei', message: (e as Error).message }],
        warnings: [],
        repairs: r.repairs,
        grammar: null,
        file: true,
      };
    }
    const problems = validatePack(pack, new TextEncoder().encode(text).length);
    return {
      pack: problems.length ? null : pack,
      errors: problems.map((m) => ({ level: 'error', where: 'Datei', message: m })),
      warnings: [],
      repairs: r.repairs,
      grammar: null,
      file: true,
    };
  }
  const c = compile(migrateQuelle(v), { catalog: CATALOG_IDS, today: day });
  const problems = c.errors.length ? [] : validatePack(c.pack);
  const errors = c.errors.concat(
    problems.map((m) => ({ level: 'error' as const, where: 'Paket', message: m })),
  );
  return {
    pack: errors.length ? null : c.pack,
    errors,
    warnings: c.warnings,
    repairs: r.repairs,
    grammar: c.grammar,
    file: false,
  };
}
