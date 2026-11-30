/** Question engine: turns units into questions and checks answers. Pure functions, no DOM. */
import { bandFor } from './bands.ts';
import { checkMaths, makeTask, skillStatement, type SkillSpec } from './maths.ts';
import {
  ARTICLES,
  AUX,
  PERSON_LABELS,
  PERSONS,
  TENSES,
  TENSE_NAMES,
  cap,
  capitalRule,
  isCap,
  wrongComparison,
  wrongForms,
  wrongPlurals,
  type Forms,
  type Person,
  type Tense,
  type WordKind,
} from './grammar.ts';
import { hintFor, maskWord, matchStrict, matchText, misspellings } from './text.ts';
import type { Band, Json, Pack, Question, Unit } from './types.ts';
import { fill, one, pick, shuffle, uniq, type Rnd } from './util.ts';

export interface PackIndex {
  pack: Pack;
  units: Unit[];
  byId: Record<string, Unit>;
  rel: Record<string, Json>;
  group: Record<string, Json>;
  img: Record<string, Json>;
  inRel: Record<string, Unit[]>;
  inGroup: Record<string, Unit[]>;
  band: Band;
  /** the Lernwörter mix capitalised and lower-case words, so "groß oder klein?" makes sense */
  mixedCase: boolean;
}

export function index(pack: Pack): PackIndex {
  const idx: PackIndex = {
    pack,
    units: pack.units,
    byId: {},
    rel: {},
    group: {},
    img: {},
    inRel: {},
    inGroup: {},
    band: bandFor(pack.learner.band),
    mixedCase: false,
  };
  const words = pack.units.filter((u) => u.type === 'word' && u.data.kind);
  idx.mixedCase = words.some((u) => isCap(u.data.word)) && words.some((u) => !isCap(u.data.word));
  pack.relations.forEach((r) => {
    idx.rel[r.id] = r;
    idx.inRel[r.id] = [];
  });
  pack.groups.forEach((g) => {
    idx.group[g.id] = g;
    idx.inGroup[g.id] = [];
  });
  pack.images.forEach((i) => (idx.img[i.id] = i));
  pack.units.forEach((u) => {
    idx.byId[u.id] = u;
    if (u.type === 'pair' && idx.inRel[u.data.relation]) idx.inRel[u.data.relation].push(u);
    if (u.data.group && idx.inGroup[u.data.group]) idx.inGroup[u.data.group].push(u);
  });
  return idx;
}

/** Every field of a pair row can be used in the relation's wording, e.g. {aAkk}. */
const pairVars = (d: Json) => ({
  ...d,
  aLong: d.aLong || d.a,
  bLong: d.bLong || d.b,
  bArt: d.bArt || '',
  aIn: d.aIn || 'in ' + d.a,
  bIn: d.bIn || d.b,
});
const member = (m: Json) => (typeof m === 'string' ? { t: m } : m);

export function statement(u: Unit, idx: PackIndex): string {
  if (u.statement) return u.statement;
  if (u.type === 'pair') return fill(idx.rel[u.data.relation].statement, pairVars(u.data));
  if (u.type === 'visual')
    return fill(idx.group[u.data.group].statement, {
      label: u.data.label,
      labelDat: u.data.labelDat || u.data.label,
    });
  if (u.type === 'word') return (u.data.article ? u.data.article + ' ' : '') + u.data.word;
  if (u.type === 'skill') return skillStatement(u.data as SkillSpec);
  return '';
}
export const explain = (u: Unit, idx: PackIndex): string =>
  statement(u, idx) + (u.more ? ' ' + u.more : '');

export function maxLevel(u: Unit, idx: PackIndex): number {
  const d = u.data;
  let m: number;
  if (u.type === 'pair') {
    const r = idx.rel[d.relation];
    m = r.typeSide === 'b' || (r.typeSide === 'a' && r.backward) ? 3 : 1;
  } else if (u.type === 'fact') m = d.gap || (d.q && !d.noType) ? 3 : 1;
  else if (u.type === 'order') m = !d.noOrder && d.orderPrompt ? 3 : 2;
  else m = 3;
  return Math.min(m, idx.band.maxLevel);
}

