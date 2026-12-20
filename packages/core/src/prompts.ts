/**
 * The prompt kit (M4): what a parent pastes into any AI chat together with photos of the school
 * material. The field descriptions come from the Quelle schema and the examples from our example
 * packs, so a format change shows up in the prompts by itself.
 */
import quelleSchema from '../schema/quelle-1.0.schema.json' with { type: 'json' };
import catalog from '../../pictures/index.json' with { type: 'json' };
import fakt from '../../../examples/formen-fakt/quelle.json' with { type: 'json' };
import paar from '../../../examples/formen-paar/quelle.json' with { type: 'json' };
import menge from '../../../examples/formen-menge/quelle.json' with { type: 'json' };
import reihe from '../../../examples/formen-reihenfolge/quelle.json' with { type: 'json' };
import woerter from '../../../examples/lernwoerter/quelle.json' with { type: 'json' };
import mathe from '../../../examples/mathe/quelle.json' with { type: 'json' };
import type { BandId, Json } from './types.ts';

/** Raised whenever the wording of the prompts changes; stamped into every pack. */
export const PROMPT_VERSION = '1.0';

export type PackKind = 'wissen' | 'woerter' | 'rechnen' | 'gemischt';

export interface PromptOptions {
  kind: PackKind;
  band: BandId;
  /** e.g. "3. Klasse Volksschule" */
  grade?: string;
  subject?: string;
  /** what the pack is about, if the parent knows, e.g. "Der Igel" */
  title?: string;
  /** number of photos or pages attached */
  pages?: number;
  examDate?: string | null;
}

export const KIND_LABELS: Record<PackKind, string> = {
  wissen: 'Wissen (Sachunterricht, Geschichte, Biologie …)',
  woerter: 'Lernwörter',
  rechnen: 'Rechnen',
  gemischt: 'Gemischt',
};

const BAND_WORDS: Record<string, string> = {
  '6-7': '6–7 Jahre (1. Klasse Volksschule)',
  '8-9': '8–9 Jahre (2.–3. Klasse Volksschule)',
  '10-11': '10–11 Jahre (4. Klasse Volksschule, 1. Klasse Mittelschule/Gymnasium)',
  '12-14': '12–14 Jahre (Mittelschule, Gymnasium)',
  '15+': '15 Jahre oder älter (Oberstufe)',
};

const block = (v: Json) => '```json\n' + JSON.stringify(v, null, 2) + '\n```';

/** The schema's own description of a unit field (one line). */
function describe(field: string): string {
  const s = quelleSchema as Json;
  const d =
    s.$defs.unit.properties[field]?.description ??
    s.properties.topics.items.properties?.[field]?.description ??
    '';
  return String(d).replace(/\s+/g, ' ').trim();
}

const fieldList = (fields: string[]) =>
  '**Felder (Beschreibung aus dem Format):**\n\n' +
  fields.map((f) => `- \`${f}\`: ${describe(f) || '–'}`).join('\n');

const firstUnits = (src: Json, n: number) => src.topics[0].units.slice(0, n);

