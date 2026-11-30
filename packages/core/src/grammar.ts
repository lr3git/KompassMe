/**
 * Grammar for Lernwörter: word kinds, articles, plural, verb forms and comparison.
 * What a pack practises always comes from the school material; this module only
 * describes, checks and builds questions from what the pack says.
 */
import type { Json } from './types.ts';

export type WordKind = 'noun' | 'name' | 'verb' | 'adjective' | 'other';
export const WORD_KINDS: WordKind[] = ['noun', 'name', 'verb', 'adjective', 'other'];
export const KIND_NAMES: Record<WordKind, string> = {
  noun: 'Nomen',
  name: 'Name',
  verb: 'Verb',
  adjective: 'Adjektiv',
  other: 'anderes Wort',
};

export const ARTICLES = ['der', 'die', 'das'] as const;
export type Article = (typeof ARTICLES)[number];

/** Tenses with the names used in Austrian primary school. */
export type Tense = 'present' | 'past' | 'perfect' | 'future';
export const TENSES: Tense[] = ['present', 'past', 'perfect', 'future'];
export const TENSE_NAMES: Record<Tense, string> = {
  present: 'Gegenwart',
  past: 'Mitvergangenheit',
  perfect: 'Vergangenheit',
  future: 'Zukunft',
};

export type Person = 'ich' | 'du' | 'er' | 'wir' | 'ihr' | 'sie';
export const PERSONS: Person[] = ['ich', 'du', 'er', 'wir', 'ihr', 'sie'];
export const PERSON_LABELS: Record<Person, string> = {
  ich: 'ich',
  du: 'du',
  er: 'er/sie/es',
  wir: 'wir',
  ihr: 'ihr',
  sie: 'sie',
};

const WERDEN: Record<Person, string> = {
  ich: 'werde',
  du: 'wirst',
  er: 'wird',
  wir: 'werden',
  ihr: 'werdet',
  sie: 'werden',
};
export const AUX: Record<Person, [string, string]> = {
  ich: ['bin', 'habe'],
  du: ['bist', 'hast'],
  er: ['ist', 'hat'],
  wir: ['sind', 'haben'],
  ihr: ['seid', 'habt'],
  sie: ['sind', 'haben'],
};

/** Forms per tense and person; a person may have more than one right form (Austria: ist/hat gesessen). */
export type Forms = Partial<Record<Tense, Partial<Record<Person, string[]>>>>;

/**
 * Common irregular verbs: er/sie/es in Gegenwart, Mitvergangenheit and Vergangenheit.
 * Vergangenheit lists every form accepted in Austria (ist gesessen, also hat gesessen).
 */
