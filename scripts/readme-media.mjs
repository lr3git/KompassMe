// Makes the README pictures from the built app and our own example packs:
//   docs/media/*.png  screenshots in an iPad frame
//   docs/media/runde.gif  a short round, from the shelf to the path map
// Run after `npm run build`:  CHROME=/usr/bin/google-chrome node scripts/readme-media.mjs
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OUT = 'docs/media';
mkdirSync(OUT, { recursive: true });
const PORT = 4199;
const server = spawn(process.execPath, ['scripts/serve.mjs', 'site', String(PORT)], {
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 600));
const base = (day) => `http://localhost:${PORT}/?heute=2026-12-${day}`;
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {},
);
const W = 1180,
  H = 820;
const ctx = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
  locale: 'de-AT',
});
await ctx.addInitScript(() => {
  window.print = () => undefined;
});
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
const shot = () => page.screenshot({ type: 'png' });

/** Puts a screenshot into a simple iPad frame (drawn here, no third-party art). */
async function framed(png, name) {
  const f = await ctx.newPage();
  await f.setViewportSize({ width: 1320, height: 960 });
  await f.setContent(`<body style="margin:0;background:transparent;display:grid;place-items:center;height:960px">
    <div style="background:#1f2329;border-radius:56px;padding:34px;box-shadow:0 24px 60px rgba(0,0,0,.25)">
      <img src="data:image/png;base64,${png.toString('base64')}" style="display:block;width:${W}px;height:${H}px;border-radius:18px">
    </div></body>`);
  const buf = await f.screenshot({ type: 'png', omitBackground: true });
  writeFileSync(join(OUT, name), buf);
  await f.close();
}

// ---------------------------------------------------------------- a family with a week of practice
// Simulated in Node with the real engine and restored through the app's own backup, so the
// numbers, rocks and Stolpersteine look like real use.
const core = await import('../packages/core/src/index.ts');
const { makeBackup } = await import('../apps/reader/src/backup.ts');
const rnd = core.rng(7);
const kid = {
  id: 'kind-mia',
  name: 'Mia',
  avatar: 'fuchs',
  color: '#9EC5E8',
  band: '8-9',
  created: '2026-11-30T16:00:00.000Z',
};
const HARD = new Set(['Straße', 'Fahrrad', 'Himmel']);
const plan = [
  ['tests/golden/lernwoerter.pack.json', '2026-12-11'],
  ['tests/golden/sonnensystem.pack.json', '2026-12-18'],
  ['tests/golden/mathe.pack.json', null],
];
const snap = {
  meta: {
    dataVersion: 1,
    created: '2026-11-30',
    lastBackup: '2026-12-05T18:00:00.000Z',
    backupSnoozed: null,
  },
  children: [kid],
  packs: [],
  progress: {},
};
for (const [file, exam] of plan) {
  const pack = JSON.parse(readFileSync(file, 'utf8'));
  pack.learner.band = '8-9';
  const idx = core.index(pack);
  const p = core.newProgress(pack);
  p.examDate = exam;
  for (const d of ['01', '02', '03', '04', '06', '07', '08']) {
    const day = '2026-12-' + d;
    for (const st of core.buildSession(p, idx, day, rnd).steps) {
      if (st.kind !== 'q') continue;
      const u = idx.byId[st.id];
      const q = core.genQuestion(u, st.level ?? core.peek(p, u.id).lvl, idx, rnd);
      const hard = HARD.has(u.data?.word) || u.data?.skill === 'div' || /mond/.test(u.id);
      const ok = rnd() < (hard ? (d >= '07' ? 0.35 : 0.6) : 0.9);
      const input = ok
        ? undefined
        : u.type === 'word'
          ? core.misspellings(u.data.word)[0]
          : (q.options || []).find((o) => o.v !== q.correct)?.v;
      core.record(
        p,
        u,
        { ok, level: q.level, format: q.format, input },
        day,
        idx,
        day + 'T16:30:00',
      );
    }
  }
  snap.packs.push({
    id: pack.pack.id,
    pack,
    added: '2026-11-30T16:05:00.000Z',
    kids: [kid.id],
    hidden: [],
  });
  snap.progress[`${kid.id}|${pack.pack.id}`] = p;
}
const backupFile = join(mkdtempSync(join(tmpdir(), 'kompassme-')), 'sicherung.json');
writeFileSync(backupFile, JSON.stringify(makeBackup(snap, '2026-12-08T18:00:00.000Z')));

await page.goto(base('09'));
await page.getByLabel('Name oder Spitzname').fill('Mia');
await page.getByRole('button', { name: 'Weiter' }).click();
await page.getByRole('radio', { name: /8 oder 9/ }).click();
await page.getByRole('button', { name: 'Weiter' }).click();
await page.getByRole('button', { name: "Los geht's" }).click();

