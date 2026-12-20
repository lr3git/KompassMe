/**
 * Compiler: turns the Quelle format (what an AI chat or a person writes) into a Pack (what the app runs).
 * No file access here: pictures given as files are resolved by a function the caller passes in.
 */
import {
  ARTICLES,
  IRREGULAR,
  KIND_NAMES,
  NOUN_ARTICLES,
  PERSONS,
  TENSES,
  WORD_KINDS,
  grammarSummary,
  inferKind,
  isCap,
  normaliseForms,
  type Person,
  type Tense,
  type WordInfo,
} from './grammar.ts';
import { tidy } from './text.ts';
import { PAPER_KINDS, type PaperTask } from './paper.ts';
import { BANDS, bandForAge, LEGACY_BANDS } from './bands.ts';
import { SKILL_KINDS } from './maths.ts';
import type { BandId, Json, Pack, Picture, SourceRef, Unit } from './types.ts';
import { dateStr, slug } from './util.ts';

export const SCHEMA_VERSION = '1.0';

export interface Issue {
  level: 'error' | 'warning';
  /** where in the Quelle, in words a parent understands */
  where: string;
  message: string;
}

export interface CoverageRow {
  key: string;
  where: string;
  what: string;
  units: number;
  state: 'covered' | 'skipped' | 'left out' | 'missing';
  reason: string;
}

export interface CompileResult {
  pack: Pack;
  errors: Issue[];
  warnings: Issue[];
  coverage: CoverageRow[];
  /** one line for the parent: what the Lernwörter practise beyond spelling */
  grammar: string | null;
}

/** Reads a picture given as a file. Returns the picture without its id, or an error message. */
export type FileResolver = (
  file: string,
) => { kind: 'svg'; svg: string } | { kind: 'data'; data: string } | { error: string };

// Unit fields that are not part of the unit's data.
const UNIT_FIELDS = new Set([
  'id',
  'type',
  'topic',
  'statement',
  'more',
  'importance',
  'scope',
  'origin',
  'source',
  'image',
  'emoji',
  'bonus',
  'supporting',
  'rel',
]);
const ORIGINS = ['extracted', 'parent', 'bonus-web'];
const PICTURE_ORIGINS = ['own', 'licensed', 'source-photo'];