export const IRREGULAR: Record<string, [string, string, string[]]> = {
  sein: ['ist', 'war', ['ist gewesen']],
  haben: ['hat', 'hatte', ['hat gehabt']],
  werden: ['wird', 'wurde', ['ist geworden']],
  gehen: ['geht', 'ging', ['ist gegangen']],
  kommen: ['kommt', 'kam', ['ist gekommen']],
  laufen: ['läuft', 'lief', ['ist gelaufen']],
  fahren: ['fährt', 'fuhr', ['ist gefahren', 'hat gefahren']],
  fliegen: ['fliegt', 'flog', ['ist geflogen', 'hat geflogen']],
  schwimmen: ['schwimmt', 'schwamm', ['ist geschwommen', 'hat geschwommen']],
  springen: ['springt', 'sprang', ['ist gesprungen']],
  rennen: ['rennt', 'rannte', ['ist gerannt']],
  fallen: ['fällt', 'fiel', ['ist gefallen']],
  bleiben: ['bleibt', 'blieb', ['ist geblieben']],
  steigen: ['steigt', 'stieg', ['ist gestiegen']],
  sterben: ['stirbt', 'starb', ['ist gestorben']],
  wachsen: ['wächst', 'wuchs', ['ist gewachsen']],
  fliehen: ['flieht', 'floh', ['ist geflohen']],
  fließen: ['fließt', 'floss', ['ist geflossen']],
  kriechen: ['kriecht', 'kroch', ['ist gekrochen']],
  sinken: ['sinkt', 'sank', ['ist gesunken']],
  reiten: ['reitet', 'ritt', ['ist geritten', 'hat geritten']],
  gelingen: ['gelingt', 'gelang', ['ist gelungen']],
  sitzen: ['sitzt', 'saß', ['ist gesessen', 'hat gesessen']],
  stehen: ['steht', 'stand', ['ist gestanden', 'hat gestanden']],
  liegen: ['liegt', 'lag', ['ist gelegen', 'hat gelegen']],
  werfen: ['wirft', 'warf', ['hat geworfen']],
  helfen: ['hilft', 'half', ['hat geholfen']],
  nehmen: ['nimmt', 'nahm', ['hat genommen']],
  geben: ['gibt', 'gab', ['hat gegeben']],
  sehen: ['sieht', 'sah', ['hat gesehen']],
  lesen: ['liest', 'las', ['hat gelesen']],
  essen: ['isst', 'aß', ['hat gegessen']],
  fressen: ['frisst', 'fraß', ['hat gefressen']],
  messen: ['misst', 'maß', ['hat gemessen']],
  vergessen: ['vergisst', 'vergaß', ['hat vergessen']],
  sprechen: ['spricht', 'sprach', ['hat gesprochen']],
  treffen: ['trifft', 'traf', ['hat getroffen']],
  brechen: ['bricht', 'brach', ['hat gebrochen']],
  stehlen: ['stiehlt', 'stahl', ['hat gestohlen']],
  trinken: ['trinkt', 'trank', ['hat getrunken']],
  singen: ['singt', 'sang', ['hat gesungen']],
  klingen: ['klingt', 'klang', ['hat geklungen']],
  stinken: ['stinkt', 'stank', ['hat gestunken']],
  finden: ['findet', 'fand', ['hat gefunden']],
  binden: ['bindet', 'band', ['hat gebunden']],
  beginnen: ['beginnt', 'begann', ['hat begonnen']],
  gewinnen: ['gewinnt', 'gewann', ['hat gewonnen']],
  schreiben: ['schreibt', 'schrieb', ['hat geschrieben']],
  schreien: ['schreit', 'schrie', ['hat geschrien']],
  scheinen: ['scheint', 'schien', ['hat geschienen']],
  schweigen: ['schweigt', 'schwieg', ['hat geschwiegen']],
  leihen: ['leiht', 'lieh', ['hat geliehen']],
  schlafen: ['schläft', 'schlief', ['hat geschlafen']],
  tragen: ['trägt', 'trug', ['hat getragen']],
  schlagen: ['schlägt', 'schlug', ['hat geschlagen']],
  graben: ['gräbt', 'grub', ['hat gegraben']],
  laden: ['lädt', 'lud', ['hat geladen']],
  waschen: ['wäscht', 'wusch', ['hat gewaschen']],
  blasen: ['bläst', 'blies', ['hat geblasen']],
  braten: ['brät', 'briet', ['hat gebraten']],
  raten: ['rät', 'riet', ['hat geraten']],
  halten: ['hält', 'hielt', ['hat gehalten']],
  lassen: ['lässt', 'ließ', ['hat gelassen']],
  fangen: ['fängt', 'fing', ['hat gefangen']],
  rufen: ['ruft', 'rief', ['hat gerufen']],
  heißen: ['heißt', 'hieß', ['hat geheißen']],
  ziehen: ['zieht', 'zog', ['hat gezogen']],
  biegen: ['biegt', 'bog', ['hat gebogen']],
  lügen: ['lügt', 'log', ['hat gelogen']],
  riechen: ['riecht', 'roch', ['hat gerochen']],
  frieren: ['friert', 'fror', ['hat gefroren']],
  verlieren: ['verliert', 'verlor', ['hat verloren']],
  schieben: ['schiebt', 'schob', ['hat geschoben']],
  schießen: ['schießt', 'schoss', ['hat geschossen']],
  schließen: ['schließt', 'schloss', ['hat geschlossen']],
  gießen: ['gießt', 'goss', ['hat gegossen']],
  greifen: ['greift', 'griff', ['hat gegriffen']],
  pfeifen: ['pfeift', 'pfiff', ['hat gepfiffen']],
  beißen: ['beißt', 'biss', ['hat gebissen']],
  reißen: ['reißt', 'riss', ['hat gerissen']],
  schneiden: ['schneidet', 'schnitt', ['hat geschnitten']],
  streiten: ['streitet', 'stritt', ['hat gestritten']],
  bitten: ['bittet', 'bat', ['hat gebeten']],
  denken: ['denkt', 'dachte', ['hat gedacht']],
  bringen: ['bringt', 'brachte', ['hat gebracht']],
  wissen: ['weiß', 'wusste', ['hat gewusst']],
  kennen: ['kennt', 'kannte', ['hat gekannt']],
  nennen: ['nennt', 'nannte', ['hat genannt']],
  brennen: ['brennt', 'brannte', ['hat gebrannt']],
  tun: ['tut', 'tat', ['hat getan']],
  dürfen: ['darf', 'durfte', ['hat gedurft']],
  können: ['kann', 'konnte', ['hat gekonnt']],
  müssen: ['muss', 'musste', ['hat gemusst']],
  wollen: ['will', 'wollte', ['hat gewollt']],
  sollen: ['soll', 'sollte', ['hat gesollt']],
  mögen: ['mag', 'mochte', ['hat gemocht']],
};

