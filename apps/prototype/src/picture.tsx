import type { Pack } from '../../../packages/core/src/index.ts';

/**
 * Shows a picture from a pack. The prototype only uses our own example drawings; the real app
 * (M3) cleans every SVG before showing it.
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
  if (img.kind === 'data')
    return <img src={img.data} alt={img.alt} style={{ width: size, height: 'auto' }} />;
  if (img.kind === 'svg')
    return (
      <span
        class="pic"
        role="img"
        aria-label={img.alt}
        style={{ width: size }}
        dangerouslySetInnerHTML={{ __html: img.svg || '' }}
      />
    );
  return null;
}
