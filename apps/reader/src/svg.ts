/** An SVG as an image source; adds the SVG namespace that images need and inline SVG does not. */
export const svgSrc = (svg: string) =>
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    /<svg[^>]*\sxmlns=/.test(svg)
      ? svg
      : svg.replace(/<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"'),
  );