/** Articles of common primary-school nouns (Austrian usage), used only to check a pack. */
export const NOUN_ARTICLES: Record<string, Article> = Object.fromEntries(
  (
    [
      [
        'der',
        'Apfel Abend Anfang Arm Arzt Bach Ball Bär Bauch Baum Berg Bus Bruder Fisch Fluss Freund Frosch Frühling Fuchs Fuß Garten Hase Herbst Himmel Hund Igel Junge Käse Kasten Kopf Kuchen Lehrer Löffel Mond Monat Morgen Mund Name Regen Satz Schnee Schrank Schuh See Sessel Sommer Stern Stift Stuhl Tag Teller Tisch Topfen Vater Vogel Wald Wind Winter Zahn Zucker Zug',
      ],
      [
        'die',
        'Ärztin Biene Birne Blume Brücke Butter Erde Farbe Frau Freundin Gabel Hand Hose Insel Jacke Jause Kartoffel Katze Kirche Kuh Küche Lampe Lehrerin Marille Maus Milch Mutter Mütze Nacht Nase Nuss Polizei Schnecke Schule Schwester Semmel Sonne Stadt Straße Suppe Tasche Tomate Tür Uhr Wiese Woche Wolke Zahl Zeit',
      ],
      [
        'das',
        'Auge Auto Bein Bett Bild Brot Buch Dorf Ei Ende Fahrrad Feuer Fenster Geld Geschenk Glas Haar Haus Heft Hemd Herz Jahr Kind Kleid Land Lied Licht Mädchen Meer Messer Ohr Pferd Salz Schloss Schwein Spiel Tier Wasser Wetter Wort Zimmer',
      ],
    ] as [Article, string][]
  ).flatMap(([a, list]) => list.split(' ').map((w) => [w, a])),
);

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const isCap = (w: string) => w.charAt(0) !== w.charAt(0).toLowerCase();
const UMLAUT: Record<string, string> = { a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' };

/** The stem of a verb: spielen → spiel, wandern → wander. */
export const stem = (inf: string): string =>
  /[^e]en$/.test(inf) || /[eh]en$/.test(inf)
    ? inf.slice(0, -2)
    : inf.endsWith('n')
      ? inf.slice(0, -1)
      : inf;

/** Turns the material's forms into {tense: {person: [forms]}}; "future": true builds Zukunft. */
export function normaliseForms(inf: string, raw: Json): Forms {
  const out: Forms = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const t of TENSES) {
    const v = raw[t];
    if (v == null || v === false) continue;
    const per: Partial<Record<Person, string[]>> = {};
    if (t === 'future' && v === true) per.er = [`${WERDEN.er} ${inf}`];
    else if (typeof v === 'string' || Array.isArray(v)) per.er = ([] as string[]).concat(v);
    else if (typeof v === 'object')
      for (const p of PERSONS)
        if (v[p] === true && t === 'future') per[p] = [`${WERDEN[p]} ${inf}`];
        else if (v[p] != null) per[p] = ([] as string[]).concat(v[p]);
    // Austria: accept both helpers where the list says so (ist/hat gesessen).
    if (t === 'perfect' && IRREGULAR[inf] && per.er && IRREGULAR[inf][2].length > 1) {
      const known = IRREGULAR[inf][2];
      if (per.er.some((f) => known.includes(f))) per.er = [...new Set(per.er.concat(known))];
    }
    if (Object.keys(per).length) out[t] = per;
  }
  return out;
}

