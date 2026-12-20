/**
 * Printed practice sheets (change log 17, 18). The app builds them from the cards at print time,
 * so every print is a new variant; Papieraufgaben come from the pack. Pure data: the app lays
 * the sheets out for A4.
 */
import { answerText, explain, genQuestion, maxLevel, statement, type PackIndex } from './engine.ts';
import { TENSES, TENSE_NAMES, type Forms } from './grammar.ts';
import { rockCards } from './path.ts';
import { buildSession } from './planner.ts';
import { peek, troubleSpots, type Progress } from './progress.ts';
import { maskWord } from './text.ts';
import type { Question, Unit } from './types.ts';
import { addDays, shuffle, type Rnd } from './util.ts';

export type SheetKind =
  | 'heute'
  | 'stolpersteine'
  | 'probetest'
  | 'merkblatt'
  | 'rechnen'
  | 'abschreiben'
  | 'luecken'
  | 'tabelle'
  | 'papier';

export type ItemKind =
  'choice' | 'multi' | 'order' | 'write' | 'calc' | 'copy' | 'table' | 'read' | 'task';

export interface PrintItem {
  /** number on the sheet (read boxes have none) */
  n: number | null;
  kind: ItemKind;
  prompt: string;
  /** big text: "___ Fahrrad", a masked word, a word to copy */
  display?: string;
  options?: { v: string; imageId?: string }[];
  imageId?: string;
  /** writing lines to leave */
  lines?: number;
  /** words to use (sentence tasks) */
  words?: string[];
  /** tables (Lernwörter) */
  header?: string[];
  rows?: string[][];
  /** for the answer sheet */
  answer: string;
  /** card behind the item: lets the parent enter the result afterwards */
  unit?: string;
  level?: number;
  topic: string;
}

export interface Sheet {
  kind: SheetKind;
  title: string;
  intro: string;
  /** school lines (with helper lines) up to age 9, plain lines from 10 */
  lineStyle: 'school' | 'plain';
  items: PrintItem[];
}

export interface SheetChoice {
  kind: SheetKind;
  title: string;
  note: string;
  /** needs a child's progress */
  personal: boolean;
}

const KNOWLEDGE = (u: Unit) => u.type !== 'word' && u.type !== 'skill';

const lineStyleOf = (idx: PackIndex): 'school' | 'plain' =>
  idx.pack.learner.band === '6-7' || idx.pack.learner.band === '8-9' ? 'school' : 'plain';

/** The sheets that make sense for this pack (and child, when progress is given). */
export function sheetChoices(idx: PackIndex, p?: Progress, today?: string): SheetChoice[] {
  const has = (f: (u: Unit) => boolean) => idx.units.some(f);
  const out: SheetChoice[] = [];
  if (p) {
    out.push({
      kind: 'heute',
      title: 'Heute auf Papier',
      note: 'Die Runde von heute zum Ausfüllen',
      personal: true,
    });
    if (today && stumbled(p, idx, today).length)
      out.push({
        kind: 'stolpersteine',
        title: 'Stolperstein-Blatt',
        note: 'Was zuletzt schwierig war',
        personal: true,
      });
  }
  if (has(KNOWLEDGE)) {
    out.push({
      kind: 'probetest',
      title: 'Probetest',
      note: 'Gemischte Fragen wie im Test',
      personal: false,
    });
    out.push({
      kind: 'merkblatt',
      title: 'Merkblatt',
      note: 'Alles Wichtige zum Lesen',
      personal: false,
    });
  }
  if (has((u) => u.type === 'skill'))
    out.push({
      kind: 'rechnen',
      title: 'Rechenblatt',
      note: 'Neue Zahlen bei jedem Druck',
      personal: false,
    });
  if (has((u) => u.type === 'word')) {
    out.push({
      kind: 'abschreiben',
      title: 'Lernwörter abschreiben',
      note: 'Schön abschreiben auf Linien',
      personal: false,
    });
    out.push({
      kind: 'luecken',
      title: 'Lückenwörter',
      note: 'Fehlende Buchstaben ergänzen',
      personal: false,
    });
    if (
      has(
        (u) =>
          u.type === 'word' &&
          (u.data.article || u.data.plural || u.data.forms || u.data.comparison),
      )
    )
      out.push({
        kind: 'tabelle',
        title: 'Wörter-Tabelle',
        note: 'Artikel, Mehrzahl und Formen',
        personal: false,
      });
  }
  if (idx.pack.topics.some((t) => t.paper?.length))
    out.push({
      kind: 'papier',
      title: 'Papieraufgaben',
      note: 'Aufgaben wie auf dem Arbeitsblatt',
      personal: false,
    });
  return out;
}

