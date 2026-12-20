// Draws the three benchmark worksheets (our own content) and saves each as
//   <name>.pdf        print version
//   <name>.png        clean scan
//   <name>-foto.jpg   like a phone photo: slightly turned, shadow, warm light
// Run: node examples/benchmark/tools/make.mjs   (uses the system Chrome when CHROME is set)
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..');
const root = join(here, '../../..');
const b64 = (p) => readFileSync(join(root, p)).toString('base64');
const fonts = `
@font-face { font-family: Print; src: url(data:font/woff2;base64,${b64('packages/ui/fonts/AtkinsonHyperlegible-400.woff2')}); }
@font-face { font-family: Print; font-weight: 700; src: url(data:font/woff2;base64,${b64('packages/ui/fonts/AtkinsonHyperlegible-700.woff2')}); }
@font-face { font-family: Hand; src: url(data:font/woff2;base64,${b64('node_modules/@fontsource/caveat/files/caveat-latin-400-normal.woff2')}); }
@font-face { font-family: Hand; font-weight: 700; src: url(data:font/woff2;base64,${b64('node_modules/@fontsource/caveat/files/caveat-latin-700-normal.woff2')}); }`;

const page = (
  body,
  extra = '',
) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
${fonts}
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; width: 210mm; height: 297mm; padding: 14mm 16mm; font-family: Print; font-size: 12.5pt; color: #1c1c1c; background: #fff; }
h1 { font-size: 22pt; margin: 0 0 2mm; }
.top { display: flex; justify-content: space-between; font-size: 10pt; border-bottom: 1.5px solid #333; padding-bottom: 2mm; margin-bottom: 5mm; }
.box { border: 1.5px solid #444; border-radius: 3mm; padding: 4mm 5mm; margin: 4mm 0; }
.task { margin: 5mm 0 2mm; font-weight: 700; }
.line { border-bottom: 1px solid #777; height: 9mm; }
.opts span { display: inline-block; margin-right: 9mm; }
.opts span::before { content: ''; display: inline-block; width: 4mm; height: 4mm; border: 1.5px solid #222; margin-right: 2mm; vertical-align: -0.5mm; }
${extra}
</style></head><body>${body}</body></html>`;

const hedgehog = `<svg viewBox="-10 -16 330 214" width="330" height="214" xmlns="http://www.w3.org/2000/svg" font-family="Print" font-size="13">
<path d="M40 140 Q30 70 110 50 Q190 35 230 90 Q245 115 250 140 Z" fill="#8a6b4d" stroke="#2b2b2b" stroke-width="2"/>
${Array.from({ length: 26 }, (_, i) => {
  const a = Math.PI * (0.05 + (0.9 * i) / 25);
  const x = 145 - Math.cos(a) * 100,
    y = 140 - Math.sin(a) * 85;
  return `<path d="M${x} ${y} l${-Math.cos(a) * 14} ${-Math.sin(a) * 14}" stroke="#4a3a2a" stroke-width="3" stroke-linecap="round"/>`;
}).join('')}
<path d="M230 95 Q265 110 282 128 Q270 140 250 140 Z" fill="#d9c3a3" stroke="#2b2b2b" stroke-width="2"/>
<circle cx="281" cy="128" r="4" fill="#2b2b2b"/><circle cx="252" cy="112" r="3" fill="#2b2b2b"/>
<path d="M80 140 v14 M120 140 v14 M190 140 v14 M225 140 v14" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/>
<path d="M150 30 L150 8" stroke="#555"/><text x="135" y="6">Stacheln</text>
<path d="M282 132 L292 160" stroke="#555"/><text x="250" y="176">Schnauze</text>
<path d="M120 156 L110 176" stroke="#555"/><text x="80" y="188">Pfoten</text>
</svg>`;

const igel = page(`
<div class="top"><span>Sachunterricht · 3. Klasse</span><span>Name: ______________________</span></div>
<h1>Der Igel</h1>
<div style="display:flex;gap:6mm;align-items:flex-start">
<div style="flex:1">
<p>Der Igel ist ein <b>Säugetier</b>. Seine Jungen trinken Milch bei der Mutter. Auf dem Rücken hat ein erwachsener Igel etwa <b>6000 bis 8000 Stacheln</b>. Bei Gefahr rollt er sich zu einer Kugel zusammen.</p>
<p>Der Igel ist <b>nachtaktiv</b>: Am Tag schläft er, in der Nacht sucht er Futter. Er frisst Käfer, Regenwürmer, Schnecken und Raupen.</p>
<p>Im Herbst frisst er sich ein Fettpolster an. Von <b>November bis März</b> hält er <b>Winterschlaf</b> in einem Laubhaufen. Sein Herz schlägt dann viel langsamer.</p>
</div>
<div>${hedgehog}</div>
</div>
<div class="task">1. Was frisst der Igel? Kreuze an.</div>
<div class="opts"><span>Käfer</span><span>Nüsse</span><span>Regenwürmer</span><span>Gras</span><span>Schnecken</span></div>
<div class="task">2. Ergänze den Satz.</div>
<p>Von November bis März hält der Igel ______________________ .</p>
<div class="task">3. Richtig oder falsch?</div>
<p>Der Igel ist am Tag unterwegs. &nbsp; ☐ richtig &nbsp; ☐ falsch<br>Bei Gefahr rollt sich der Igel zusammen. &nbsp; ☐ richtig &nbsp; ☐ falsch</p>
<div class="task">4. Beschrifte das Bild: Stacheln, Schnauze, Pfoten.</div>
<div class="task">5. Warum frisst sich der Igel im Herbst ein Fettpolster an? Schreib einen Satz.</div>
<div class="line"></div><div class="line"></div>
`);

const lined = `background: repeating-linear-gradient(#fff 0 11.4mm, #9db7d6 11.4mm 11.6mm); background-position: 0 3mm;`;
const woerter = page(
  `
<div class="hand" style="font-size:30pt;font-weight:700;margin-bottom:2mm">Meine Lernwörter – Woche 8</div>
<div class="hand sub">Herbst im Wald</div>
<div class="sheet">
<div class="col">
<div>der Wald</div><div>die Eiche</div><div>das Nest</div><div>die Nuss</div><div>der Pilz</div><div>das Blatt</div>
</div>
<div class="col">
<div>sammeln</div><div>kriechen</div><div>bunt</div><div>feucht</div>
</div>
</div>
<div class="hand sub" style="margin-top:6mm">Mehrzahl</div>
<div class="sheet small">
<div>die Nuss – die Nüsse</div><div>der Pilz – die Pilze</div><div>das Blatt – die Blätter</div>
</div>
<div class="hand sub" style="margin-top:6mm">Verben</div>
<div class="sheet small">
<div>sammeln – er sammelte – er hat gesammelt</div>
<div>kriechen – er kroch – er ist gekrochen</div>
</div>
<div class="hand sub" style="margin-top:6mm">Steigern</div>
<div class="sheet small"><div>bunt – bunter – am buntesten</div></div>
`,
  `.hand { font-family: Hand; color: #1d3f8f; }
  .sub { font-size: 22pt; text-decoration: underline; }
  .sheet { font-family: Hand; color: #1d3f8f; font-size: 25pt; ${lined} display: flex; gap: 22mm; padding: 1mm 4mm; line-height: 11.6mm; transform: rotate(-0.6deg); }
  .sheet.small { display: block; font-size: 22pt; }
  .col div { margin-bottom: 0; }`,
);

const rechnen = page(
  `
<div class="top"><span>Mathematik · 2. Klasse</span><span>Name: ______________________</span></div>
<h1>Rechnen bis 100</h1>
<div class="task">1. Plus mit Zehnerübergang</div>
<div class="grid"><span>38 + 7 =</span><span>56 + 9 =</span><span>27 + 15 =</span><span>49 + 26 =</span><span>64 + 18 =</span><span>35 + 47 =</span></div>
<div class="task">2. Minus mit Zehnerübergang</div>
<div class="grid"><span>43 − 8 =</span><span>71 − 6 =</span><span>52 − 17 =</span><span>80 − 34 =</span><span>63 − 28 =</span><span>91 − 45 =</span></div>
<div class="task">3. Einmaleins: 3er- und 4er-Reihe</div>
<div class="grid"><span>3 · 7 =</span><span>4 · 6 =</span><span>3 · 9 =</span><span>4 · 8 =</span><span>3 · 4 =</span><span>4 · 9 =</span></div>
<div class="task">4. Rechengeschichte</div>
<p>Im Garten stehen 4 Apfelbäume. An jedem Baum hängen 6 Äpfel. Wie viele Äpfel sind es zusammen?</p>
<div class="line"></div><div class="line"></div>
<p>Rechnung: ____________ &nbsp; Antwort: __________________________________</p>
`,
  `.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5mm 8mm; font-size: 15pt; }
.grid span::after { content: ' ______'; color: #777; }`,
);

const sheets = { igel, lernwoerter: woerter, rechnen };
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {},
);
const ctx = await browser.newContext({
  viewport: { width: 794, height: 1123 },
  deviceScaleFactor: 1.6,
});
const p = await ctx.newPage();
for (const [name, html] of Object.entries(sheets)) {
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({
    path: join(out, `${name}.pdf`),
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  });
  const png = await p.screenshot({ type: 'png', fullPage: false });
  writeFileSync(join(out, `${name}.png`), png);
  // phone-photo look: page on a table, slightly turned, uneven warm light
  const photo = await ctx.newPage();
  await photo.setViewportSize({ width: 1000, height: 1300 });
  await photo.setContent(
    `<body style="margin:0;background:#6d5a48"><canvas id="c" width="1500" height="1950"></canvas></body>`,
  );
  const jpg = await photo.evaluate(async (src) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + src;
    await img.decode();
    const c = document.getElementById('c');
    const g = c.getContext('2d');
    g.fillStyle = '#6d5a48';
    g.fillRect(0, 0, c.width, c.height);
    g.save();
    g.translate(750, 975);
    g.rotate(-0.025);
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = 40;
    g.shadowOffsetX = 12;
    g.shadowOffsetY = 18;
    const w = 1290,
      h = (w * img.height) / img.width;
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
    const light = g.createRadialGradient(500, 500, 100, 750, 975, 1300);
    light.addColorStop(0, 'rgba(255,240,210,0.10)');
    light.addColorStop(1, 'rgba(40,25,10,0.28)');
    g.fillStyle = light;
    g.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82).split(',')[1];
  }, png.toString('base64'));
  writeFileSync(join(out, `${name}-foto.jpg`), Buffer.from(jpg, 'base64'));
  await photo.close();
  console.log('drew', name);
}
await browser.close();
