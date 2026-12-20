# Project documents

The living versions of the plan and the runbook are kept as editable documents (private to the
project owner). This folder keeps milestone summaries and decisions that matter for the code.

| Document | What it is |
| --- | --- |
| Implementation plan | Scope, architecture, reusable building blocks, the three parts, pictures, design, open points |
| Execution runbook | Numbered steps per milestone (M0–M7), each with a check and a gate |

## Decisions recorded so far

- **Name:** KompassMe (trademark check before the public launch).
- **Repository:** public, code and own example content only; enforced by `npm run guard`.
- **Hosting:** GitHub Pages at `https://lr3git.github.io/KompassMe/`, plus an offline file for computers.
- **Interface language:** German in v1.
- **v1 scope:** five unit shapes, Lernwörter (strict spelling, listen and write), maths (generated
  tasks), several children per device, statistics on the device, backup file.
- **Privacy:** no accounts, no server, no tracking; content and progress stay on the device.

## Milestones

| Milestone | Status |
| --- | --- |
| M0 · Setup | done |
| M1 · Core v1 | done |
| M2 · Design prototype | done |
| M3 · App MVP | done (gate 2026-12-20); version 0.9.1 adds change log 15 and 17 (pack part) |
| M3b · Printable sheets | done, version 0.10.0 (change log 17, 18) |
| M4 · Prompt kit | done, version 0.11.1 (change log 19: benchmark with Claude; ChatGPT and Gemini in M7) |
| M5 · Lern-Studio | – |
| M6 · Extras | – |
| M7 · Pilot and v1.0 | – |

## M1 summary: the core (`packages/core`)

- **Format 1.0:** JSON Schemas for the Quelle (`schema/quelle-1.0.schema.json`, every field documented)
  and the Pack (`schema/pack-1.0.schema.json`); files of the older format 0.2 are upgraded.
- **Seven unit shapes:** fact, pair, set, order, picture, plus **Lernwort** (strict spelling: pick the
  right spelling, missing letters, listen and write) and **maths** (`skill`: plus, minus, times tables,
  division with or without remainder, rounding, place value; new numbers every time, with a worked
  solution after a mistake).
- **Compiler and validator** with messages in German that name the unit and the fix, and a
  **repair prompt** to paste back into an AI chat.
- **Tolerant reader** for text pasted from a chat (code blocks, typographic quotes, trailing commas,
  missing brackets).
- **Planner:** spacing, test modes, topic rotation; Lernwörter introduced within three days; maths
  practised every day.
- **Progress:** unit states, an answer log, readiness per topic, a forecast and trouble spots.
- **Quality checks:** question check (40 rounds per level), answer leaks, word overlap with the
  material, coverage, second reading.
- **CLI:** `kompassme new` and `kompassme build` (identical output when run twice).
- **Tests:** 150 automated tests, including 30 broken files, 20 messy chat answers, 1,000 generated
  tasks per maths type and golden packs for all examples.
- **Private check:** the Weltreise pack (kept outside the repository) compiles and passes every
  check; topic rotation starts 57–63% of each topic's key units after eight of ten days.