/** Cards answered wrong lately: the rocks of all topics, then the most frequent mistakes. */
function stumbled(p: Progress, idx: PackIndex, today: string): string[] {
  const ids = new Set<string>();
  for (const t of idx.pack.topics) rockCards(p, idx, today, t.id).cards.forEach((c) => ids.add(c));
  const since = addDays(today, -13);
  const recent = { ...p, log: p.log.filter((e) => e.day >= since) };
  for (const t of troubleSpots(recent, 20)) if (idx.byId[t.unit]) ids.add(t.unit);
  return [...ids];
}

/** A question as a printed item. Listen-and-write cannot be printed, so it becomes missing letters. */
function itemOf(q: Question, u: Unit, n: number): PrintItem {
  const base = { n, unit: u.id, level: q.level, topic: u.topic, imageId: q.visual?.imageId };
  const answer = answerText(q);
  if (q.format === 'mc')
    return {
      ...base,
      kind: 'choice',
      prompt: q.prompt,
      display: q.display,
      options: q.options,
      answer,
    };
  if (q.format === 'tf')
    return {
      ...base,
      kind: 'choice',
      prompt: `Richtig oder falsch? „${q.prompt}“`,
      options: [{ v: 'Richtig' }, { v: 'Falsch' }],
      answer: q.correct === true || q.correct === 'Richtig' ? 'Richtig' : 'Falsch',
    };
  if (q.format === 'multi')
    return {
      ...base,
      kind: 'multi',
      prompt: q.prompt + ' (Kreuze alle richtigen an.)',
      options: q.options,
      answer,
    };
  if (q.format === 'order')
    return {
      ...base,
      kind: 'order',
      prompt: q.prompt.replace(
        /Tipp(e|) sie der Reihe nach an\.?/,
        'Schreib die richtige Zahl in jedes Kästchen.',
      ),
      options: q.options,
      answer: (q.correct as string[]).join(' → '),
    };
  if (q.format === 'number')
    return {
      ...base,
      kind: 'calc',
      prompt: q.prompt,
      answer: q.solution?.length ? `${answer}   (${q.solution.join('; ')})` : answer,
    };
  return {
    ...base,
    kind: 'write',
    prompt: q.prompt.replace(/^Hör gut zu und /, ''),
    display: q.masked || q.display,
    lines: 1,
    answer,
  };
}

/** A printable question for one card; never one that needs listening. */
function printable(u: Unit, level: number, idx: PackIndex, rnd: Rnd): Question {
  let lvl = Math.max(1, Math.min(level, maxLevel(u, idx)));
  for (let k = 0; k < 8; k++) {
    const q = genQuestion(u, lvl, idx, rnd);
    if (!(q.speak && q.format === 'type' && !q.masked)) return q;
    if (k > 3) lvl = 2;
  }
  return genQuestion(u, 1, idx, rnd);
}

const levelFor = (u: Unit, idx: PackIndex, p: Progress | undefined, rnd: Rnd) =>
  p && peek(p, u.id).st !== 'new'
    ? peek(p, u.id).lvl
    : 1 + Math.floor(rnd() * Math.min(2, maxLevel(u, idx)));

const wordText = (u: Unit) => (u.data.article ? u.data.article + ' ' : '') + u.data.word;