/** Wrong but tempting plurals: Fahrrads, Fahrrade, Fahrräde … */
export function wrongPlurals(word: string, plural: string, accept: string[] = []): string[] {
  const vowel = word.search(/[aouAOU](?!.*[aeiouäöü])/i);
  const uml = vowel >= 0 ? word.slice(0, vowel) + UMLAUT[word[vowel]] + word.slice(vowel + 1) : '';
  const base = word.endsWith('e') ? word.slice(0, -1) : word;
  const cands = [
    word + 's',
    base + 'e',
    base + 'en',
    word + 'n',
    word + 'er',
    word,
    uml && uml + 'e',
    uml && uml + 'er',
    uml,
  ];
  const no = new Set([plural, ...accept]);
  return [...new Set(cands)].filter((c) => c && !no.has(c));
}

/** Wrong but tempting verb forms for one tense and person. */
export function wrongForms(inf: string, forms: Forms, t: Tense, p: Person): string[] {
  const right = forms[t]?.[p] || [];
  const s = stem(inf);
  const out: string[] = [];
  const add = (x: string | undefined) => x && !right.includes(x) && out.push(x);
  // the same tense in other persons
  for (const q of PERSONS) if (q !== p) (forms[t]?.[q] || []).forEach(add);
  // other tenses in the same person
  for (const o of TENSES) if (o !== t) (forms[o]?.[p] || []).forEach(add);
  if (t === 'past') {
    add(s + 'te');
    add(s + (p === 'du' ? 'st' : 't'));
  }
  if (t === 'present') {
    add(s + (p === 'du' ? 'st' : p === 'ich' ? 'e' : 't'));
    add(inf);
  }
  if (t === 'perfect') {
    const [sein, haben] = AUX[p];
    for (const f of right) {
      const [aux, ...rest] = f.split(' ');
      add([aux === sein ? haben : sein, ...rest].join(' '));
    }
    add(`${AUX[p][1]} ge${s}t`);
    add(`${AUX[p][0]} ge${s}t`);
  }
  if (t === 'future') {
    for (const f of forms.perfect?.[p] || forms.perfect?.er || [])
      add(`${WERDEN[p]} ${f.split(' ').slice(1).join(' ')}`);
    add(`${WERDEN[p]} ge${s}t`);
  }
  return [...new Set(out)];
}

/** Wrong but tempting comparison forms: großer, am großesten … */
export function wrongComparison(adj: string, right: string, accept: string[] = []): string[] {
  const vowel = adj.search(/[aouAOU](?!.*[aeiouäöü])/i);
  const uml = vowel >= 0 ? adj.slice(0, vowel) + UMLAUT[adj[vowel]] + adj.slice(vowel + 1) : adj;
  const superl = right.startsWith('am ');
  const cands = superl
    ? [`am ${adj}sten`, `am ${adj}esten`, `am ${uml}sten`, `am ${uml}esten`, `am ${adj}ten`]
    : [`${adj}er`, `${uml}er`, `${adj}erer`, `mehr ${adj}`];
  const no = new Set([right, ...accept]);
  return [...new Set(cands)].filter((c) => !no.has(c));
}