// ---------------------------------------------------------------- question builders
const TF = ['Richtig', 'Falsch'];
function mcQ(
  prompt: string,
  correct: string,
  distractors: string[],
  extra?: Partial<Question>,
): Question {
  return {
    unitId: '',
    level: 1,
    format: 'mc',
    prompt,
    correct,
    options: [correct].concat(distractors).map((v) => ({ v })),
    ...(extra || {}),
  };
}
function tfQ(item: { s: string; ok: boolean }): Question {
  return {
    unitId: '',
    level: 1,
    format: 'tf',
    prompt: item.s,
    correct: item.ok ? 'Richtig' : 'Falsch',
    options: TF.map((v) => ({ v })),
  };
}
function typeQ(
  prompt: string,
  correct: string,
  accept: string[] | undefined,
  confusables: string[] | undefined,
  level: number,
  extra?: Partial<Question>,
): Question {
  return {
    unitId: '',
    level,
    format: 'type',
    prompt,
    correct,
    accept: accept || [],
    confusables: confusables || [],
    showHint: level === 2,
    ...(extra || {}),
  };
}

function genPair(u: Unit, level: number, idx: PackIndex, rnd: Rnd): Question {
  const d = u.data,
    r = idx.rel[d.relation],
    P = idx.pack.pools,
    v = pairVars(d);
  const sib = idx.inRel[r.id].filter((x) => x.id !== u.id);
  const ex = d.exclude || {},
    acc = d.accept || {};
  const poolB: string[] = (r.poolB ? P[r.poolB] : sib.map((x) => x.data.b)).concat(r.extraB || []);
  const poolA: string[] = (
    r.poolA ? P[r.poolA] : sib.filter((x) => x.data.b !== d.b).map((x) => x.data.a)
  ).concat(r.extraA || []);
  const badB = [d.b].concat(d.alt || [], ex.b || [], acc.b || []),
    badA = [d.a].concat(ex.a || [], acc.a || []);
  const vis = u.imageId ? { imageId: u.imageId } : u.emoji ? { emoji: u.emoji } : null;
  const canBack = r.backward && !d.noBackward;
  if (level >= 2 && r.typeSide) {
    const sibAcc = (side: string) => sib.flatMap((x) => (x.data.accept || {})[side] || []);
    if (r.typeSide === 'a' && canBack)
      return typeQ(
        fill(r.backward, v),
        d.a,
        acc.a,
        poolA.concat(sibAcc('a')).filter((x) => !badA.includes(x)),
        level,
      );
    if (r.typeSide === 'b')
      return typeQ(
        fill(r.forward, v),
        d.b,
        (acc.b || []).concat(d.alt || []),
        poolB.concat(sibAcc('b')).filter((x) => !badB.includes(x)),
        level,
        { visual: vis },
      );
  }
  if (canBack && rnd() < 0.5) return mcQ(fill(r.backward, v), d.a, pick(poolA, 3, badA, rnd));
  return mcQ(fill(r.forward, v), d.b, pick(poolB, 3, badB, rnd), { visual: vis });
}

function genFact(u: Unit, level: number, idx: PackIndex, rnd: Rnd): Question {
  const d = u.data,
    P = idx.pack.pools;
  const wrongPool: string[] = (d.wrong || (d.pool ? P[d.pool] : [])).filter(
    (x: string) =>
      x !== d.answer && !(d.accept || []).includes(x) && !(d.exclude || []).includes(x),
  );
  const vis = u.imageId ? { imageId: u.imageId } : null;
  if (level >= 2) {
    if (d.gap)
      return typeQ(
        d.gap,
        d.gapAnswer || d.answer,
        d.gap && !d.gapAnswer ? d.accept : [],
        [],
        level,
        { gap: true },
      );
    if (d.q && !d.noType) return typeQ(d.q, d.answer, d.accept, wrongPool, level, { visual: vis });
  }
  if (d.q && (!d.tf || rnd() < 0.7))
    return mcQ(d.q, d.answer, pick(wrongPool, 3, [], rnd), { visual: vis });
  if (d.tf) return tfQ(one(d.tf, rnd) as { s: string; ok: boolean });
  return typeQ(d.gap, d.gapAnswer || d.answer, [], [], 2, { gap: true });
}