const formsRow = (forms: Forms) =>
  TENSES.filter((t) => forms[t]?.er).map((t) => [TENSE_NAMES[t], 'er/sie/es ' + forms[t]!.er![0]]);

export function buildSheet(
  kind: SheetKind,
  idx: PackIndex,
  rnd: Rnd,
  opts: { progress?: Progress; today?: string } = {},
): Sheet {
  const p = opts.progress;
  const today = opts.today || new Date().toISOString().slice(0, 10);
  const lineStyle = lineStyleOf(idx);
  const core = idx.units.filter((u) => u.scope === 'core');
  const items: PrintItem[] = [];
  let n = 0;
  const ask = (u: Unit, level: number) => items.push(itemOf(printable(u, level, idx, rnd), u, ++n));
  const sheet = (title: string, intro: string): Sheet => ({ kind, title, intro, lineStyle, items });

  switch (kind) {
    case 'heute': {
      const steps = buildSession(structuredClone(p!), idx, today, rnd, false).steps;
      const use = steps.length
        ? steps
        : buildSession(structuredClone(p!), idx, today, rnd, true).steps;
      // New cards go together at the top, so a question never sits right under its answer.
      const fresh: string[] = [];
      let firstTopic = '';
      for (const s of use) {
        const u = idx.byId[s.id];
        if (!u) continue;
        if (s.kind === 'short') {
          if (u.type !== 'skill') fresh.push('• ' + explain(u, idx));
          firstTopic ||= u.topic;
        } else ask(u, s.level ?? peek(p!, u.id).lvl);
      }
      if (fresh.length)
        items.unshift({
          n: null,
          kind: 'read',
          prompt: 'Neu heute – lies zuerst und falte diesen Teil dann nach hinten:',
          display: fresh.join('\n'),
          answer: '',
          topic: firstTopic,
        });
      return sheet(
        'Heute auf Papier',
        'Die Runde von heute. Lies die neuen Karten zuerst, dann beantworte die Fragen.',
      );
    }
    case 'stolpersteine': {
      for (const id of stumbled(p!, idx, today).slice(0, 12))
        ask(idx.byId[id], 1 + Math.floor(rnd() * 2));
      return sheet(
        'Stolperstein-Blatt',
        'Diese Fragen waren zuletzt knifflig. Jetzt klappen sie bestimmt!',
      );
    }
    case 'probetest': {
      const pool = shuffle(core.filter(KNOWLEDGE), rnd).slice(0, 12);
      const maths = shuffle(
        core.filter((u) => u.type === 'skill'),
        rnd,
      ).slice(0, 3);
      for (const u of [...pool, ...maths]) ask(u, levelFor(u, idx, p, rnd));
      return sheet('Probetest', 'Beantworte die Fragen ohne Hilfe. So übst du für den Test.');
    }
    case 'merkblatt': {
      for (const t of idx.pack.topics) {
        const us = core.filter((u) => u.topic === t.id && KNOWLEDGE(u));
        if (!us.length) continue;
        items.push({
          n: null,
          kind: 'read',
          prompt: t.name,
          display: us.map((u) => '• ' + explain(u, idx)).join('\n'),
          answer: '',
          topic: t.id,
        });
      }
      return sheet(
        'Merkblatt',
        'Lies das Merkblatt in Ruhe durch. Das ist das Wichtigste für den Test.',
      );
    }
    case 'rechnen': {
      const skills = core.filter((u) => u.type === 'skill');
      const per = Math.max(3, Math.min(8, Math.floor(18 / Math.max(1, skills.length))));
      for (const u of skills)
        for (let k = 0; k < per; k++) {
          const q = genQuestion(u, Math.max(2, Math.min(3, maxLevel(u, idx))), idx, rnd);
          items.push(itemOf(q, u, ++n));
        }
      return sheet(
        'Rechenblatt',
        'Rechne jede Aufgabe aus. Neben dem Blatt ist Platz zum Nebenrechnen.',
      );
    }
    case 'abschreiben': {
      for (const u of core.filter((x) => x.type === 'word'))
        items.push({
          n: ++n,
          kind: 'copy',
          prompt: '',
          display: wordText(u),
          lines: 1,
          answer: wordText(u),
          unit: u.id,
          level: 2,
          topic: u.topic,
        });
      return sheet(
        'Lernwörter abschreiben',
        'Schreib jedes Wort zweimal schön ab. Achte auf große und kleine Buchstaben.',
      );
    }
    case 'luecken': {
      for (const u of shuffle(
        core.filter((x) => x.type === 'word'),
        rnd,
      )) {
        const w: string = u.data.word;
        items.push({
          n: ++n,
          kind: 'write',
          prompt: '',
          display:
            (u.data.article ? u.data.article + ' ' : '') + maskWord(w, w.length > 6 ? 2 : 1, rnd),
          lines: 1,
          answer: wordText(u),
          unit: u.id,
          level: 2,
          topic: u.topic,
        });
      }
      return sheet(
        'Lückenwörter',
        'Welche Buchstaben fehlen? Schreib das ganze Wort mit Artikel auf die Linie.',
      );
    }
    case 'tabelle': {
      const words = core.filter((x) => x.type === 'word');
      const nouns = words.filter((u) => u.data.article || u.data.plural);
      if (nouns.length) {
        const plural = nouns.some((u) => u.data.plural);
        items.push({
          n: ++n,
          kind: 'table',
          prompt: 'Schreib den Artikel' + (plural ? ' und die Mehrzahl' : '') + ' dazu.',
          header: plural ? ['Artikel', 'Wort', 'Mehrzahl'] : ['Artikel', 'Wort'],
          rows: nouns.map((u) =>
            plural ? ['', u.data.word, u.data.plural ? 'die ' : '–'] : ['', u.data.word],
          ),
          answer: nouns
            .map((u) => wordText(u) + (u.data.plural ? ' – die ' + u.data.plural : ''))
            .join('; '),
          topic: nouns[0].topic,
        });
      }
      for (const u of words.filter((x) => x.data.forms && Object.keys(x.data.forms).length)) {
        const rows = formsRow(u.data.forms);
        if (!rows.length) continue;
        items.push({
          n: ++n,
          kind: 'table',
          prompt: `Schreib die Formen von „${u.data.word}“.`,
          header: ['Zeit', 'Form'],
          rows: rows.map(([t]) => [t, 'er/sie/es ']),
          answer: rows.map(([t, f]) => `${t}: ${f}`).join('; '),
          unit: u.id,
          topic: u.topic,
        });
      }
      const adj = words.filter((u) => u.data.comparison);
      if (adj.length)
        items.push({
          n: ++n,
          kind: 'table',
          prompt: 'Steigere die Wörter.',
          header: ['Grundform', '1. Steigerung', '2. Steigerung'],
          rows: adj.map((u) => [u.data.word, '', 'am ']),
          answer: adj
            .map((u) => `${u.data.word} – ${u.data.comparison[0]} – ${u.data.comparison[1]}`)
            .join('; '),
          topic: adj[0].topic,
        });
      return sheet('Wörter-Tabelle', 'Fülle die Tabelle aus.');
    }
    case 'papier': {
      for (const t of idx.pack.topics)
        for (const x of t.paper || [])
          items.push({
            n: ++n,
            kind: 'task',
            prompt: x.task,
            words: x.words,
            lines: x.lines,
            answer: x.answer,
            topic: t.id,
          });
      return sheet(
        'Papieraufgaben',
        'Lies jede Aufgabe genau und schreib deine Antwort auf die Linien.',
      );
    }
  }
}

/** Short text of a card for the result list ("Ergebnis eintragen"). */
export const cardLabel = (u: Unit, idx: PackIndex) =>
  u.type === 'word' ? wordText(u) : statement(u, idx);