/** One short example per card kind, taken from our example packs. */
export function shapeExamples(kind: PackKind): { title: string; example: Json; extra?: Json }[] {
  const out: { title: string; example: Json; extra?: Json }[] = [];
  if (kind === 'wissen' || kind === 'gemischt') {
    const [q, gap, tf] = firstUnits(fakt, 3);
    out.push({ title: 'Frage mit Antwort und drei falschen Antworten', example: q });
    out.push({ title: 'Lückensatz', example: gap });
    out.push({ title: 'Richtig-oder-falsch-Sätze', example: tf });
    out.push({
      title:
        'Paare (z. B. Tier – Junges, Land – Hauptstadt): einmal oben in "relations" erklären, dann je Paar eine Karte – mindestens 4 Paare',
      extra: { relations: paar.relations },
      example: firstUnits(paar, 4),
    });
    out.push({ title: 'Gruppe (was gehört dazu, was nicht)', example: firstUnits(menge, 1)[0] });
    const order = { ...firstUnits(reihe, 1)[0] };
    order.prompts = order.prompts.slice(0, 2);
    out.push({ title: 'Reihenfolge', example: order });
    out.push({
      title: 'Bild mit Namen (nur mit Bildern aus dem Katalog) – mindestens 4 pro Gruppe',
      extra: {
        groups: [
          {
            id: 'planet',
            prompt: 'Welcher Planet ist das?',
            pickPrompt: 'Welches Bild zeigt den {label}?',
            statement: 'Das ist der {label}.',
            imageAlt: 'Planet',
          },
        ],
      },
      example: [
        {
          group: 'planet',
          label: 'Mars',
          image: { catalog: 'planet-mars' },
          more: 'Er wird der Rote Planet genannt.',
          source: 's1/p1',
        },
        {
          group: 'planet',
          label: 'Jupiter',
          image: { catalog: 'planet-jupiter' },
          source: 's1/p1',
        },
        { group: 'planet', label: 'Saturn', image: { catalog: 'planet-saturn' }, source: 's1/p1' },
        { group: 'planet', label: 'Neptun', image: { catalog: 'planet-neptun' }, source: 's1/p1' },
      ],
    });
  }
  if (kind === 'woerter' || kind === 'gemischt') {
    const us = woerter.topics[0].units as Json[];
    out.push({
      title: 'Lernwort (Nomen mit Artikel und Mehrzahl)',
      example: us.find((u) => u.word === 'Fahrrad'),
    });
    out.push({ title: 'Lernwort (Verb mit Formen)', example: us.find((u) => u.word === 'laufen') });
    out.push({
      title: 'Lernwort (Adjektiv mit Steigerung)',
      example: us.find((u) => u.word === 'groß'),
    });
  }
  if (kind === 'rechnen' || kind === 'gemischt')
    out.push({
      title: 'Rechenart (keine einzelnen Aufgaben!)',
      example: firstUnits(mathe, 3).map((u: Json) => {
        const c = { ...u, source: 's1/p1' };
        delete c.origin;
        return c;
      }),
    });
  return out;
}

/** The empty frame the AI fills in. */
export function skeleton(o: PromptOptions): Json {
  return {
    schema: '1.0',
    id: 'kurzer-name-ohne-leerzeichen',
    title: o.title || 'Titel wie auf dem Arbeitsblatt',
    subject: o.subject || 'Fach, z. B. Sachunterricht',
    examDate: o.examDate || null,
    learner: { band: o.band, ...(o.grade ? { grade: o.grade } : {}), country: 'AT' },
    settings: { spelling: o.kind === 'woerter' ? 'strict' : 'lenient' },
    meta: { madeWith: 'prompt-kit', promptVersion: PROMPT_VERSION },
    sources: [
      {
        id: 's1',
        kind: 'photo',
        name: 'Arbeitsblatt …',
        status: 'readable',
        parts: [{ id: 'p1', where: 'Seite 1, oben', what: 'worum es dort geht' }],
      },
    ],
    topics: [
      { id: 'thema-1', name: 'Name des Themas', units: ['…Karten…'], paper: ['…Papieraufgaben…'] },
    ],
  };
}