function genVisual(u: Unit, level: number, idx: PackIndex, rnd: Rnd): Question {
  const d = u.data,
    g = idx.group[d.group];
  const sib = idx.inGroup[g.id].filter((x) => x.id !== u.id);
  const labels: string[] = sib.map((x) => x.data.label).concat(g.extraLabels || []);
  if (level >= 2)
    return typeQ(
      g.prompt,
      d.label,
      d.accept || [],
      labels.concat(sib.flatMap((x) => x.data.accept || [])),
      level,
      {
        visual: { imageId: u.imageId ?? undefined },
      },
    );
  if (g.pickPrompt && sib.length >= 3 && rnd() < 0.4) {
    const others = shuffle(sib, rnd).slice(0, 3);
    return {
      unitId: '',
      level,
      format: 'mc',
      prompt: fill(g.pickPrompt, { label: d.label }),
      correct: d.label,
      imgOpts: true,
      options: [u]
        .concat(others)
        .map((x) => ({ v: x.data.label, imageId: x.imageId ?? undefined })),
    };
  }
  return mcQ(g.prompt, d.label, pick(labels, 3, [d.label], rnd), {
    visual: { imageId: u.imageId ?? undefined },
  });
}

function genSet(u: Unit, level: number, idx: PackIndex, rnd: Rnd): Question {
  const d = u.data;
  if (d.group) {
    const g = idx.group[d.group],
      sib = idx.inGroup[g.id].filter((x) => x.id !== u.id);
    const mine = d.members.map(member),
      others: string[] = uniq(sib.flatMap((x) => x.data.members.map((m: Json) => member(m).t)));
    const labels: string[] = sib.map((x) => x.data.label),
      m = one(mine, rnd) as Json;
    const ex = m.s || fill(g.statement, { m: m.t, label: d.label });
    const lq = m.q || fill(g.labelPrompt, { m: m.t });
    if (level >= 3) return typeQ(lq, d.label, [], labels, level, { explain: ex });
    if (level === 2) {
      const mm: string[] = shuffle(mine, rnd)
          .slice(0, 3)
          .map((x: Json) => x.t),
        oo = pick(others, 6 - mm.length, mm, rnd);
      return {
        unitId: '',
        level,
        format: 'multi',
        prompt: fill(g.multiPrompt, { label: d.label }),
        correct: mm,
        options: mm.concat(oo).map((v) => ({ v })),
      };
    }
    if (rnd() < 0.5)
      return mcQ(
        fill(g.memberPrompt, { label: d.label }),
        m.t,
        pick(
          others,
          3,
          mine.map((x: Json) => x.t),
          rnd,
        ),
        { explain: ex },
      );
    return mcQ(lq, d.label, pick(labels, 3, [d.label], rnd), { explain: ex });
  }
  if (level >= 3 && d.missingPrompt && d.members.length >= 2) {
    const hide = one(d.members, rnd) as string;
    return typeQ(d.missingPrompt, hide, [], d.nonMembers, level, {
      list: d.members.filter((x: string) => x !== hide),
    });
  }
  if (level >= 2 && d.multiPrompt) {
    const mm: string[] = shuffle(d.members as string[], rnd).slice(
        0,
        Math.min(4, d.members.length),
      ),
      oo = pick(d.nonMembers as string[], Math.max(2, 7 - mm.length), mm, rnd);
    return {
      unitId: '',
      level,
      format: 'multi',
      prompt: d.multiPrompt,
      correct: mm,
      options: mm.concat(oo).map((v) => ({ v })),
    };
  }
  const kinds: string[] = [];
  if (d.memberPrompt) kinds.push('m');
  if (d.nonMemberPrompt) kinds.push('n');
  if (d.tf) kinds.push('t');
  const k = one(kinds, rnd);
  if (k === 't') return tfQ(one(d.tf, rnd) as { s: string; ok: boolean });
  if (k === 'n')
    return mcQ(
      d.nonMemberPrompt,
      one(d.nonMembers, rnd) as string,
      pick(d.members as string[], 3, [], rnd),
    );
  return mcQ(
    d.memberPrompt,
    one(d.members, rnd) as string,
    pick(d.nonMembers as string[], 3, [], rnd),
  );
}

