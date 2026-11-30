import type { Pack } from '../../../packages/core/src/index.ts';
import { avatarName, avatarSvg } from './avatars.ts';
import CATALOG from '../../../packages/pictures/svgs.generated.ts';

/**
 * Shows a picture from a pack. SVG pictures are shown as images, never inserted as markup,
 * so nothing inside a pack file can run in the app.
 */
export function Picture({
  pack,
  id,
  size = 160,
}: {
  pack: Pack;
  id: string | null | undefined;
  size?: number;
}) {
  const img = id ? pack.images.find((i) => i.id === id) : null;
  if (!img) return null;
  const src =
    img.kind === 'data'
      ? img.data
      : img.kind === 'svg' && img.svg
        ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(img.svg)
        : img.kind === 'catalog' && img.ref && CATALOG[img.ref]
          ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(CATALOG[img.ref])
          : null;
  if (!src) return null;
  return <img class="pic" src={src} alt={img.alt} style={{ width: size, height: 'auto' }} />;
}

/** A child's avatar: an animal on a coloured circle. */
export function Avatar({
  avatar,
  color,
  size = 56,
  label,
}: {
  avatar: string;
  color: string;
  size?: number;
  label?: string;
}) {
  return (
    <span
      class="avatar"
      style={{ background: color, width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      <img
        src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatarSvg(avatar))}
        alt=""
        width={size}
        height={size}
      />
      <span class="sr-only">{avatarName(avatar)}</span>
    </span>
  );
}