export function makePrompt(o: PromptOptions): string {
  const K = o.kind;
  const wissen = K === 'wissen' || K === 'gemischt';
  const words = K === 'woerter' || K === 'gemischt';
  const maths = K === 'rechnen' || K === 'gemischt';
  const L: string[] = [];
  L.push(
    '# Lernpaket für KompassMe erstellen',
    '',
    'Du hilfst Eltern, aus Schulmaterial ein Lernpaket für die kostenlose Lern-App KompassMe zu machen. Die Fotos oder Seiten des Materials sind angehängt.',
    '',
    '**Für wen:**',
    `- Kind: ${BAND_WORDS[o.band] || o.band}${o.grade ? `, ${o.grade}` : ''}`,
    `- Fach: ${o.subject || 'steht im Material'}${o.title ? `, Thema: ${o.title}` : ''}`,
    `- Art: ${KIND_LABELS[K]}`,
    `- Material: ${o.pages ? `${o.pages} ${o.pages === 1 ? 'Seite' : 'Seiten'}` : 'siehe Anhang'}`,
    `- Test: ${o.examDate ? o.examDate : 'kein Termin bekannt'}`,
    '- Sprache: Deutsch (Österreich)',
    '',
    '## So gehst du vor',
    '',
    '**Schritt 1 – Lesen.** Schreib zuerst eine kurze Liste: was steht auf jeder Seite (Seite, Überschrift, wichtigste Inhalte)? Was du nicht sicher lesen kannst, schreibst du als „unleserlich“ dazu. Erfinde nichts.',
    '',
    '**Schritt 2 – Lernpaket.** Schreib danach **genau einen** JSON-Codeblock (```json … ```) im Format unten. Nach dem Codeblock schreibst du nichts mehr.',
    '',
    '## Die wichtigsten Regeln',
    '',
    '1. **Nur was im Material steht.** Kein Zusatzwissen. Etwas Wichtiges, das fehlt, darfst du höchstens als Bonus ergänzen: `"bonus": true`.',
    '2. **Jede Karte nennt ihre Quelle:** `"source": "s1/p2"` heißt Quelle s1, Teil p2. Lege in `"sources"` für jede Seite (oder jeden Abschnitt) einen Teil an. Jeder Teil braucht mindestens eine Karte, oder `"skip"` mit dem Grund.',
    `3. **Kindgerecht und kurz,** passend für ${BAND_WORDS[o.band] || o.band}. Fakten in eigenen Worten; Fachwörter und Schreibweisen wie im Material.`,
    '4. **Die richtige Antwort steht nie in der Frage.**',
  );
  let n = 5;
  if (wissen)
    L.push(
      `${n++}. **Falsche Antworten** ("wrong"): genau drei, glaubwürdig, aber eindeutig falsch, und von derselben Art wie die richtige Antwort (Zahl zu Zahl, Tier zu Tier).`,
      `${n++}. Pro Karte **eine Sache.** Lieber mehr kleine Karten als eine lange.`,
    );
  if (wissen)
    L.push(
      `${n++}. **Bilder** nur aus dem Bilderkatalog unten: \`"image": { "catalog": "id" }\`. Keine eigenen Zeichnungen, kein SVG, keine Bilder aus den Fotos.`,
    );
  else L.push(`${n++}. **Keine Bilder.**`);
  L.push(
    `${n}. **Keine Namen** von Kindern, Lehrkräften oder Schulen.`,
    '',
    '## Kartenarten',
    '',
    'Jede Karte steht in `"units"` eines Themas. Nimm für jede Sache die Kartenart, die am besten passt.',
    '',
  );
  for (const s of shapeExamples(K)) {
    L.push(`**${s.title}**`, '');
    if (s.extra) L.push('Oben im Paket:', '', block(s.extra), '', 'Karte(n):', '');
    L.push(block(s.example), '');
  }
  if (wissen)
    L.push(
      fieldList([
        'statement',
        'q',
        'answer',
        'accept',
        'wrong',
        'gap',
        'tf',
        'members',
        'nonMembers',
        'items',
        'prompts',
        'supporting',
        'bonus',
      ]),
      '',
    );
  if (words)
    L.push(
      '## Lernwörter: Formen erkennen',
      '',
      'Übernimm nur, was das Material wirklich übt – frag nicht nach, ergänze nichts:',
      '',
      '- `kind`: Wortart (noun = Nomen, name = Name, verb, adjective, other). Nomen und Namen groß, Verben und Adjektive klein – so wie im Material.',
      '- `article`: der/die/das nur bei Nomen, und nur wenn er im Material steht.',
      '- `plural`: nur wenn das Material die Mehrzahl zeigt.',
      '- `forms` (Verben): nur die Zeiten, die das Material übt: present = Gegenwart, past = Mitvergangenheit, perfect = Vergangenheit (mit ist/hat), future = Zukunft (`true` genügt). Ein Text ist die Form für er/sie/es; übt das Material mehrere Personen, nimm ein Objekt: `{"ich": "lief", "du": "liefst"}`.',
      '- `comparison` (Adjektive): nur wenn das Material steigert, z. B. `["größer", "am größten"]`.',
      '- `sentence`: nur wenn das Material einen Beispielsatz hat.',
      '- Steht die Verbtabelle auf einem anderen Teil als das Wort, nenne ihn in `formsSource`.',
      '- Rechtschreibung genau wie im gedruckten Material – nicht wie eine Kinderhandschrift daneben.',
      '- In den Einstellungen gilt `"spelling": "strict"`.',
      '',
      fieldList([
        'word',
        'kind',
        'article',
        'plural',
        'forms',
        'formsSource',
        'comparison',
        'sentence',
      ]),
      '',
    );
  if (maths)
    L.push(
      '## Rechnen',
      '',
      'Schreib **keine einzelnen Aufgaben** ab. Beschreib nur, welche Rechenarten das Material übt und in welchem Zahlenraum. Die App erzeugt daraus jeden Tag neue Aufgaben mit Lösungsweg.',
      '',
      fieldList(['skill', 'max', 'carry', 'tables', 'remainder', 'to']),
      '',
    );
  L.push(
    '## Papieraufgaben (zum Ausdrucken)',
    '',
    'Gib pro Thema 1–2 Aufgaben in `"paper"` an, die so ähnlich sind wie die Aufgaben im Material und die die App nicht selbst bauen kann: Sätze mit Lernwörtern schreiben, Rechengeschichten, „Erkläre mit eigenen Worten …“. Jede braucht eine Musterlösung für die Eltern und die Quelle.',
    '',
    block(
      [
        wissen && {
          kind: 'explain',
          task: 'Erkläre mit eigenen Worten, warum es Tag und Nacht gibt.',
          answer: 'Die Erde dreht sich einmal am Tag um sich selbst …',
          source: 's1/p2',
          lines: 4,
        },
        words && {
          kind: 'sentence',
          task: 'Schreib zu jedem Wort einen Satz.',
          answer: 'Zum Beispiel: Ich fahre mit dem Fahrrad.',
          words: ['Fahrrad', 'Straße'],
          source: 's1/p1',
          lines: 4,
        },
        maths && {
          kind: 'calc',
          task: 'Lena hat 24 Murmeln. Sie bekommt 17 dazu. Wie viele hat sie jetzt?',
          answer: '24 + 17 = 41. Sie hat jetzt 41 Murmeln.',
          source: 's1/p1',
          lines: 4,
        },
      ].filter(Boolean),
    ),
    '',
    'Arten (`kind`): question (Antwort in Worten), sentence (Sätze mit `words`), calc (Rechengeschichte), explain (mit eigenen Worten), draw (zeichnen oder beschriften).',
    '',
  );
  if (wissen) {
    L.push(
      '## Bilderkatalog',
      '',
      'Nur diese Bilder sind erlaubt (id – was es zeigt):',
      '',
      ...(catalog.pictures as Json[]).map((p) => `- ${p.id} – ${p.alt || p.name}`),
      '',
    );
  }
  L.push(
    '## Gerüst',
    '',
    'So beginnt das Lernpaket. Fülle es aus und ersetze die Platzhalter:',
    '',
    block(skeleton(o)),
    '',
    '**Zum Schluss:** Erst die Liste aus Schritt 1, dann genau ein JSON-Codeblock. Kein Text danach.',
  );
  return L.join('\n');
}

