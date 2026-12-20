/** Checks a compiled Pack before the app uses it. Catches broken or tampered files, in plain German. */
import { BANDS } from './bands.ts';
import { index, statement } from './engine.ts';
import type { Json, Pack } from './types.ts';

const MAX_PACK_BYTES = 5 * 1024 * 1024;
const UNIT_TYPES = ['fact', 'pair', 'set', 'order', 'visual', 'word', 'skill'];

export function validatePack(pack: Json, sizeBytes?: number): string[] {
  const errs: string[] = [];
  if (sizeBytes != null && sizeBytes > MAX_PACK_BYTES)
    errs.push(
      `Das Lernpaket ist ${(sizeBytes / 1048576).toFixed(1)} MB groß; erlaubt sind höchstens 5 MB. Nimm weniger oder kleinere Bilder.`,
    );
  if (!pack || typeof pack !== 'object') return errs.concat('Das ist kein Lernpaket.');
  if (pack.schema !== '1.0') return errs.concat(`Unbekannte Formatversion "${pack.schema}".`);
  for (const k of ['pack', 'learner', 'topics', 'units', 'images', 'relations', 'groups', 'pools'])
    if (pack[k] == null) errs.push(`Im Lernpaket fehlt "${k}".`);
  if (errs.length) return errs;
  if (!(pack.learner.band in BANDS)) errs.push(`Unbekannte Altersstufe "${pack.learner.band}".`);
  const p = pack as Pack;
  const idx = index(p),
    ids = new Set<string>();
  p.units.forEach((u) => {
    if (ids.has(u.id)) errs.push(`Die Einheit ${u.id} kommt zweimal vor.`);
    ids.add(u.id);
    if (!UNIT_TYPES.includes(u.type)) errs.push(`${u.id}: unbekannte Art "${u.type}".`);
    if (!p.topics.some((t) => t.id === u.topic))
      errs.push(`${u.id}: unbekanntes Thema "${u.topic}".`);
    if (u.origin === 'extracted' && !(u.source && u.source.sourceId) && u.type !== 'skill')
      errs.push(`${u.id}: keine Quelle angegeben.`);
    if (u.imageId && !idx.img[u.imageId]) errs.push(`${u.id}: das Bild ${u.imageId} fehlt.`);
    if (u.type === 'pair' && !idx.rel[u.data.relation]) errs.push(`${u.id}: unbekannte Tabelle.`);
    if (u.data.group && !idx.group[u.data.group]) errs.push(`${u.id}: unbekannte Gruppe.`);
    try {
      if (!statement(u, idx)) errs.push(`${u.id}: ohne Aussage.`);
    } catch {
      errs.push(`${u.id}: die Aussage lässt sich nicht bilden.`);
    }
    if (u.type === 'fact' && !u.data.q && !u.data.gap && !u.data.tf)
      errs.push(`${u.id}: ein Fakt ohne Frage.`);
  });
  p.images.forEach((img) => {
    if (img.kind === 'data' && !/^data:image\/(png|jpeg|webp|gif);base64,/.test(img.data || ''))
      errs.push(`Bild ${img.id}: nur PNG, JPEG, WebP und GIF sind erlaubt.`);
    if (img.kind === 'svg' && /<script|on\w+\s*=|javascript:|<foreignObject/i.test(img.svg || ''))
      errs.push(`Bild ${img.id}: enthält Programmcode und wird nicht angezeigt.`);
  });
  if (p.pack.private !== p.images.some((i) => i.origin === 'source-photo'))
    errs.push('Die Kennzeichnung „privat“ passt nicht zu den Bildern im Paket.');
  // Papieraufgaben: plain text only, with limits, so a pack cannot carry anything else.
  for (const t of Array.isArray(pack.topics) ? pack.topics : [])
    for (const x of Array.isArray(t?.paper) ? t.paper : [])
      if (
        !x ||
        typeof x.task !== 'string' ||
        typeof x.answer !== 'string' ||
        x.task.length > 400 ||
        x.answer.length > 600
      )
        errs.push(`Eine Papieraufgabe im Thema „${t.name}“ ist beschädigt.`);
  return errs;
}
