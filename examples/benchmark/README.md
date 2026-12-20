# Benchmark material for the prompt kit (M4)

Three worksheets written and drawn by us (no school material), each in three forms:

| Sheet              | What it tests                                                        | Files                                                        |
| ------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------ |
| Der Igel           | Sachunterricht with text, a picture and exercises                    | `igel.pdf`, `igel.png`, `igel-foto.jpg`                      |
| Lernwörter Woche 8 | a handwritten list with articles, plurals, verb forms and comparison | `lernwoerter.pdf`, `lernwoerter.png`, `lernwoerter-foto.jpg` |
| Rechnen bis 100    | plus, minus, times tables and a word problem                         | `rechnen.pdf`, `rechnen.png`, `rechnen-foto.jpg`             |

`expected/*.quelle.json` is the pack we would expect; the tests make sure it passes every check.
`tools/make.mjs` draws the sheets again (`CHROME=/usr/bin/google-chrome node examples/benchmark/tools/make.mjs`).

Licence: CC BY 4.0 like all examples.