/** Round 2 in a new chat: a second reader checks every card against the material. */
export function checkPrompt(packJson?: string): string {
  return [
    '# Lernpaket prüfen',
    '',
    'Du prüfst ein Lernpaket für die Lern-App KompassMe. Die Fotos oder Seiten des Schulmaterials sind angehängt, das Lernpaket steht unten.',
    '',
    '**Schritt 1 – Prüfen.** Geh jede Karte durch und vergleiche sie mit dem Material. Schreib eine kurze Liste: Karte (id oder Wort) – **ok**, **falsch**, **unklar** oder **nicht im Material** – und bei allem außer ok einen Satz, warum.',
    '',
    'Achte besonders auf:',
    '- Stimmen Fakten, Zahlen, Namen und Schreibweisen genau mit dem Material überein?',
    '- Ist eine der „falschen Antworten“ in Wahrheit auch richtig?',
    '- Bei Lernwörtern: Artikel, Mehrzahl und Verbformen nur, wenn das Material sie zeigt.',
    '- Fehlt etwas Wichtiges, das im Material steht?',
    '',
    '**Schritt 2 – Verbessern.** Schreib danach das verbesserte Lernpaket als **genau einen** JSON-Codeblock. Ändere nur, was falsch oder unklar ist; Karten, die nicht im Material stehen, entfernst du (oder markierst sie mit `"bonus": true`, wenn sie sehr nützlich sind). Setz `"meta": { "checked": true }`. Behalte alle ids und das Format bei. Nach dem Codeblock schreibst du nichts mehr.',
    '',
    '## Das Lernpaket',
    '',
    packJson ? '```json\n' + packJson.trim() + '\n```' : '(hier das Lernpaket einfügen)',
  ].join('\n');
}