export function compile(
  src: Json,
  options: { resolveFile?: FileResolver; catalog?: string[]; today?: string } = {},
): CompileResult {
  const errors: Issue[] = [],
    warnings: Issue[] = [],
    units: Unit[] = [],
    images: Record<string, Picture> = {},
    ids = new Set<string>();
  const err = (where: string, message: string) => errors.push({ level: 'error', where, message });
  const warn = (where: string, message: string) =>
    warnings.push({ level: 'warning', where, message });
  if (!src || typeof src !== 'object' || Array.isArray(src)) {
    err('Datei', 'Das ist kein Lernpaket: Es muss ein JSON-Objekt sein, das mit { beginnt.');
    return { pack: emptyPack(), errors, warnings, coverage: [], grammar: null };
  }
  if (src.schema && !['0.2', '1.0'].includes(String(src.schema)))
    err(
      'Kopf',
      `Unbekannte Formatversion "${src.schema}". Diese App kennt 1.0; bitte die App aktualisieren.`,
    );

  const rel: Record<string, Json> = {},
    grp: Record<string, Json> = {};
  (src.relations || []).forEach((r: Json) => (rel[r.id] = r));
  (src.groups || []).forEach((g: Json) => (grp[g.id] = g));
  const sources: Json[] =
    src.sources && src.sources.length
      ? src.sources
      : [{ id: 's1', kind: 'other', name: 'Material', status: 'readable' }];
  const srcIds = new Set(sources.map((s) => s.id)),
    parts: Record<string, Json> = {};
  sources.forEach((s) =>
    (s.parts || []).forEach((p: Json) => {
      const key = s.id + '/' + p.id;
      if (parts[key]) err(`Quelle ${s.id}`, `Der Teil ${key} steht zweimal in der Liste.`);
      if (!p.id || !p.what)
        err(`Quelle ${s.id}`, 'Jeder Teil einer Quelle braucht "id" und "what" (was dort steht).');
      parts[key] = p;
    }),
  );
  const hasParts = (sid: string) => sources.some((s) => s.id === sid && (s.parts || []).length);
  const parseRef = (ref: Json, fallback: string | null): SourceRef | null => {
    if (ref == null) return fallback ? { sourceId: fallback } : null;
    if (typeof ref === 'string') {
      const [sourceId, part] = ref.split('/');
      return part ? { sourceId, part } : { sourceId };
    }
    return { ...ref };
  };

  function image(
    spec: Json,
    where: string,
    sourceId: string | null,
    fallbackAlt?: string,
  ): string | null {
    if (!spec) return null;
    const s = typeof spec === 'string' ? { file: spec } : spec;
    const alt = s.alt || fallbackAlt || 'Bild';
    if (s.catalog) {
      const id = 'img-cat-' + slug(s.catalog);
      if (options.catalog && !options.catalog.includes(s.catalog))
        err(
          where,
          `Das Bild "${s.catalog}" gibt es im Bilderkatalog nicht. Nimm eine Bild-ID aus der Liste oder lass das Bild weg.`,
        );
      images[id] = { id, kind: 'catalog', origin: 'catalog', alt, ref: s.catalog };
      return id;
    }
    const origin = s.origin || 'own';
    if (!PICTURE_ORIGINS.includes(origin))
      err(
        where,
        'Die Herkunft eines Bildes ("origin") muss "own", "licensed" oder "source-photo" sein.',
      );
    const base = s.file
      ? s.file
          .split('/')
          .pop()
          .replace(/\.[^.]+$/, '')
      : s.name || where;
    const id = 'img-' + slug(base);
    if (images[id]) return id;
    const extra = origin === 'source-photo' && sourceId ? { sourceId } : {};
    if (s.data) {
      if (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(s.data))
        err(
          where,
          'Ein eingebettetes Bild muss ein PNG-, JPEG-, WebP- oder GIF-Bild sein (data:image/…;base64,…).',
        );
      images[id] = {
        id,
        kind: 'data',
        origin,
        alt,
        data: s.data,
        ...extra,
        ...(s.licence ? { licence: s.licence } : {}),
      };
      return id;
    }
    if (s.svg) {
      images[id] = {
        id,
        kind: 'svg',
        origin,
        alt,
        svg: String(s.svg).trim(),
        ...(s.licence ? { licence: s.licence } : {}),
      };
      return id;
    }
    if (s.file) {
      if (!options.resolveFile) {
        err(
          where,
          `Das Bild "${s.file}" ist eine Datei; hier können nur eingebettete Bilder oder Katalog-Bilder verwendet werden.`,
        );
        return null;
      }
      const r = options.resolveFile(s.file);
      if ('error' in r) {
        err(where, r.error);
        return null;
      }
      images[id] = {
        id,
        ...r,
        origin,
        alt,
        file: s.file,
        ...extra,
        ...(s.licence ? { licence: s.licence } : {}),
      } as Picture;
      return id;
    }
    err(where, 'Ein Bild braucht "catalog" (Bild aus dem Katalog), "file", "data" oder "svg".');
    return null;
  }

  (src.topics || []).forEach((t: Json, ti: number) => {
    if (!t.id || !t.name) err(`Thema ${ti + 1}`, 'Jedes Thema braucht "id" und "name".');
    if (!(t.units || []).length) warn(`Thema „${t.name}“`, 'Dieses Thema hat keine Einheiten.');
    (t.units || []).forEach((raw: Json, i: number) => {
      const where = `Thema „${t.name}“, Einheit ${i + 1}${raw && raw.id ? ` (${raw.id})` : ''}`;
      if (!raw || typeof raw !== 'object') {
        err(where, 'Eine Einheit muss ein JSON-Objekt sein.');
        return;
      }
      let type = raw.type,
        autoId: string;
      if (raw.rel) {
        type = 'pair';
        const r = rel[raw.rel];
        if (!r) {
          err(
            where,
            `Die Tabelle "${raw.rel}" gibt es nicht. Lege sie unter "relations" an oder korrigiere den Namen.`,
          );
          return;
        }
        autoId = `u-${r.idPrefix || r.id}-${slug(raw[r.idFrom || 'a'] || '')}`;
      } else if (raw.group) {
        type = raw.members ? 'set' : 'visual';
        const g = grp[raw.group];
        if (!g) {
          err(
            where,
            `Die Gruppe "${raw.group}" gibt es nicht. Lege sie unter "groups" an oder korrigiere den Namen.`,
          );
          return;
        }
        autoId = `u-${g.idPrefix || g.id}-${slug(raw.label || '')}`;
      } else if (raw.word != null) {
        type = 'word';
        autoId = 'u-wort-' + slug(String(raw.word));
      } else if (raw.skill != null) {
        type = 'skill';
        autoId =
          'u-' +
          slug(
            [raw.skill, raw.max, (raw.tables || []).join('-'), raw.to, raw.carry, raw.remainder]
              .filter((x) => x != null && x !== '')
              .join('-'),
          );
      } else {
        type = type || (raw.items ? 'order' : raw.members ? 'set' : 'fact');
        autoId =
          'u-' +
          slug(raw.name || raw.statement || raw.q || raw.gap || where)
            .split('-')
            .slice(0, 4)
            .join('-');
      }
      const id = raw.id
        ? String(raw.id).startsWith('u-')
          ? String(raw.id)
          : 'u-' + raw.id
        : autoId;
      if (ids.has(id)) {
        err(
          where,
          `Die id "${id}" kommt zweimal vor. Gib einer der beiden Einheiten eine eigene "id".`,
        );
        return;
      }
      ids.add(id);
      const data: Json = {};
      if (type === 'pair') data.relation = raw.rel;
      for (const [k, v] of Object.entries(raw)) if (!UNIT_FIELDS.has(k)) data[k] = v;
      const origin = raw.origin || 'extracted';
      if (!ORIGINS.includes(origin))
        err(where, '"origin" muss "extracted" (aus dem Material), "parent" oder "bonus-web" sein.');
      const ref = parseRef(raw.source, origin === 'extracted' ? sources[0].id : null);
      if (ref && !srcIds.has(ref.sourceId))
        err(where, `Die Quelle "${ref.sourceId}" gibt es nicht. Nimm eine id aus "sources".`);
      else if (ref && ref.part && !parts[ref.sourceId + '/' + ref.part])
        err(
          where,
          `Den Teil "${ref.sourceId}/${ref.part}" gibt es nicht. Nimm einen Teil aus "sources".`,
        );
      else if (
        origin === 'extracted' &&
        ref &&
        !ref.part &&
        hasParts(ref.sourceId) &&
        type !== 'skill'
      )
        err(
          where,
          `Sag, aus welchem Teil der Quelle das stammt, z. B. "source": "${ref.sourceId}/p1".`,
        );
      if (ref && ref.part)
        ref.where = parts[ref.sourceId + '/' + ref.part]
          ? parts[ref.sourceId + '/' + ref.part].where
          : undefined;
      const sourceId = ref ? ref.sourceId : null;
      const scope = raw.bonus ? 'bonus' : raw.scope || 'core';
      const g = raw.group ? grp[raw.group] : null;
      const u: Unit = {
        id,
        topic: t.id,
        type,
        statement: raw.statement || null,
        more: raw.more || null,
        data,
        importance: raw.supporting ? 'supporting' : raw.importance || 'key',
        scope,
        origin,
        source: ref,
        imageId: image(raw.image, where, sourceId, g && g.imageAlt),
        emoji: raw.emoji || null,
      };
      checkShape(u, data, where, src, g, err);
      if (type === 'word' && typeof data.word === 'string')
        checkWord(u, data, where, err, warn, (r) => {
          const x = parseRef(r, null);
          return x && srcIds.has(x.sourceId) && (!x.part || parts[x.sourceId + '/' + x.part])
            ? null
            : `Die Quelle "${r}" gibt es nicht. Nimm eine id wie "s1/p2" aus "sources".`;
        });
      units.push(u);
    });
  });

  // Coverage: every part of every readable source is taught, deliberately skipped, or reported as unreadable.
  const leftOut = new Set(
    ((src.report || {}).leftOut || [])
      .filter((l: Json) => l.part)
      .map((l: Json) => l.sourceId + '/' + l.part),
  );
  const coverage: CoverageRow[] = [];
  sources.forEach((s) => {
    if (s.status === 'rejected') return;
    if (!(s.parts || []).length) {
      if (src.sources && src.sources.length)
        warn(
          `Quelle ${s.id}`,
          `Die Quelle „${s.name}“ hat keine Teile ("parts"), daher konnte nicht geprüft werden, ob alles abgedeckt ist.`,
        );
      return;
    }
    s.parts.forEach((p: Json) => {
      const key = s.id + '/' + p.id,
        // a part counts as covered by cards, by a verb table (formsSource) or by Papieraufgaben
        n =
          units.filter(
            (u) =>
              (u.source && u.source.sourceId === s.id && u.source.part === p.id) ||
              u.data?.formsSource === key,
          ).length +
          (src.topics || [])
            .flatMap((t: Json) => (Array.isArray(t.paper) ? t.paper : []))
            .filter((x: Json) => x && x.source === key).length;
      const state = n ? 'covered' : p.skip ? 'skipped' : leftOut.has(key) ? 'left out' : 'missing';
      coverage.push({
        key,
        where: p.where || '',
        what: p.what,
        units: n,
        state,
        reason: p.skip || '',
      });
      if (state === 'missing')
        err(
          `Quelle ${key}`,
          `„${p.where ? p.where + ': ' : ''}${p.what}“ wird von keiner Einheit abgedeckt. Füge Einheiten dazu hinzu, markiere den Teil mit "skip" und einem Grund, oder trage ihn unter report.leftOut ein.`,
        );
    });
  });

  // Tables and groups need enough entries for three wrong options.
  Object.values(rel).forEach((r) => {
    const n = units.filter((u) => u.type === 'pair' && u.data.relation === r.id).length;
    if (!n) warn(`Tabelle "${r.id}"`, 'Diese Tabelle wird nicht verwendet.');
    else if (n < 4 && !r.poolA && !r.poolB && !r.extraB)
      err(
        `Tabelle "${r.id}"`,
        `Die Tabelle hat nur ${n} Zeilen. Sie braucht mindestens 4, oder eine Liste falscher Antworten ("poolB" oder "extraB").`,
      );
    ['forward', 'statement'].forEach((k) => {
      if (!r[k]) err(`Tabelle "${r.id}"`, `Die Tabelle braucht "${k}".`);
    });
    if (r.poolA && !(src.pools || {})[r.poolA])
      err(`Tabelle "${r.id}"`, `Die Liste "${r.poolA}" gibt es nicht unter "pools".`);
    if (r.poolB && !(src.pools || {})[r.poolB])
      err(`Tabelle "${r.id}"`, `Die Liste "${r.poolB}" gibt es nicht unter "pools".`);
  });
  Object.values(grp).forEach((g) => {
    const n = units.filter((u) => u.data.group === g.id).length;
    if (!n) warn(`Gruppe "${g.id}"`, 'Diese Gruppe wird nicht verwendet.');
    else if (n + (g.extraLabels || []).length < 4)
      err(`Gruppe "${g.id}"`, `Die Gruppe hat nur ${n} Einträge. Sie braucht mindestens 4.`);
    if (!g.prompt && !g.labelPrompt)
      err(`Gruppe "${g.id}"`, 'Die Gruppe braucht "prompt" (Frage zum Bild) oder "labelPrompt".');
  });

  const core = units.filter((u) => u.scope === 'core'),
    key = core.filter((u) => u.importance === 'key');
  if (core.length >= 20 && key.length / core.length > 0.75)
    warn(
      'Ganzes Paket',
      `${key.length} von ${core.length} Einheiten sind als wichtig markiert. Markiere Nebenfakten mit "supporting": true, damit zuerst das Wichtigste geübt wird.`,
    );
  const bonus = units.length - core.length;
  if (bonus && bonus / units.length > 0.25)
    warn(
      'Ganzes Paket',
      `${bonus} von ${units.length} Einheiten sind Bonus. Bonus sollte ein kleiner Teil bleiben.`,
    );

  // Header
  const learnerIn = src.learner || {};
  let band: string =
    learnerIn.band || (learnerIn.age ? bandForAge(Number(learnerIn.age)) : '10-11');
  if (LEGACY_BANDS[band]) band = LEGACY_BANDS[band];
  if (!(band in BANDS))
    err(
      'Kopf',
      `Die Altersstufe "${band}" gibt es nicht. Erlaubt: ${Object.keys(BANDS).join(', ')}.`,
    );
  const strip = (o: Json, keys: string[]) => {
    const c = { ...o };
    keys.forEach((k) => delete c[k]);
    return c;
  };
  // Papieraufgaben: tasks for printed sheets, written from the material, each with a source
  // part and a model answer for the parent.
  const paperOf = (t: Json): PaperTask[] => {
    if (t.paper == null) return [];
    const where = `Thema „${t.name || t.id}“, Papieraufgaben`;
    if (!Array.isArray(t.paper)) {
      err(where, '"paper" muss eine Liste von Aufgaben sein.');
      return [];
    }
    const out: PaperTask[] = [];
    t.paper.forEach((x: Json, i: number) => {
      const w = `${where} ${i + 1}`;
      if (!x || typeof x !== 'object')
        return err(w, 'Jede Papieraufgabe ist ein Objekt mit "task", "answer" und "source".');
      const task = typeof x.task === 'string' ? tidy(x.task) : '';
      const answer = typeof x.answer === 'string' ? tidy(x.answer) : '';
      if (!task) err(w, '"task" fehlt: die Aufgabe, wie sie auf dem Blatt steht.');
      else if (task.length > 400) err(w, '"task" ist zu lang (höchstens 400 Zeichen).');
      if (!answer) err(w, '"answer" fehlt: eine Musterlösung für die Eltern.');
      else if (answer.length > 600) err(w, '"answer" ist zu lang (höchstens 600 Zeichen).');
      const kind = x.kind ?? 'question';
      if (!PAPER_KINDS.includes(kind))
        err(w, `"kind" muss eins davon sein: ${PAPER_KINDS.join(', ')}.`);
      if (typeof x.source !== 'string' || !x.source)
        err(
          w,
          '"source" fehlt: der Teil des Materials, aus dem die Aufgabe kommt (z. B. "s1/p2").',
        );
      else {
        const r = parseRef(x.source, null);
        if (!r || !srcIds.has(r.sourceId) || (r.part && !parts[r.sourceId + '/' + r.part]))
          err(w, `Die Quelle "${x.source}" gibt es nicht. Nimm eine id wie "s1/p2" aus "sources".`);
      }
      const words = Array.isArray(x.words)
        ? x.words.filter((v: Json) => typeof v === 'string')
        : [];
      const lines = Number.isInteger(x.lines)
        ? Math.max(1, Math.min(12, x.lines))
        : kind === 'calc'
          ? 4
          : 3;
      out.push({
        id: `${t.id}-paper-${i + 1}`,
        kind,
        task,
        answer,
        source: x.source,
        ...(words.length ? { words } : {}),
        lines,
      });
    });
    return out;
  };
  const imageList = Object.values(images);
  const pack: Pack = {
    schema: '1.0',
    pack: {
      id: src.id,
      title: src.title,
      subtitle: src.subtitle || '',
      language: src.language || 'de',
      locale: src.locale || 'de-AT',
      created: src.created || options.today || dateStr(new Date()),
      examDate: src.examDate || null,
      subject: typeof src.subject === 'string' ? tidy(src.subject) : '',
      icon: src.icon || 'book',
      ...(src.startTitle ? { startTitle: src.startTitle } : {}),
      private: imageList.some((i) => i.origin === 'source-photo'),
      settings: {
        spelling: 'lenient',
        bonusDefault: false,
        bonusMaxShare: 0.2,
        ...(src.settings || {}),
      },
      meta: {
        madeWith: (src.meta && src.meta.madeWith) || 'unknown',
        checked: !!(src.meta && src.meta.checked),
        ...(src.promptVersion || (src.meta && src.meta.promptVersion)
          ? { promptVersion: src.promptVersion || src.meta.promptVersion }
          : {}),
      },
    },
    learner: {
      band: band as BandId,
      grade: '',
      country: 'AT',
      readingLevel: 'band-default',
      needs: [],
      ...strip(learnerIn, ['band', 'age']),
    },
    sources,
    topics: (src.topics || []).map((t: Json) => {
      const paper = paperOf(t);
      return { ...strip(t, ['units', 'paper']), ...(paper.length ? { paper } : {}) };
    }),
    pools: src.pools || {},
    relations: (src.relations || []).map((r: Json) => strip(r, ['idPrefix', 'idFrom'])),
    groups: (src.groups || []).map((g: Json) => strip(g, ['idPrefix', 'imageAlt'])),
    units,
    images: imageList,
    mockExam: {
      title: (src.mockExam && src.mockExam.title) || 'Probetest ' + (src.title || ''),
      count:
        (src.mockExam && src.mockExam.count) ||
        Math.min(24, Math.max(8, Math.round(core.length / 5))),
    },
    report: { leftOut: [], flagged: [], sourceNotes: [], ...(src.report || {}) },
  };
  pack.learner.band = band as BandId;
  if (!src.id || !/^[a-z0-9-]+$/.test(src.id))
    err(
      'Kopf',
      '"id" fehlt oder enthält andere Zeichen als a–z, 0–9 und -. Beispiel: "weltreise-2026".',
    );
  if (!src.title) err('Kopf', '"title" (der Name des Lernpakets) fehlt.');
  if (pack.pack.examDate && !/^\d{4}-\d{2}-\d{2}$/.test(pack.pack.examDate))
    err(
      'Kopf',
      '"examDate" muss so aussehen: 2026-12-07 (oder null, wenn es noch keinen Termin gibt).',
    );
  if (!['lenient', 'strict'].includes(pack.pack.settings.spelling))
    err(
      'Kopf',
      '"settings.spelling" muss "lenient" (Wissensfragen) oder "strict" (Rechtschreibung) sein.',
    );
  if (!units.length && !errors.length)
    err('Ganzes Paket', 'Das Lernpaket enthält keine Einheiten.');
  const grammar = grammarSummary(
    units.filter((u) => u.type === 'word').map((u) => u.data as WordInfo),
  );
  return { pack, errors, warnings, coverage, grammar };
}