async function openParent() {
  await page.getByRole('button', { name: 'Für Eltern' }).click();
  const hold = page.getByRole('button', { name: 'Gedrückt halten zum Öffnen' });
  await hold.hover();
  await page.mouse.down();
  await page.waitForTimeout(2200);
  await page.mouse.up();
  const q = await page.getByText(/Wie viel ist \d+ \+ \d+\?/).textContent();
  const [, a, b] = /(\d+) \+ (\d+)/.exec(q);
  await page.getByRole('textbox').fill(String(+a + +b));
  await page.getByRole('button', { name: 'Öffnen' }).click();
}
await openParent();
await page.getByRole('button', { name: 'Einstellungen' }).click();
await page.getByLabel('Sicherungsdatei auswählen').setInputFiles(backupFile);
await page.getByRole('button', { name: 'Ersetzen und zurückholen' }).click();
await page.getByText('Die Sicherung wurde zurückgeholt.').waitFor();
await page.waitForTimeout(400);

// ---------------------------------------------------------------- screenshots
if (!process.env.GIF_ONLY) {
  await page.goto(base('09'));
  await page.waitForTimeout(400);
  await framed(await shot(), 'lernen.png');
  if (process.env.DEBUG) console.log('shot lernen');

  await page.getByRole('button', { name: 'Meine Karte' }).click();
  await page.getByRole('button', { name: /Sonnensystem/ }).click();
  await page.waitForTimeout(300);
  await framed(await shot(), 'weg.png');
  await page.getByRole('button', { name: 'Zurück' }).click();

  await openParent();
  await page.getByRole('button', { name: 'Lernwörter Woche 12' }).click();
  await page.waitForTimeout(300);
  await framed(await shot(), 'eltern.png');
  await page.getByRole('button', { name: 'Lernpakete' }).click();
  await page
    .locator('.k-card', { hasText: 'Lernwörter Woche 12' })
    .getByRole('button', { name: 'Drucken' })
    .click();
  await page.getByLabel(/Lernwörter abschreiben/).check();
  await page.waitForTimeout(300);
  await framed(await shot(), 'drucken.png');
  await page.getByRole('button', { name: 'Zurück zu den Lernpaketen' }).click();
  await page.getByRole('button', { name: 'Lernpaket hinzufügen' }).click();
  await page.getByRole('button', { name: 'Anleitung für den KI-Chat' }).click();
  await page.getByText('Lernwörter', { exact: true }).click();
  await page.getByLabel('Fach').fill('Deutsch');
  await page.waitForTimeout(200);
  await framed(await shot(), 'anleitung.png');

  await page.goto(base('09'));
  await page.waitForTimeout(300);
  // a Lernwörter question with the article
  await page.getByRole('button', { name: 'Freies Üben' }).click();
  await page.getByRole('button', { name: /Lernwörter Woche 12/ }).click();
  for (let i = 0; i < 80; i++) {
    const shown = (await page.locator('.display').count())
      ? await page.locator('.display').first().textContent()
      : '';
    if (process.env.DEBUG && !shown)
      console.log(
        '  page:',
        (await page.locator('main, body').first().innerText()).slice(0, 160).replace(/\n/g, ' | '),
      );
    if (process.env.DEBUG) console.log('lernwort', i, JSON.stringify(shown));
    if (/^___ /.test(shown || '')) break;
    const gotIt = page.getByRole('button', { name: 'Verstanden' });
    if (await gotIt.isVisible()) {
      await gotIt.click();
      continue;
    }
    const answer = page.getByLabel('Deine Antwort');
    const tiles = page.locator('.qview .k-tile:not([disabled])');
    const check = page.getByRole('button', { name: 'Prüfen', exact: true });
    if (await answer.isVisible()) await answer.fill('das Fahrrad');
    else if (await tiles.first().isVisible()) await tiles.first().click();
    else {
      // end of a round: start another free round
      await page.goto(base('09'));
      await page.getByRole('button', { name: 'Freies Üben' }).click();
      await page.getByRole('button', { name: /Lernwörter Woche 12/ }).click();
      await page.waitForTimeout(300);
      continue;
    }
    if ((await check.isVisible()) && (await check.isEnabled())) await check.click();
    await page.waitForTimeout(150);
    const next = page.locator('.k-feedback').getByRole('button', { name: 'Weiter' });
    if (await next.isVisible()) await next.click();
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(200);
  await framed(await shot(), 'lernwort.png');
}

// ---------------------------------------------------------------- the GIF: a round from the shelf to the map
const tmp = mkdtempSync(join(tmpdir(), 'kompassme-gif-'));
const list = [];
let k = 0;
const frame = async (ms) => {
  const f = join(tmp, `f${String(k++).padStart(3, '0')}.png`);
  writeFileSync(f, await shot());
  list.push(`file '${f}'\nduration ${(ms / 1000).toFixed(2)}`);
};
// A first pass learns the answers from the feedback; then the same week is restored from the
// backup and played again, so the GIF shows a child who knows most answers.
const known = new Map();
const promptText = async () =>
  (
    (await page
      .locator('.qview')
      .first()
      .innerText()
      .catch(() => '')) || ''
  )
    .split('\n')
    .slice(0, 2)
    .join(' ');
async function restore() {
  await page.goto(base('09'));
  await openParent();
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  await page.getByLabel('Sicherungsdatei auswählen').setInputFiles(backupFile);
  await page.getByRole('button', { name: 'Ersetzen und zurückholen' }).click();
  await page.getByText('Die Sicherung wurde zurückgeholt.').waitFor();
  await page.goto(base('09'));
  await page.waitForTimeout(400);
}
async function play(rec) {
  await page
    .getByRole('button', { name: /Sonnensystem/ })
    .first()
    .click();
  await page.waitForTimeout(250);
  const start = page
    .getByRole('button', { name: /Los geht's|Noch eine Runde|Weiter üben/ })
    .first();
  if (await start.isVisible()) await start.click();
  await page.waitForTimeout(250);
  let steps = 0,
    wrongShown = rec ? 0 : 99;
  for (let i = 0; i < 80 && (steps < 6 || !rec); i++) {
    if (await page.getByRole('heading', { name: /Super gemacht/ }).isVisible()) break;
    const gotIt = page.getByRole('button', { name: 'Verstanden' });
    if (await gotIt.isVisible()) {
      if (rec && steps < 6) await frame(1800);
      await gotIt.click();
      await page.waitForTimeout(200);
      continue;
    }
    const tiles = page.locator('.qview .k-tile:not([disabled])');
    const answer = page.getByLabel('Deine Antwort');
    if ((await tiles.first().isVisible()) || (await answer.isVisible())) {
      const key = await promptText();
      const want = known.get(key);
      const before = await shot();
      if (await answer.isVisible()) {
        await answer.fill(want || 'weiß nicht');
      } else if (want && (await tiles.filter({ hasText: want }).count())) {
        await tiles.filter({ hasText: want }).first().click();
      } else {
        await tiles.first().click();
      }
      const check = page.getByRole('button', { name: 'Prüfen', exact: true });
      if ((await check.isVisible()) && (await check.isEnabled())) await check.click();
      await page.waitForTimeout(220);
      const right = await page.locator('.k-feedback--right').isVisible();
      if (!right) {
        const fb =
          (await page
            .locator('.k-feedback')
            .innerText()
            .catch(() => '')) || '';
        const m = /Die richtige Antwort:\s*(.+?)\.(\s|$)/.exec(fb);
        if (m) known.set(key, m[1].trim());
      }
      if (process.env.DEBUG) console.log('gif step', i, right, key.slice(0, 70));
      if (rec && (right || wrongShown < 1)) {
        if (!right) wrongShown++;
        const f = join(tmp, `f${String(k++).padStart(3, '0')}.png`);
        writeFileSync(f, before);
        list.push(`file '${f}'\nduration 1.20`);
        await frame(1700);
        steps++;
      }
      const next = page.locator('.k-feedback').getByRole('button', { name: 'Weiter' });
      if (await next.isVisible()) await next.click();
      await page.waitForTimeout(200);
      continue;
    }
    if (process.env.DEBUG) console.log('gif: nothing to answer', i);
    await page.waitForTimeout(100);
  }
}
await page.goto(base('09'));
await page.waitForTimeout(300);
await play(false);
await restore();
if (process.env.DEBUG) console.log('known answers', known.size);
await page.goto(base('09'));
await page.waitForTimeout(300);
await frame(1600);
await play(true);
await page.goto(base('09'));
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'Meine Karte' }).click();
await page.getByRole('button', { name: /Sonnensystem/ }).click();
await page.waitForTimeout(300);
await frame(2600);
list.push(list[list.length - 1].split('\n')[0]); // ffmpeg concat needs the last file twice
writeFileSync(join(tmp, 'list.txt'), list.join('\n'));
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-f',
  'concat',
  '-safe',
  '0',
  '-i',
  join(tmp, 'list.txt'),
  '-vf',
  'fps=10,scale=760:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
  '-loop',
  '0',
  join(OUT, 'runde.gif'),
]);
rmSync(tmp, { recursive: true, force: true });

await browser.close();
server.kill();
console.log('README media written to', OUT);