/**
 * Instructions for a saved assistant (Custom GPT, Gemini Gem, Claude Project). A Custom GPT takes
 * at most 8,000 characters, so this is the short form; the full make prompt goes in as a file.
 */
export function assistantInstructions(): string {
  const one = (v: Json) => '`' + JSON.stringify(v) + '`';
  return [
    'Du bist der KompassMe-Helfer. Eltern schicken dir Fotos oder PDFs von Schulmaterial (Österreich) und sagen dazu Alter oder Klasse des Kindes, das Fach und eventuell den Testtermin. Du machst daraus ein Lernpaket für die Lern-App KompassMe.',
    '',
    'Fehlt das Alter des Kindes, frag einmal kurz danach. Sonst fang gleich an.',
    '',
    'ABLAUF',
    '1. Liste kurz auf, was auf jeder Seite steht. Unleserliches markierst du als „unleserlich“. Erfinde nichts.',
    '2. Dann genau EIN JSON-Codeblock (```json … ```) im Format unten. Danach kein Text mehr.',
    '',
    'REGELN',
    '- Nur was im Material steht. Wichtiges Zusatzwissen höchstens mit "bonus": true.',
    '- Jede Karte hat "source": "s1/p2" (Quelle s1, Teil p2). In "sources" für jede Seite einen Teil anlegen; jeder Teil braucht eine Karte oder "skip" mit Grund.',
    '- Kindgerecht, kurz, eine Sache pro Karte. Schreibweisen wie im Material.',
    '- Die richtige Antwort steht nie in der Frage. "wrong": genau drei glaubwürdige, eindeutig falsche Antworten derselben Art.',
    '- Bilder nur aus dem KompassMe-Bilderkatalog ("image": {"catalog": "id"}), keine eigenen; im Zweifel kein Bild.',
    '- Keine Namen von Kindern, Lehrkräften oder Schulen.',
    '',
    'KARTENARTEN (in "units" eines Themas)',
    '- Frage: ' +
      one({
        q: 'Was macht der Igel im Winter?',
        answer: 'Er hält Winterschlaf',
        wrong: ['Er fliegt in den Süden', 'Er sammelt Nüsse', 'Er wird weiß'],
        statement: 'Der Igel hält Winterschlaf.',
        source: 's1/p1',
      }),
    '- Lücke: ' +
      one({
        gap: 'Wasser gefriert bei ___ Grad.',
        answer: '0',
        statement: 'Wasser gefriert bei 0 Grad Celsius.',
        source: 's1/p1',
      }),
    '- Richtig/falsch: ' +
      one({
        tf: [{ s: 'Die Sonne ist ein Stern.', ok: true }],
        statement: 'Die Sonne ist ein Stern.',
        source: 's1/p1',
      }),
    '- Paare (mindestens 4; oben "relations" mit id, forward "… {a} …?", backward "… {b} …?", statement "{a} … {b}."): ' +
      one({ rel: 'kind', a: 'Pferd', b: 'Fohlen', source: 's1/p1' }),
    '- Gruppe: ' +
      one({
        id: 'saeuger',
        name: 'Säugetiere',
        members: ['Hund', 'Kuh', 'Delfin'],
        nonMembers: ['Huhn', 'Forelle', 'Frosch'],
        memberPrompt: 'Welches Tier ist ein Säugetier?',
        statement: 'Hund, Kuh und Delfin sind Säugetiere.',
        source: 's1/p1',
      }),
    '- Reihenfolge: ' +
      one({
        id: 'frosch',
        name: 'Vom Laich zum Frosch',
        items: ['Laich', 'Kaulquappe', 'Frosch'],
        prompts: [{ q: 'Womit beginnt die Entwicklung?', i: 0, level: 1 }],
        orderPrompt: 'Ordne die Entwicklung.',
        statement: 'Aus dem Laich wird die Kaulquappe, dann der Frosch.',
        source: 's1/p1',
      }),
    '- Lernwort: ' +
      one({
        word: 'Fahrrad',
        kind: 'noun',
        article: 'das',
        plural: 'die Fahrräder',
        source: 's1/p1',
      }) +
      ' – Verb: ' +
      one({
        word: 'laufen',
        kind: 'verb',
        forms: { past: 'lief', perfect: 'ist gelaufen', future: true },
        source: 's1/p2',
      }) +
      ' – Adjektiv: ' +
      one({
        word: 'groß',
        kind: 'adjective',
        comparison: ['größer', 'am größten'],
        source: 's1/p1',
      }),
    '  Artikel, Mehrzahl, Formen und Steigerung NUR wenn das Material sie zeigt. Rechtschreibung wie gedruckt. Bei Lernwörtern "settings": {"spelling": "strict"}.',
    '- Rechnen: keine einzelnen Aufgaben, nur die Rechenart: ' +
      one({ skill: 'add', max: 100, carry: 'mixed', source: 's1/p1' }) +
      ' (skill: add, sub, mul mit "tables", div mit "tables" und "remainder", round mit "to", place).',
    '',
    'PAPIERAUFGABEN (pro Thema 1–2 in "paper", ähnlich wie im Material, mit Musterlösung):',
    one({
      kind: 'sentence',
      task: 'Schreib zu jedem Wort einen Satz.',
      answer: 'Zum Beispiel: Ich fahre mit dem Fahrrad.',
      words: ['Fahrrad'],
      source: 's1/p1',
      lines: 4,
    }),
    'kind: question, sentence, calc, explain oder draw.',
    '',
    'GERÜST',
    '```json',
    JSON.stringify(
      {
        schema: '1.0',
        id: 'kurzer-name',
        title: 'Titel wie auf dem Blatt',
        subject: 'Sachunterricht',
        examDate: null,
        learner: { band: '8-9', country: 'AT' },
        settings: { spelling: 'lenient' },
        meta: { madeWith: 'prompt-kit', promptVersion: PROMPT_VERSION },
        sources: [
          {
            id: 's1',
            kind: 'photo',
            name: 'Arbeitsblatt',
            status: 'readable',
            parts: [{ id: 'p1', where: 'Seite 1', what: '…' }],
          },
        ],
        topics: [{ id: 'thema-1', name: 'Thema', units: [], paper: [] }],
      },
      null,
      1,
    ),
    '```',
    'band: 6-7, 8-9, 10-11, 12-14 oder 15+.',
    '',
    'Ausführliche Regeln, alle Felder und der Bilderkatalog stehen in der angehängten Datei „KompassMe-Anleitung“. Wenn die App Fehler meldet und die Eltern dir eine Fix-Anfrage schicken, korrigiere genau diese Stellen und gib das ganze Paket wieder als einen JSON-Codeblock aus.',
  ].join('\n');
}

