/**
 * Printed practice: the pack's Papieraufgaben (written from the material by the AI or the
 * Lern-Studio) and the file name that tells parents at a glance what a pack is.
 */
import type { Pack } from './types.ts';

/** question: answer in words; sentence: write sentences with given words; calc: word problem;
 *  explain: explain in your own words; draw: draw or label */
export const PAPER_KINDS = ['question', 'sentence', 'calc', 'explain', 'draw'] as const;
export type PaperKind = (typeof PAPER_KINDS)[number];

export interface PaperTask {
  id: string;
  kind: PaperKind;
  /** the task as printed for the child */
  task: string;
  /** model answer, printed only on the parent's answer sheet */
  answer: string;
  /** part of the material it comes from, e.g. "s1/p2" */
  source: string;
  /** Lernwörter to use (sentence tasks) */
  words?: string[];
  /** writing lines to leave on the sheet */
  lines: number;
}

const ASCII: Record<string, string> = {
  ä: 'ae',
  ö: 'oe',
  ü: 'ue',
  Ä: 'Ae',
  Ö: 'Oe',
  Ü: 'Ue',
  ß: 'ss',
};
const part = (s: string) =>
  s
    .replace(/[äöüÄÖÜß]/g, (c) => ASCII[c])
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

/**
 * KompassMe_<Fach>_<Titel>[_Test-JJJJ-MM-TT].lernpaket, e.g.
 * KompassMe_Sachunterricht_Weltreise_Test-2026-12-15.lernpaket
 */
export function packFileName(pack: Pack, examDate?: string | null): string {
  const h = pack.pack;
  const date = examDate ?? h.examDate;
  const bits = ['KompassMe', h.subject ? part(h.subject) : '', part(h.title) || part(h.id)];
  if (date) bits.push('Test-' + date);
  return bits.filter(Boolean).join('_') + '.lernpaket';
}
