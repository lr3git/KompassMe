# Drawing the catalog

`node packages/pictures/tools/draw.mjs` writes every picture in `svg/` and the index `index.json`.
All pictures are drawn in code in one style (simple shapes, 2 px outlines, the app's colours), from
facts and official descriptions; none is traced from a schoolbook.

`austria-outline.json` is the outline of Austria, simplified from Natural Earth (public domain) via
the `world-atlas` package; see `austria-outline.md`.
