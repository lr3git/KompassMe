/** Data types of the KompassMe content format, schema 1.0. JSON-shaped on purpose. */

export type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any

export type BandId = '6-7' | '8-9' | '10-11' | '12-14' | '15+';
export interface Band {
  /** new units per session */
  cap: number;
  /** minimum reviews offered */
  review: number;
  /** target number of questions per session */
  session: number;
  /** highest question level */
  maxLevel: number;
  /** maths tasks per skill unit and session */
  skillTasks: number;
}

export type UnitType = 'fact' | 'pair' | 'set' | 'order' | 'visual' | 'word' | 'skill';
export type Origin = 'extracted' | 'parent' | 'bonus-web';
export type PictureOrigin = 'own' | 'licensed' | 'source-photo' | 'catalog';

export interface SourceRef {
  sourceId: string;
  part?: string;
  where?: string;
}

export interface Unit {
  id: string;
  topic: string;
  type: UnitType;
  statement: string | null;
  more: string | null;
  data: Json;
  importance: 'key' | 'supporting';
  scope: 'core' | 'bonus';
  origin: Origin;
  source: SourceRef | null;
  imageId: string | null;
  emoji: string | null;
}

export interface Picture {
  id: string;
  /** svg: inline markup; data: data URI; catalog: reference into the picture catalog */
  kind: 'svg' | 'data' | 'catalog';
  origin: PictureOrigin;
  alt: string;
  file?: string;
  svg?: string;
  data?: string;
  ref?: string;
  sourceId?: string;
  licence?: string;
}

export interface Topic {
  id: string;
  name: string;
  hint?: string;
  color?: string;
  /** Papieraufgaben for printed sheets */
  paper?: import('./paper.ts').PaperTask[];
}

export interface PackHeader {
  id: string;
  title: string;
  subtitle: string;
  language: string;
  locale: string;
  created: string;
  examDate: string | null;
  /** school subject, e.g. Sachunterricht, Deutsch, Mathematik (may be empty) */
  subject?: string;
  icon: string;
  startTitle?: string;
  /** true when the pack contains pictures cut from the material: family use only */
  private: boolean;
  settings: { spelling: 'lenient' | 'strict'; bonusDefault: boolean; bonusMaxShare: number };
  meta: { madeWith: string; checked: boolean; promptVersion?: string };
}

export interface Pack {
  schema: '1.0';
  pack: PackHeader;
  learner: { band: BandId; grade: string; country: string; readingLevel: string; needs: string[] };
  sources: Json[];
  topics: Topic[];
  pools: Record<string, string[]>;
  relations: Json[];
  groups: Json[];
  units: Unit[];
  images: Picture[];
  mockExam: { title: string; count: number };
  report: { leftOut: Json[]; flagged: Json[]; sourceNotes: string[] };
}

/** A question generated from a unit. */
export interface Question {
  unitId: string;
  level: number;
  format: 'mc' | 'tf' | 'type' | 'multi' | 'order' | 'number';
  prompt: string;
  correct: Json;
  options?: { v: string; imageId?: string }[];
  accept?: string[];
  confusables?: string[];
  showHint?: boolean;
  hint?: { first: string; letters: number } | null;
  explain?: string | null;
  visual?: { imageId?: string; emoji?: string } | null;
  /** strict spelling: exact letters and capitals */
  strict?: boolean;
  /** text to read aloud before answering (listen and write) */
  speak?: string;
  /** maths: worked solution shown after a wrong answer */
  solution?: string[];
  /** word shown with gaps (missing letters) */
  masked?: string;
  /** big text shown above the answer, e.g. "___ Fahrrad" or "er/sie/es ___" */
  display?: string;
  /** Lernwörter: the rule to show after a capital-letter mistake */
  rule?: string | null;
  /** Lernwörter: which part is practised (spelling, article, case, plural, form, aux, comparison) */
  skill?: string;
  imgOpts?: boolean;
  two?: boolean;
  gap?: boolean;
  list?: string[];
}