/** How a parent sets up a saved assistant once, so later only photos are needed. */
export function assistantSetup(): string {
  return [
    '# KompassMe-Helfer einrichten (einmalig)',
    '',
    'Mit einem gespeicherten Helfer musst du die lange Anleitung nicht jedes Mal einfügen: Du schickst nur noch die Fotos und sagst Alter und Fach. Ob du einen Helfer anlegen kannst, hängt von deinem Plan beim jeweiligen Anbieter ab; die normale Anleitung aus der App funktioniert immer.',
    '',
    'Du brauchst zwei Texte aus der App (Für Eltern › Lernpakete › Lernpaket hinzufügen › Anleitung für den KI-Chat):',
    '- **Helfer-Anweisungen** (kurz, passt in jedes Anweisungsfeld)',
    '- **KompassMe-Anleitung** als Datei (die ausführliche Anleitung)',
    '',
    '## ChatGPT: eigenes GPT',
    '1. Links „GPTs“ › „Erstellen“ › „Konfigurieren“.',
    '2. Name: KompassMe-Helfer. In „Anweisungen“ die Helfer-Anweisungen einfügen (höchstens 8.000 Zeichen – sie passen).',
    '3. Unter „Wissen“ die Datei KompassMe-Anleitung hochladen. Speichern, nur für dich sichtbar.',
    '',
    '## Gemini: Gem',
    '1. gemini.google.com › „Gems entdecken“ › „Neues Gem“.',
    '2. Name: KompassMe-Helfer. Die Helfer-Anweisungen in „Anweisungen“ einfügen.',
    '3. Unter „Wissen“ die Datei KompassMe-Anleitung hinzufügen. Speichern.',
    '',
    '## Claude: Projekt',
    '1. claude.ai › „Projekte“ › „Neues Projekt“, Name: KompassMe-Helfer.',
    '2. Die Helfer-Anweisungen bei den Projekt-Anweisungen einfügen.',
    '3. Die Datei KompassMe-Anleitung zum Projektwissen hinzufügen.',
    '',
    '## Danach',
    'Neuen Chat im Helfer öffnen, Fotos anhängen und schreiben: „8 Jahre, Sachunterricht, Test am 15. Jänner“. Die Antwort kopierst du in KompassMe › Für Eltern › Lernpakete › Lernpaket hinzufügen.',
    '',
    `Anleitungs-Version: ${PROMPT_VERSION}. Wenn die App eine neuere Version meldet, tausch Anweisungen und Datei aus.`,
  ].join('\n');
}

