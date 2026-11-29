# KompassMe

[![CI](https://github.com/lr3git/KompassMe/actions/workflows/ci.yml/badge.svg)](https://github.com/lr3git/KompassMe/actions/workflows/ci.yml)

**A free learning app for children that turns school material into short daily practice sessions.**
Quizzes, Lernwörter (spelling) and maths practice, with a plan that leads up to the test date.

> Kostenlose Lern-App für Kinder: macht aus Schulstoff tägliche Übungen, Quiz, Lernwörter- und
> Mathe-Training. Alles bleibt auf dem Gerät.

Status: **in development** – the core is done (milestone M1); the app comes in milestone M3.

## Privacy promise

- Everything stays on the device: content files and learning progress never leave it.
- No accounts, no tracking, no analytics, no advertising, no AI inside the children's app.
- This repository contains only code and our own example content – never real school material,
  photos or anything about a child. An automatic check (`npm run guard`) enforces this.

## How it fits together

| Part                | What it does                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `apps/reader`       | The KompassMe app children use (static website, works offline)                               |
| `apps/studio`       | Lern-Studio: a Claude artifact that turns photos of school material into a checked Lernpaket |
| `prompts`           | Prompt kit: make a Lernpaket with any AI chat                                                |
| `packages/core`     | Shared core: format, compiler, checks, question engine, planner, progress                    |
| `packages/ui`       | Design tokens, components and interface words                                                |
| `packages/pictures` | Picture catalog with origin and licence for every picture                                    |
| `examples`          | Example packs with our own content; also the golden tests                                    |
| `cli`               | Build Lernpakete from a folder on a computer                                                 |

## Development

Requires Node.js 22.18 or newer.

```sh
npm install
npm run check     # lint, typecheck, unit tests, content guard, build
npm run serve     # serve the built app on http://localhost:4173
npm run e2e       # end-to-end tests (needs: npx playwright install)

# Build a Lernpaket from a folder with quelle.json (and pictures):
node cli/src/main.ts build examples/sonnensystem --out /tmp/out
```

The content format is described in `packages/core/schema/` (JSON Schema, every field documented);
`examples/` has one small pack for every kind of unit.

## Licences

- Code: MIT (see `LICENSE`).
- Example content in `examples/`: CC BY 4.0 (see `examples/LICENSE`).
- Pictures: each picture's licence is listed in `packages/pictures/index.json`.