/** Checks the fields each kind of unit needs. */
function checkShape(
  u: Unit,
  data: Json,
  where: string,
  src: Json,
  g: Json,
  err: (w: string, m: string) => void,
) {
  const t = u.type;
  if (t === 'fact') {
    if (!data.q && !data.gap && !data.tf)
      err(
        where,
        'Ein Fakt braucht eine Frage: "q", "gap" (Lückensatz) oder "tf" (richtig/falsch).',
      );
    if (data.q && data.answer == null) err(where, 'Zur Frage "q" fehlt die Antwort "answer".');
    if (data.q && !data.wrong && !data.pool)
      err(where, 'Zur Frage "q" fehlen falsche Antworten: "wrong" (mindestens 3) oder "pool".');
    if (data.q && data.wrong && data.wrong.length < 2)
      err(where, '"wrong" braucht mindestens 2 falsche Antworten, besser 3.');
    if (data.pool && !(src.pools || {})[data.pool])
      err(where, `Die Liste "${data.pool}" gibt es nicht unter "pools".`);
    if (data.gap && !String(data.gap).includes('___'))
      err(where, 'Im Lückensatz "gap" muss ___ an der Stelle der Antwort stehen.');
    if (data.gap && data.answer == null && data.gapAnswer == null)
      err(where, 'Zum Lückensatz fehlt die Antwort ("answer").');
    if (
      data.tf &&
      (!Array.isArray(data.tf) ||
        data.tf.some((x: Json) => typeof x.s !== 'string' || typeof x.ok !== 'boolean'))
    )
      err(where, '"tf" muss eine Liste wie [{"s": "Satz", "ok": true}] sein.');
  }
  if (t === 'set' && !g) {
    if (!data.name || !data.members || !data.nonMembers)
      err(where, 'Eine Menge braucht "name", "members" und "nonMembers".');
    if (!data.memberPrompt && !data.nonMemberPrompt && !data.tf)
      err(where, 'Eine Menge braucht "memberPrompt", "nonMemberPrompt" oder "tf".');
  }
  if (t === 'order') {
    if (!data.items || !data.prompts || !data.prompts.some((p: Json) => p.level === 1))
      err(
        where,
        'Eine Reihenfolge braucht "items" und mindestens eine Frage in "prompts" mit "level": 1.',
      );
    (data.prompts || []).forEach((p: Json) => {
      if (data.items && (p.i < 0 || p.i >= data.items.length))
        err(
          where,
          `Die Frage „${p.q}“ zeigt auf Eintrag ${p.i}, den es nicht gibt (gezählt ab 0).`,
        );
    });
  }
  if (t === 'visual' && !u.imageId) err(where, 'Eine Bild-Einheit braucht "image".');
  if (t === 'word') {
    const w = data.word;
    if (typeof w !== 'string' || !w.trim())
      err(where, 'Ein Lernwort braucht "word" mit dem richtig geschriebenen Wort.');
    else if (w.length > 40)
      err(where, `„${w}“ ist zu lang für ein Lernwort (höchstens 40 Zeichen).`);
    else if (w !== w.trim()) err(where, `„${w}“ hat Leerzeichen am Anfang oder Ende.`);
  }
  if (t === 'skill') {
    if (!SKILL_KINDS.includes(data.skill))
      err(where, `"skill" muss eins davon sein: ${SKILL_KINDS.join(', ')}.`);
    if (
      ['add', 'sub', 'round', 'place'].includes(data.skill) &&
      data.max != null &&
      !(Number.isInteger(data.max) && data.max >= 10 && data.max <= 100000)
    )
      err(where, '"max" muss eine ganze Zahl zwischen 10 und 100000 sein.');
    if (
      data.tables != null &&
      !(
        Array.isArray(data.tables) &&
        data.tables.length &&
        data.tables.every((n: Json) => Number.isInteger(n) && n >= 1 && n <= 20)
      )
    )
      err(where, '"tables" muss eine Liste von Reihen wie [7, 8] sein (Zahlen von 1 bis 20).');
    if (data.carry != null && !['yes', 'no', 'mixed'].includes(data.carry))
      err(where, '"carry" muss "yes", "no" oder "mixed" sein.');
    if (data.remainder != null && !['yes', 'no', 'mixed'].includes(data.remainder))
      err(where, '"remainder" muss "yes", "no" oder "mixed" sein.');
    if (data.skill === 'round' && data.to != null && ![10, 100, 1000].includes(data.to))
      err(where, '"to" muss 10, 100 oder 1000 sein.');
    if (data.skill === 'round' && (data.to ?? 10) >= (data.max ?? 1000))
      err(where, '"max" muss größer sein als die Stelle, auf die gerundet wird ("to").');
  }
}