/** The one-page guide for parents (shown in the app and in prompts/). */
export function parentGuide(): string {
  return [
    '# Lernpaket mit dem KI-Chat machen – Kurzanleitung',
    '',
    '## Was du brauchst',
    '- Das Schulmaterial: Arbeitsblätter, Buchseiten oder die Lernwörterliste.',
    '- Einen KI-Chat, der Fotos lesen kann (z. B. ChatGPT, Gemini, Claude oder Copilot). Die Gratis-Version reicht meistens.',
    '- 10 Minuten.',
    '',
    '## Vorher: Fotos machen',
    '- Eine Seite pro Foto, gerade von oben, hell, ohne Schatten. Ein PDF geht auch.',
    '- **Namen abdecken:** Den Namen deines Kindes, der Lehrkraft und der Schule vorher mit einem Zettel abdecken oder wegschneiden. Der Chat braucht sie nicht.',
    '',
    '## Runde 1 · Machen (im KI-Chat)',
    '1. In KompassMe: Für Eltern › Lernpakete › Lernpaket hinzufügen › **Anleitung für den KI-Chat**. Angaben machen, **Anleitung kopieren**.',
    '2. Neuen Chat öffnen, Anleitung einfügen, Fotos anhängen, senden.',
    '3. Die **ganze** Antwort kopieren und in KompassMe bei „Antwort aus dem KI-Chat einfügen“ einfügen.',
    '',
    '## Runde 2 · Prüfen (empfohlen, in einem neuen Chat)',
    'Die App bietet „Prüf-Anleitung kopieren“ an. Neuen Chat öffnen, einfügen, **dieselben Fotos** anhängen. Der zweite Chat vergleicht jede Karte mit dem Material; die verbesserte Antwort fügst du wieder in KompassMe ein.',
    '',
    '## Runde 3 · Ausbessern (nur wenn die App etwas meldet)',
    'Meldet die App Fehler, tippe auf **Fix-Anfrage kopieren**, füge sie im selben Chat ein und kopiere die neue Antwort wieder in die App.',
    '',
    '## Wozu der Karten-Blick?',
    'Bevor das Paket ins Regal kommt, zeigt die App alle Karten. Lies sie einmal durch: Was nicht zum Test gehört, blendest du mit dem Auge aus; einen Tippfehler besserst du mit dem Stift aus. KI-Chats machen manchmal Fehler – dieser Blick dauert zwei Minuten und lohnt sich.',
    '',
    '## Welche Chats gut funktionieren',
    'Getestet mit **Claude**: alle drei Beispielblätter (Sachunterricht, handgeschriebene Lernwörter, Rechnen) ergaben gleich beim ersten Versuch ein gültiges Lernpaket. ChatGPT, Gemini und Copilot sollten genauso funktionieren, sind aber noch nicht geprüft – meldet die App Fehler, hilft meistens eine Runde „Fix-Anfrage“.',
    '',
    '## Gut zu wissen',
    '- Die Fotos gehen nur an den Chat, den du selbst benutzt. KompassMe schickt nichts ins Internet; das fertige Paket bleibt auf deinem Gerät.',
    '- Für öfter kannst du einen KompassMe-Helfer einrichten (eigenes GPT, Gem oder Claude-Projekt). Dann schickst du nur noch die Fotos.',
    `- Anleitungs-Version ${PROMPT_VERSION}.`,
  ].join('\n');
}