function genOrder(u: Unit, level: number, _idx: PackIndex, rnd: Rnd): Question {
  const d = u.data,
    all: string[] = d.items.concat(d.extra || []);
  const l1 = d.prompts.filter((p: Json) => p.level === 1),
    l2 = d.prompts.filter((p: Json) => p.level === 2);
  const asMc = (p: Json) => mcQ(p.q, d.items[p.i], pick(all, 3, [d.items[p.i]], rnd));
  if (level >= 3 && !d.noOrder && d.orderPrompt) {
    let opts = shuffle(d.items as string[], rnd);
    if (opts.join('|') === d.items.join('|')) opts = opts.slice(1).concat(opts[0]);
    return {
      unitId: '',
      level,
      format: 'order',
      prompt: d.orderPrompt,
      correct: d.items.slice(),
      options: opts.map((v) => ({ v })),
    };
  }
  if (level >= 2) {
    const kinds: string[] = [];
    if (l2.length) kinds.push('r');
    if (d.comparePrompt) kinds.push('c');
    const k = kinds.length ? one(kinds, rnd) : 't';
    if (k === 'r') return asMc(one(l2, rnd));
    if (k === 'c') {
      const [x, y] = shuffle(d.items as string[], rnd).slice(0, 2);
      const c = d.items.indexOf(x) < d.items.indexOf(y) ? x : y;
      const val = d.values
        ? [x, y]
            .map(
              (z) =>
                `${z}: etwa ${String(d.values[d.items.indexOf(z)]).replace('.', ',')} ${d.valueUnit}`,
            )
            .join(', ') + '.'
        : null;
      return {
        unitId: '',
        level,
        format: 'mc',
        prompt: d.comparePrompt,
        correct: c,
        options: [{ v: x }, { v: y }],
        explain: val,
        two: true,
      };
    }
    const p = one(l1, rnd) as Json;
    return typeQ(
      p.q,
      d.items[p.i],
      [],
      all.filter((z) => z !== d.items[p.i]),
      level,
    );
  }
  if (d.tf && rnd() < 0.25) return tfQ(one(d.tf, rnd) as { s: string; ok: boolean });
  return asMc(one(l1, rnd));
}

/**
 * Lernwörter. Spelling: 1 pick the right spelling, 2 fill in missing letters, 3 listen and write;
 * from level 2 the article is written with the noun. When the material gives them, the unit also
 * practises the article, groß/klein, plural, verb forms (with ist/hat) and comparison.
 */
