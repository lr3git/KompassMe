/** Reports for the parent: the short review and the full check report (Markdown). */
import {
  index,
  statement,
  type CoverageRow,
  type Issue,
  type Pack,
  type QuestionCheck,
  type SecondReading,
  type Unit,
} from '../../packages/core/src/index.ts';
import { daysBetween } from '../../packages/core/src/index.ts';

export interface ReportContext {
  today: string;
  coverage: CoverageRow[];
  second: SecondReading;
  warnings: Issue[];
  overlap: { unit: string; words: string }[];
  /** what the Lernwörter practise beyond spelling, read from the material */
  grammar?: string | null;
}

/** Days of new cards needed for the school units, plus two days of review only. */
export function planFit(pack: Pack, today: string) {
  const idx = index(pack),
    core = pack.units.filter((u) => u.scope === 'core' && u.type !== 'skill');
  const key = core.filter((u) => u.importance === 'key'),
    cap = idx.band.cap;
  const need = Math.ceil(core.length / cap) + 2,
    needKey = Math.ceil(key.length / cap) + 2;
  const left = pack.pack.examDate ? daysBetween(today, pack.pack.examDate) : null;
  return { cap, need, needKey, left, core: core.length, key: key.length };
}

const markOf = (u: Unit) =>
  u.scope === 'bonus' ? 'Bonus' : u.importance === 'key' ? 'wichtig' : 'Nebenfakt';

function families(pack: Pack, topicId: string) {
  const idx = index(pack),
    fam: { label: string; units: Unit[]; single: boolean }[] = [],
    seen: Record<string, { label: string; units: Unit[]; single: boolean }> = {};
  pack.units
    .filter((u) => u.topic === topicId && u.scope === 'core')
    .forEach((u) => {
      let k: string, label: string;
      if (u.type === 'pair') {
        const r = idx.rel[u.data.relation];
        k = 'r:' + r.id;
        label = (r.table || [r.id]).join(' → ');
      } else if (u.data.group) {
        const g = idx.group[u.data.group];
        k = 'g:' + g.id;
        label = g.title || g.id;
      } else if (u.type === 'word') {
        k = 'w';
        label = 'Lernwörter';
      } else if (u.type === 'order' && !u.data.noOrder) {
        k = 'u:' + u.id;
        label = `${u.data.name}: ${u.data.items.join(' → ')}`;
      } else if (u.type === 'set') {
        k = 'u:' + u.id;
        label = `${u.data.name}: ${u.data.members.join(', ')}`;
      } else {
        k = 'u:' + u.id;
        label = statement(u, idx);
      }
      if (!seen[k]) {
        seen[k] = { label, units: [], single: k.startsWith('u:') };
        fam.push(seen[k]);
      }
      seen[k].units.push(u);
    });
  return fam;
}

