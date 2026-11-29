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
  u.scope === 'bonus' ? 'bonus' : u.importance === 'key' ? 'key' : 'supporting';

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
      ? 'About five minutes. A second reader has checked the facts against the material; your part is what is on the test and what matters most.'
      : 'About five minutes. Your part is what is on the test and what matters most. **The facts have not yet been checked by a second reader.**',
    '',
  );
  L.push('## 1. Does it fit before the test?', '');
  L.push(
    `- ${fit.core} school units, ${fit.key} of them key. At ${fit.cap} new units a day that takes about ${fit.need} days (key units alone: ${fit.needKey}).`,
  );
  if (fit.left == null) L.push('- No test date yet. Enter it in the app’s parent area.');
  else if (fit.left >= fit.need) L.push(`- The test is in ${fit.left} days: everything fits.`);
  else if (fit.left >= fit.needKey)
    L.push(`- The test is in ${fit.left} days: the key units fit, some supporting ones will not.`);
  else
    L.push(
      `- **The test is in ${fit.left} days: not even the key units fit.** Remove what is not on the test.`,
    );
  L.push('');
  const decide: string[] = [];
  sr.kept.forEach((k) =>
    decide.push(
      `Second reading said "${k.verdict}" for ${k.id}${k.note ? ': ' + k.note : ''}. Kept because: ${String(k.resolution).replace(/^kept:?\s*/i, '')}`,
    ),
  );
  (pack.report.flagged || [])
    .filter((f) => !f.resolved)
    .forEach((f) => decide.push(`${f.unitId ? f.unitId + ': ' : ''}${f.reason}`));
  (pack.report.sourceNotes || []).forEach((x) => decide.push(x));
  (pack.report.leftOut || []).forEach((f) =>
    decide.push(
      `Could not be read: ${f.sourceId}${f.part ? '/' + f.part : ''}, ${f.where}: ${f.reason}. Retake the photo if it matters.`,
    ),
  );
  ctx.overlap.forEach((o) =>
    decide.push(
      `${o.unit} repeats the material word for word („${o.words}“). Fine at home; rewrite before sharing.`,
    ),
  );
  if (!sr.done)
    decide.unshift('**The second reading has not been done yet.** The facts below are unchecked.');
  else if (sr.unread.length || sr.changed.length) {
    const n = sr.unread.length + sr.changed.length;
    decide.unshift(
      `**${n} ${n === 1 ? 'unit is' : 'units are'} new or changed since the second reading** and unchecked.`,
    );
  }
  L.push('## 2. Please decide', '');
  if (decide.length) decide.forEach((x) => L.push('- ' + x));
  else L.push('- Nothing open.');
  L.push('');
  L.push('## 3. What is on the test, and what matters most?', '');
  L.push(
    'Cross out anything that is **not** on the test. Say if something important is missing.',
    '',
  );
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
          `- ${f.label}: ${f.units.length} ${k && s ? `(${k} key, ${s} supporting)` : k ? 'key' : 'supporting'}`,
        );
      });
    const singles = fam.filter((f) => f.single),
      sk = singles.filter((f) => f.units[0].importance === 'key'),
      ss = singles.length - sk.length;
    sk.forEach((f) => L.push(`- [key] ${f.label}`));
    if (ss)
      L.push(`- and ${ss} supporting ${ss === 1 ? 'fact' : 'facts'} (listed in pruefbericht.md)`);
    L.push('');
  });
  const bonus = pack.units.filter((u) => u.scope === 'bonus').length;
  if (bonus)
    L.push(
      `Bonus: ${bonus} extra ${bonus === 1 ? 'card' : 'cards'}, only shown when the bonus switch is on.`,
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
  L.push(`Built ${ctx.today}. The full record behind kurzpruefung.md.`, '');
  L.push('## Summary', '');
  L.push(
    `- Test date: ${pack.pack.examDate || 'not set (can be entered in the app’s parent area)'}`,
  );
  L.push(
    `- Learner: age band ${pack.learner.band}${pack.learner.grade ? ', ' + pack.learner.grade : ''}, ${pack.learner.country}`,
  );
  L.push(
    `- Units: ${core.length} school content (${key.length} key, ${core.length - key.length} supporting), ${pack.units.length - core.length} bonus`,
  );
  L.push(
    `- Pictures: ${imgs.length}${photo ? `, of which ${photo} cut from the material: the pack is private (family use only)` : ''}`,
  );
  L.push(
    `- Time needed: about ${fit.need} days at ${fit.cap} new units a day, including 2 days of review only${fit.left != null ? `; the test is in ${fit.left} days` : ''}`,
  );
  const cov = ctx.coverage,
    missing = cov.filter((c) => c.state === 'missing').length;
  L.push(
    `- Coverage: ${cov.length ? `${cov.length} parts of the material, ${cov.filter((c) => c.state === 'covered').length} taught, ${cov.filter((c) => c.state === 'skipped').length} skipped, ${cov.filter((c) => c.state === 'left out').length} unreadable${missing ? `, **${missing} not covered**` : ''}` : 'not checked (the sources list no parts)'}`,
  );
  L.push(
    `- Second reading: ${sr.done ? `${sr.checked} units checked by ${sr.reader || 'a second reader'}${sr.date ? ' on ' + sr.date : ''}; ${sr.ok} ok, ${sr.fixed.length} fixed, ${sr.kept.length} kept for the parent${sr.unread.length + sr.changed.length ? `; ${sr.unread.length + sr.changed.length} new or changed since, unchecked` : ''}` : 'not done'}`,
  );
  L.push(
    `- Automatic check: ${check.questions} questions generated, ${check.problems.length ? check.problems.length + ' problems' : 'no problems'}`,
    '',
  );
  if (ctx.warnings.length) {
    L.push('## Notes from the build', '');
    ctx.warnings.forEach((w) => L.push(`- ${w.where}: ${w.message}`));
    L.push('');
  }
  if (sr.errors.length) {
    L.push('## Open findings of the second reading', '');
    sr.errors.forEach((e) => L.push('- ' + e));
    L.push('');
  }
  if (sr.fixed.length || sr.kept.length) {
    L.push('## Second reading: what was found', '');
    sr.fixed
      .concat(sr.kept)
      .forEach((f) =>
        L.push(`- ${f.id}: ${f.verdict}${f.note ? ' (' + f.note + ')' : ''}. ${f.resolution}`),
      );
    L.push('');
  }
  if (sr.done && (sr.unread.length || sr.changed.length))
    L.push(
      '## Not checked by the second reading',
      '',
      ...sr.unread.map((x) => `- ${x} (new)`),
      ...sr.changed.map((x) => `- ${x} (changed since)`),
      '',
    );
  if (ctx.overlap.length) {
    L.push('## Word for word from the material', '');
    ctx.overlap.forEach((o) => L.push(`- ${o.unit}: „${o.words}“`));
    L.push('');
  }
  const rep = pack.report;
  if ((rep.flagged || []).length) {
    L.push('## Flagged while reading the material', '');
    rep.flagged.forEach((f) =>
      L.push(`- ${f.unitId ? f.unitId + ': ' : ''}${f.reason}${f.resolved ? ' (resolved)' : ''}`),
    );
    L.push('');
  }
  if ((rep.leftOut || []).length) {
    L.push('## Left out (could not be read)', '');
    rep.leftOut.forEach((f) =>
      L.push(`- ${f.sourceId}${f.part ? '/' + f.part : ''}, ${f.where}: ${f.reason}`),
    );
    L.push('');
  }
  L.push('## Sources and coverage', '');
  pack.sources.forEach((s) => {
    L.push(`- ${s.id}: ${s.name} (${s.status})${s.note ? '. ' + s.note : ''}`);
    cov
      .filter((c) => c.key.startsWith(s.id + '/'))
      .forEach((c) =>
        L.push(
          `  - ${c.key} ${c.where ? c.where + ': ' : ''}${c.what}: ${c.state === 'covered' ? c.units + ' units' : c.state === 'skipped' ? 'skipped, ' + c.reason : c.state === 'left out' ? 'could not be read' : '**NOT COVERED**'}`,
        ),
      );
  });
  L.push('');
  L.push('## All units', '');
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
    L.push('## Problems found by the automatic check', '');
    check.problems.forEach((p) => L.push('- ' + p));
    L.push('');
  }
  return L.join('\n');
}