function genWord(u: Unit, level: number, idx: PackIndex, rnd: Rnd): Question {
  const d = u.data,
    word: string = d.word,
    kind: WordKind | undefined = d.kind,
    accept: string[] = d.accept || [];
  const rule = capitalRule(kind);
  const forms: Forms = d.forms || {};
  const tracks: string[] = ['spell', 'spell'];
  if (d.article && level <= 2) tracks.push('article');
  if (kind && idx.mixedCase && level <= 2) tracks.push('case');
  if (d.plural) tracks.push('plural');
  if (d.comparison) tracks.push('comparison');
  for (const t of TENSES) if (forms[t]) tracks.push('form:' + t);
  if (level <= 2 && auxChoices(forms).length) tracks.push('aux');
  const track = one(tracks, rnd) as string;
  const base = (q: Question): Question => ({ ...q, rule, skill: track.split(':')[0] });

  if (track === 'article')
    return base(
      mcQ(
        'Welcher Artikel passt?',
        d.article,
        ARTICLES.filter((a) => a !== d.article),
        {
          display: '___ ' + word,
          explain: `${d.article} ${word}`,
        },
      ),
    );
  if (track === 'case') {
    const big = isCap(word);
    return base(
      mcQ(
        'Schreibt man dieses Wort am Anfang groß oder klein?',
        big ? 'groß' : 'klein',
        [big ? 'klein' : 'groß'],
        {
          display: word.toUpperCase(),
          explain: `${rule || ''} Richtig: ${word}`.trim(),
          two: true,
        },
      ),
    );
  }
  if (track === 'plural') {
    const one1 = (d.article ? d.article + ' ' : 'ein ') + word;
    if (level === 1)
      return base(
        mcQ(
          'Wie heißt die Mehrzahl?',
          d.plural,
          shuffle(wrongPlurals(word, d.plural, d.pluralAccept), rnd).slice(0, 2),
          {
            display: `${one1} → die ___`,
            explain: `${one1} – die ${d.plural}`,
          },
        ),
      );
    return base(
      typeQ('Schreib die Mehrzahl.', d.plural, d.pluralAccept || [], [], level, {
        strict: true,
        display: `${one1} → die ___`,
        showHint: false,
        explain: `${one1} – die ${d.plural}`,
      }),
    );
  }
  if (track === 'comparison') {
    const i = rnd() < 0.5 ? 0 : 1;
    const right: string = d.comparison[i];
    const display = i === 0 ? `${word} → ___` : `${word} → ${d.comparison[0]} → ___`;
    const explainC = `${word} – ${d.comparison[0]} – ${d.comparison[1]}`;
    if (level === 1)
      return base(
        mcQ(
          'Wie geht die Steigerung weiter?',
          right,
          shuffle(wrongComparison(word, right), rnd).slice(0, 2),
          {
            display,
            explain: explainC,
          },
        ),
      );
    return base(
      typeQ('Wie geht die Steigerung weiter?', right, [], [], level, {
        strict: true,
        display,
        showHint: false,
        explain: explainC,
      }),
    );
  }
  if (track === 'aux') {
    const [p, form, aux] = one(auxChoices(forms), rnd) as [Person, string, string];
    const [sein, haben] = AUX[p];
    return base(
      mcQ(
        `Vergangenheit von „${word}“: ${sein} oder ${haben}?`,
        aux,
        [aux === sein ? haben : sein],
        {
          display: `${PERSON_LABELS[p]} ___ ${form.split(' ').slice(1).join(' ')}`,
          explain: `${PERSON_LABELS[p]} ${form}`,
          two: true,
        },
      ),
    );
  }
  if (track.startsWith('form:')) {
    const t = track.slice(5) as Tense;
    const p = one(Object.keys(forms[t]!), rnd) as Person;
    const right = forms[t]![p]!;
    const prompt = `${TENSE_NAMES[t]} von „${word}“`;
    const display = `${PERSON_LABELS[p]} ___`;
    const explainF = `${word} – ${TENSE_NAMES[t]}: ${PERSON_LABELS[p]} ${right[0]}`;
    if (level === 1)
      return base(
        mcQ(
          prompt,
          right[0],
          shuffle(
            wrongForms(word, forms, t, p).filter((f) => !right.includes(f)),
            rnd,
          ).slice(0, 2),
          {
            display,
            explain: explainF,
          },
        ),
      );
    return base(
      typeQ(prompt, right[0], right.slice(1), [], level, {
        strict: true,
        display,
        showHint: false,
        explain: explainF,
      }),
    );
  }

  // spelling; from level 2 nouns are written with their article
  const art = level >= 2 && d.article ? d.article + ' ' : '';
  const target = art + word;
  const acc = art ? [cap(art) + word, ...accept.flatMap((a) => [art + a, cap(art) + a])] : accept;
  const speak = d.sentence ? `${target}. ${d.sentence} ${target}.` : target;
  if (level >= 3)
    return base(
      typeQ(
        art ? 'Hör gut zu und schreib das Wort mit Artikel.' : 'Hör gut zu und schreib das Wort.',
        target,
        acc,
        [],
        level,
        {
          strict: true,
          speak,
          showHint: false,
        },
      ),
    );
  if (level === 2)
    return base(
      typeQ(
        art
          ? 'Welche Buchstaben fehlen? Schreib das Wort mit Artikel.'
          : 'Welche Buchstaben fehlen? Schreib das ganze Wort.',
        target,
        acc,
        [],
        level,
        {
          strict: true,
          masked: art + maskWord(word, word.length > 6 ? 2 : 1, rnd),
          speak,
          showHint: false,
        },
      ),
    );
  const wrong = shuffle(misspellings(word, accept), rnd).slice(0, 2);
  return base(mcQ('Welches Wort ist richtig geschrieben?', word, wrong, { speak: word }));
}