export function shortReview(pack: Pack, ctx: ReportContext): string {
  const L: string[] = [],
    fit = planFit(pack, ctx.today),
    sr = ctx.second;
  L.push(`# Kurzprüfung: ${pack.pack.title}`, '');
  L.push(
    sr.done
      ? 'Etwa fünf Minuten. Eine zweite Leserin oder ein zweiter Leser hat die Fakten mit dem Material verglichen; dein Teil: Was kommt im Test vor, und was ist am wichtigsten?'
      : 'Etwa fünf Minuten. Dein Teil: Was kommt im Test vor, und was ist am wichtigsten? **Die Fakten wurden noch nicht in einer Zweitlesung geprüft.**',
    '',
  );
  L.push('## 1. Geht sich das bis zum Test aus?', '');
  L.push(
    `- ${fit.core} Einheiten Schulstoff, davon ${fit.key} wichtig. Bei ${fit.cap} neuen Einheiten pro Tag dauert das etwa ${fit.need} Tage (nur die wichtigen: ${fit.needKey}).`,
  );
  if (fit.left == null) L.push('- Noch kein Testtermin. Trag ihn in der App im Elternbereich ein.');
  else if (fit.left >= fit.need)
    L.push(`- Der Test ist in ${fit.left} Tagen: Alles geht sich aus.`);
  else if (fit.left >= fit.needKey)
    L.push(
      `- Der Test ist in ${fit.left} Tagen: Die wichtigen Einheiten gehen sich aus, einige Nebenfakten nicht.`,
    );
  else
    L.push(
      `- **Der Test ist in ${fit.left} Tagen: Nicht einmal die wichtigen Einheiten gehen sich aus.** Streich, was nicht im Test vorkommt.`,
    );
  L.push('');
  const decide: string[] = [];
  sr.kept.forEach((k) =>
    decide.push(
      `Die Zweitlesung sagt „${k.verdict}“ zu ${k.id}${k.note ? ': ' + k.note : ''}. Behalten, weil: ${String(k.resolution).replace(/^kept:?\s*/i, '')}`,
    ),
  );
  (pack.report.flagged || [])
    .filter((f) => !f.resolved)
    .forEach((f) => decide.push(`${f.unitId ? f.unitId + ': ' : ''}${f.reason}`));
  (pack.report.sourceNotes || []).forEach((x) => decide.push(x));
  (pack.report.leftOut || []).forEach((f) =>
    decide.push(
      `Nicht lesbar: ${f.sourceId}${f.part ? '/' + f.part : ''}, ${f.where}: ${f.reason}. Fotografiere es neu, wenn es wichtig ist.`,
    ),
  );
  ctx.overlap.forEach((o) =>
    decide.push(
      `${o.unit} übernimmt das Material wörtlich („${o.words}“). Zu Hause in Ordnung; vor dem Weitergeben umformulieren.`,
    ),
  );
  if (!sr.done) decide.unshift('**Die Zweitlesung fehlt noch.** Die Fakten unten sind ungeprüft.');
  else if (sr.unread.length || sr.changed.length) {
    const n = sr.unread.length + sr.changed.length;
    decide.unshift(
      `**${n} ${n === 1 ? 'Einheit ist' : 'Einheiten sind'} seit der Zweitlesung neu oder geändert** und ungeprüft.`,
    );
  }
  if (ctx.grammar)
    decide.unshift(
      `${ctx.grammar} Passt das zum Material? Wenn nicht, sag, was fehlt oder zu viel ist.`,
    );
  L.push('## 2. Bitte entscheide', '');
  if (decide.length) decide.forEach((x) => L.push('- ' + x));
  else L.push('- Nichts offen.');
  L.push('');
  L.push('## 3. Was kommt im Test vor, und was ist am wichtigsten?', '');
  L.push('Streich alles, was **nicht** im Test vorkommt. Sag, wenn etwas Wichtiges fehlt.', '');
  pack.topics.forEach((t) => {
    const fam = families(pack, t.id);
    if (!fam.length) return;
    const n = fam.reduce((s, f) => s + f.units.length, 0);
    L.push(`### ${t.name} (${n})`, '');
    fam
      .filter((f) => !f.single)
      .forEach((f) => {
        const k = f.units.filter((u) => u.importance === 'key').length,
          s = f.units.length - k;
        L.push(
          `- ${f.label}: ${f.units.length} ${k && s ? `(${k} wichtig, ${s} ${s === 1 ? 'Nebenfakt' : 'Nebenfakten'})` : k ? 'wichtig' : 'Nebenfakten'}`,
        );
      });
    const singles = fam.filter((f) => f.single),
      sk = singles.filter((f) => f.units[0].importance === 'key'),
      ss = singles.length - sk.length;
    sk.forEach((f) => L.push(`- [wichtig] ${f.label}`));
    if (ss)
      L.push(
        `- und ${ss} ${ss === 1 ? 'Nebenfakt' : 'Nebenfakten'} (aufgelistet in pruefbericht.md)`,
      );
    L.push('');
  });
  const bonus = pack.units.filter((u) => u.scope === 'bonus').length;
  if (bonus)
    L.push(
      `Bonus: ${bonus} ${bonus === 1 ? 'Zusatzkarte' : 'Zusatzkarten'}, nur sichtbar, wenn Bonus eingeschaltet ist.`,
      '',
    );
  return L.join('\n');
}