/** Lernwörter: word kind, article, plural, verb forms and comparison, all taken from the material. */
function checkWord(
  u: Unit,
  data: Json,
  where: string,
  err: (w: string, m: string) => void,
  warn: (w: string, m: string) => void,
  refError: (r: string) => string | null,
) {
  const w: string = data.word;
  if (data.kind != null && !WORD_KINDS.includes(data.kind))
    err(where, `"kind" muss eins davon sein: ${WORD_KINDS.join(', ')}.`);
  const kind = inferKind(data);
  if (kind) data.kind = kind;
  if (data.article != null) {
    if (!ARTICLES.includes(data.article))
      err(where, '"article" muss "der", "die" oder "das" sein (klein geschrieben).');
    else if (kind !== 'noun') err(where, `Nur Nomen haben einen Artikel („${w}“ ist kein Nomen).`);
    else if (NOUN_ARTICLES[w] && NOUN_ARTICLES[w] !== data.article)
      warn(
        where,
        `Es heißt normalerweise „${NOUN_ARTICLES[w]} ${w}“, nicht „${data.article} ${w}“. Bitte im Material nachsehen.`,
      );
  } else if (kind === 'noun')
    warn(
      where,
      `Bei „${w}“ fehlt der Artikel. Steht er im Material, trag ihn als "article" ein; sonst wird er nicht geübt.`,
    );
  if ((kind === 'noun' || kind === 'name') && !isCap(w))
    warn(where, `„${w}“ ist ein ${KIND_NAMES[kind]} und wird großgeschrieben.`);
  if ((kind === 'verb' || kind === 'adjective') && isCap(w))
    warn(where, `„${w}“ ist ein ${KIND_NAMES[kind]} und wird kleingeschrieben.`);
  if (data.plural != null) {
    if (kind !== 'noun') err(where, 'Eine Mehrzahl ("plural") gibt es hier nur bei Nomen.');
    else if (typeof data.plural !== 'string' || !data.plural.trim())
      err(where, '"plural" muss die Mehrzahl als Text sein, z. B. "die Fahrräder".');
    else data.plural = data.plural.trim().replace(/^die\s+/i, '');
  }
  if (data.comparison != null) {
    if (kind !== 'adjective')
      err(where, 'Eine Steigerung ("comparison") gibt es nur bei Adjektiven.');
    else if (
      !Array.isArray(data.comparison) ||
      data.comparison.length !== 2 ||
      !String(data.comparison[1]).startsWith('am ')
    )
      err(where, '"comparison" muss zwei Formen haben, z. B. ["größer", "am größten"].');
  }
  if (data.forms != null) {
    if (kind !== 'verb') err(where, 'Formen ("forms") gibt es nur bei Verben.');
    else if (typeof data.forms !== 'object' || Array.isArray(data.forms))
      err(
        where,
        '"forms" muss ein Objekt sein, z. B. {"past": "ging", "perfect": "ist gegangen"}.',
      );
    else {
      for (const k of Object.keys(data.forms))
        if (!TENSES.includes(k as Tense))
          err(where, `"forms" kennt nur ${TENSES.join(', ')}, nicht "${k}".`);
      for (const t of TENSES) {
        const v = data.forms[t];
        if (v && typeof v === 'object' && !Array.isArray(v))
          for (const p of Object.keys(v))
            if (!PERSONS.includes(p as Person))
              err(where, `Personen in "forms" sind ${PERSONS.join(', ')}, nicht "${p}".`);
      }
      const ref = data.formsSource || (u.source ? null : 'fehlt');
      if (ref === 'fehlt')
        err(
          where,
          'Die Formen brauchen eine Quelle: "source" oder "formsSource" mit dem Teil des Materials.',
        );
      else if (ref) {
        const e = refError(ref);
        if (e) err(where, e);
      }
      const forms = normaliseForms(w, data.forms);
      const known = IRREGULAR[w];
      if (known) {
        const [pres, past, perf] = known;
        const er = (t: Tense) => forms[t]?.er || [];
        if (er('present').length && !er('present').includes(pres))
          err(where, `Gegenwart von „${w}“: „er ${pres}“, nicht „er ${er('present')[0]}“.`);
        if (er('past').length && !er('past').includes(past))
          err(where, `Mitvergangenheit von „${w}“: „er ${past}“, nicht „er ${er('past')[0]}“.`);
        if (er('perfect').length && !er('perfect').some((f) => perf.includes(f)))
          err(where, `Vergangenheit von „${w}“: „er ${perf[0]}“, nicht „er ${er('perfect')[0]}“.`);
      }
      if (!Object.keys(forms).length) err(where, '"forms" enthält keine Form.');
      data.forms = forms;
    }
  }
}

function emptyPack(): Pack {
  return compile({ id: 'leer', title: 'Leer', topics: [] }).pack;
}