/** Vergangenheit forms where exactly one helper (ist or hat) is right. */
function auxChoices(forms: Forms): [Person, string, string][] {
  const out: [Person, string, string][] = [];
  for (const p of PERSONS) {
    const fs = forms.perfect?.[p];
    if (!fs) continue;
    const auxes = new Set(fs.map((f) => f.split(' ')[0]));
    if (auxes.size === 1 && AUX[p].includes([...auxes][0])) out.push([p, fs[0], [...auxes][0]]);
  }
  return out;
}

/** Maths: 1 choose the result, 2 and 3 type it on the number pad. */
function genSkill(u: Unit, level: number, _idx: PackIndex, rnd: Rnd): Question {
  const t = makeTask(u.data as SkillSpec, rnd);
  if (level === 1 && t.wrong.length >= 2)
    return mcQ(t.prompt, t.answer, shuffle(t.wrong, rnd).slice(0, 3), { solution: t.solution });
  return {
    unitId: '',
    level,
    format: 'number',
    prompt: t.prompt,
    correct: t.answer,
    solution: t.solution,
  };
}

const GENERATORS: Record<string, (u: Unit, level: number, idx: PackIndex, rnd: Rnd) => Question> = {
  pair: genPair,
  fact: genFact,
  visual: genVisual,
  set: genSet,
  order: genOrder,
  word: genWord,
  skill: genSkill,
};

export function genQuestion(u: Unit, level: number, idx: PackIndex, rnd: Rnd): Question {
  const lvl = Math.max(1, Math.min(level, maxLevel(u, idx)));
  const q = GENERATORS[u.type](u, lvl, idx, rnd);
  q.unitId = u.id;
  q.level = lvl;
  if (!q.explain) q.explain = u.type === 'skill' ? (q.solution || []).join(' ') : explain(u, idx);
  if ((q.format === 'mc' || q.format === 'multi') && q.options) q.options = shuffle(q.options, rnd);
  if (q.format === 'type') q.hint = q.strict ? null : hintFor(q.correct);
  return q;
}

export interface CheckResult {
  ok: boolean;
  near?: boolean;
}

export function check(q: Question, input: Json, lenient: boolean): CheckResult {
  if (q.format === 'type') {
    if (q.strict) return { ok: matchStrict(input, [q.correct].concat(q.accept || [])) };
    const m = matchText(input, [q.correct].concat(q.accept || []), q.confusables || [], lenient);
    return { ok: !!m, near: m === 'near' };
  }
  if (q.format === 'number') return { ok: checkMaths(String(input), q.correct) };
  if (q.format === 'multi') {
    const a = (input as string[]).slice().sort().join('|'),
      b = (q.correct as string[]).slice().sort().join('|');
    return { ok: a === b };
  }
  if (q.format === 'order')
    return { ok: (input as string[]).join('|') === (q.correct as string[]).join('|') };
  return { ok: input === q.correct };
}

export const answerText = (q: Question): string =>
  Array.isArray(q.correct)
    ? q.correct.join(q.format === 'order' ? ' → ' : ', ')
    : String(q.correct);