/** The rule the child should learn when the capital letter goes wrong. */
export function capitalRule(kind: WordKind | undefined): string | null {
  if (kind === 'noun') return 'Nomen schreibt man groß.';
  if (kind === 'name') return 'Namen schreibt man groß.';
  if (kind === 'verb') return 'Verben schreibt man klein.';
  if (kind === 'adjective') return 'Adjektive schreibt man klein.';
  return null;
}

export interface WordDiagnosis {
  ok: boolean;
  /** null when the answer has no article to check */
  article: 'ok' | 'wrong' | 'missing' | null;
  word: 'ok' | 'capital' | 'wrong';
}

/** Says separately whether the article and the word were right (for "das Fahrrad"). */
export function diagnoseWord(input: string, correct: string, accept: string[] = []): WordDiagnosis {
  const tidy = (s: string) => String(s).normalize('NFC').replace(/\s+/g, ' ').trim();
  const split = (s: string): [string | null, string] => {
    const m = /^(der|die|das)\s+(.+)$/i.exec(tidy(s));
    return m ? [m[1], m[2]] : [null, tidy(s)];
  };
  const [ca, cw] = split(correct);
  const [ia, iw] = split(input);
  const words = [cw, ...accept.map((a) => split(a)[1])];
  const word = words.includes(iw)
    ? 'ok'
    : words.some((w) => w.toLowerCase() === iw.toLowerCase())
      ? 'capital'
      : 'wrong';
  const article =
    ca == null ? null : ia == null ? 'missing' : ia.toLowerCase() === ca ? 'ok' : 'wrong';
  return { ok: word === 'ok' && (article === null || article === 'ok'), article, word };
}

export interface WordInfo {
  kind?: WordKind;
  article?: Article;
  plural?: string;
  forms?: Forms;
  comparison?: [string, string];
}

/** One line for the parent: what the material practises beyond spelling. */
export function grammarSummary(words: WordInfo[]): string | null {
  if (!words.length) return null;
  const parts: string[] = [];
  const nouns = words.filter((w) => w.kind === 'noun');
  const withArt = nouns.filter((w) => w.article).length;
  if (withArt) parts.push(`Artikel (${withArt} Nomen)`);
  const plural = words.filter((w) => w.plural).length;
  if (plural) parts.push(`Mehrzahl (${plural})`);
  const tenses = TENSES.filter((t) => words.some((w) => w.forms?.[t]));
  if (tenses.length) {
    const verbs = words.filter((w) => Object.keys(w.forms || {}).length).length;
    const persons = PERSONS.filter((p) => words.some((w) => TENSES.some((t) => w.forms?.[t]?.[p])));
    parts.push(
      `${tenses.map((t) => TENSE_NAMES[t]).join(', ')} (${verbs} ${verbs === 1 ? 'Verb' : 'Verben'}), Person ${persons.map((p) => PERSON_LABELS[p]).join(', ')}`,
    );
  }
  const comp = words.filter((w) => w.comparison).length;
  if (comp) parts.push(`Steigerung (${comp} Adjektiv${comp === 1 ? '' : 'e'})`);
  const kinds = new Set(words.map((w) => w.kind).filter(Boolean));
  if (kinds.size > 1) parts.push('groß oder klein');
  return parts.length ? `Das Blatt übt: Rechtschreibung, ${parts.join(', ')}.` : null;
}

/** Infers the word kind when the material did not say it. */
export function inferKind(d: Json): WordKind | undefined {
  if (d.kind) return d.kind;
  if (d.article || d.plural) return 'noun';
  if (d.forms) return 'verb';
  if (d.comparison) return 'adjective';
  return undefined;
}

export { cap, isCap };
