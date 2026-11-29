/** Upgrades older files to schema 1.0. */
import { LEGACY_BANDS } from './bands.ts';
import type { Json, Pack } from './types.ts';

/** Quelle files of schema 0.2 had no "schema" field; only the age band names changed. */
export function migrateQuelle(src: Json): Json {
  if (!src || typeof src !== 'object') return src;
  const out = structuredClone(src);
  if (out.schema === '1.0') return out;
  out.schema = '1.0';
  if (out.learner && LEGACY_BANDS[out.learner.band])
    out.learner.band = LEGACY_BANDS[out.learner.band];
  return out;
}

/** Packs of schema 0.2 become 1.0: new age bands, privacy flag and a meta block. */
export function migratePack(pack: Json): Pack {
  if (pack.schema === '1.0') return pack as Pack;
  if (pack.schema !== '0.2') throw new Error(`Unbekannte Formatversion "${pack.schema}".`);
  const out = structuredClone(pack);
  out.schema = '1.0';
  if (LEGACY_BANDS[out.learner.band]) out.learner.band = LEGACY_BANDS[out.learner.band];
  out.pack.private = (out.images || []).some((i: Json) => i.origin === 'source-photo');
  out.pack.meta = out.pack.meta || { madeWith: 'lerntrainer-0.2', checked: false };
  return out as Pack;
}