export function fullReport(pack: Pack, check: QuestionCheck, ctx: ReportContext): string {
  const idx = index(pack),
    L: string[] = [],
    sr = ctx.second;
  const core = pack.units.filter((u) => u.scope === 'core'),
    key = core.filter((u) => u.importance === 'key');
  const imgs = pack.images,
    photo = imgs.filter((i) => i.origin === 'source-photo').length,
    fit = planFit(pack, ctx.today);
  L.push(`# Prüfbericht: ${pack.pack.title}`, '');
  L.push(`Erstellt am ${ctx.today}. Der vollständige Bericht hinter kurzpruefung.md.`, '');
  L.push('## Überblick', '');
  L.push(
    `- Testtermin: ${pack.pack.examDate || 'nicht gesetzt (in der App im Elternbereich eintragen)'}`,
  );
  L.push(
    `- Kind: Altersstufe ${pack.learner.band}${pack.learner.grade ? ', ' + pack.learner.grade : ''}, ${pack.learner.country}`,
  );
  L.push(
    `- Einheiten: ${core.length} Schulstoff (${key.length} wichtig, ${core.length - key.length} Nebenfakten), ${pack.units.length - core.length} Bonus`,
  );
  L.push(
    `- Bilder: ${imgs.length}${photo ? `, davon ${photo} aus dem Material ausgeschnitten: Das Paket ist privat (nur für die Familie)` : ''}`,
  );
  L.push(
    `- Zeitbedarf: etwa ${fit.need} Tage bei ${fit.cap} neuen Einheiten pro Tag, davon 2 Tage nur Wiederholung${fit.left != null ? `; der Test ist in ${fit.left} Tagen` : ''}`,
  );
  const cov = ctx.coverage,
    missing = cov.filter((c) => c.state === 'missing').length;
  L.push(
    `- Abdeckung: ${cov.length ? `${cov.length} Teile des Materials, ${cov.filter((c) => c.state === 'covered').length} gelernt, ${cov.filter((c) => c.state === 'skipped').length} bewusst ausgelassen, ${cov.filter((c) => c.state === 'left out').length} nicht lesbar${missing ? `, **${missing} nicht abgedeckt**` : ''}` : 'nicht geprüft (die Quellen nennen keine Teile)'}`,
  );
  L.push(
    `- Zweitlesung: ${sr.done ? `${sr.checked} Einheiten geprüft von ${sr.reader || 'einer zweiten Person'}${sr.date ? ' am ' + sr.date : ''}; ${sr.ok} in Ordnung, ${sr.fixed.length} korrigiert, ${sr.kept.length} zur Entscheidung behalten${sr.unread.length + sr.changed.length ? `; ${sr.unread.length + sr.changed.length} seitdem neu oder geändert, ungeprüft` : ''}` : 'noch nicht gemacht'}`,
  );
  L.push(
    `- Automatische Prüfung: ${check.questions} Fragen erzeugt, ${check.problems.length ? check.problems.length + ' Probleme' : 'keine Probleme'}`,
    '',
  );
  if (ctx.warnings.length) {
    L.push('## Hinweise', '');
    ctx.warnings.forEach((w) => L.push(`- ${w.where}: ${w.message}`));
    L.push('');
  }
  if (sr.errors.length) {
    L.push('## Offene Befunde der Zweitlesung', '');
    sr.errors.forEach((e) => L.push('- ' + e));
    L.push('');
  }
  if (sr.fixed.length || sr.kept.length) {
    L.push('## Zweitlesung: Was gefunden wurde', '');
    sr.fixed
      .concat(sr.kept)
      .forEach((f) =>
        L.push(`- ${f.id}: ${f.verdict}${f.note ? ' (' + f.note + ')' : ''}. ${f.resolution}`),
      );
    L.push('');
  }
  if (sr.done && (sr.unread.length || sr.changed.length))
    L.push(
      '## Nicht von der Zweitlesung geprüft',
      '',
      ...sr.unread.map((x) => `- ${x} (neu)`),
      ...sr.changed.map((x) => `- ${x} (seitdem geändert)`),
      '',
    );
  if (ctx.overlap.length) {
    L.push('## Wörtlich aus dem Material', '');
    ctx.overlap.forEach((o) => L.push(`- ${o.unit}: „${o.words}“`));
    L.push('');
  }
  const rep = pack.report;
  if ((rep.flagged || []).length) {
    L.push('## Beim Lesen des Materials markiert', '');
    rep.flagged.forEach((f) =>
      L.push(`- ${f.unitId ? f.unitId + ': ' : ''}${f.reason}${f.resolved ? ' (erledigt)' : ''}`),
    );
    L.push('');
  }
  if ((rep.leftOut || []).length) {
    L.push('## Ausgelassen (nicht lesbar)', '');
    rep.leftOut.forEach((f) =>
      L.push(`- ${f.sourceId}${f.part ? '/' + f.part : ''}, ${f.where}: ${f.reason}`),
    );
    L.push('');
  }
  L.push('## Quellen und Abdeckung', '');
  pack.sources.forEach((s) => {
    L.push(`- ${s.id}: ${s.name} (${s.status})${s.note ? '. ' + s.note : ''}`);
    cov
      .filter((c) => c.key.startsWith(s.id + '/'))
      .forEach((c) =>
        L.push(
          `  - ${c.key} ${c.where ? c.where + ': ' : ''}${c.what}: ${c.state === 'covered' ? c.units + ' Einheiten' : c.state === 'skipped' ? 'ausgelassen, ' + c.reason : c.state === 'left out' ? 'nicht lesbar' : '**NICHT ABGEDECKT**'}`,
        ),
      );
  });
  L.push('');
  L.push('## Alle Einheiten', '');
  pack.topics.forEach((t) => {
    const us = pack.units.filter((u) => u.topic === t.id);
    if (!us.length) return;
    L.push(`### ${t.name}`, '');
    us.forEach((u) => {
      let s = statement(u, idx);
      if (u.type === 'set')
        s = `${u.data.group ? u.data.label : u.data.name}: ${u.data.members.map((m: { t?: string } | string) => (typeof m === 'string' ? m : m.t)).join(', ')}`;
      if (u.type === 'order' && !u.data.noOrder) s = `${u.data.name}: ${u.data.items.join(' → ')}`;
      const src = u.source && u.source.part ? ` (${u.source.sourceId}/${u.source.part})` : '';
      L.push(`- [${markOf(u)}] ${s}${src}`);
    });
    L.push('');
  });
  if (check.problems.length) {
    L.push('## Probleme aus der automatischen Prüfung', '');
    check.problems.forEach((p) => L.push('- ' + p));
    L.push('');
  }
  return L.join('\n');
}
