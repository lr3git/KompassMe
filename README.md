<p align="center">
  <img src="docs/media/banner.svg" alt="KompassMe – aus Schulstoff wird tägliches Üben" width="100%">
</p>

<p align="center">
  <a href="https://lr3git.github.io/KompassMe/"><b>▶&nbsp;App&nbsp;öffnen</b></a>
  &nbsp;·&nbsp;
  <a href="#so-funktionierts">So funktioniert's</a>
  &nbsp;·&nbsp;
  <a href="#ein-lernpaket-machen">Lernpaket machen</a>
  &nbsp;·&nbsp;
  <a href="#für-entwicklerinnen-und-entwickler">Für Entwickler</a>
  &nbsp;·&nbsp;
  <a href="#in-english">English</a>
</p>

<p align="center">
  <a href="https://github.com/lr3git/KompassMe/actions/workflows/ci.yml"><img src="https://github.com/lr3git/KompassMe/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/Lizenz-MIT-1F6F7F" alt="Lizenz: MIT">
  <img src="https://img.shields.io/badge/Werbung-keine-1F6F7F" alt="Keine Werbung">
  <img src="https://img.shields.io/badge/Tracking-keins-1F6F7F" alt="Kein Tracking">
  <img src="https://img.shields.io/badge/offline-ja-1F6F7F" alt="Funktioniert offline">
</p>

**KompassMe** ist eine kostenlose Lern-App für Schulkinder ab 6 Jahren. Eltern machen aus dem
Schulstoff – Arbeitsblätter, Buchseiten, Lernwörter, Rechnen – ein **Lernpaket**. Das Kind übt
damit jeden Tag ein paar Minuten, und die App plant den Weg bis zum Testtermin.

<p align="center">
  <img src="docs/media/runde.gif" alt="Eine Übungsrunde: Fragen zum Sonnensystem, Rückmeldung, dann die Lernkarte" width="760">
</p>

## Was das Kind sieht

<table>
  <tr>
    <td width="50%"><img src="docs/media/lernen.png" alt="Startseite mit der Runde für heute und dem Regal"></td>
    <td width="50%"><img src="docs/media/weg.png" alt="Meine Karte: ein Weg mit Steinen bis zum Test"></td>
  </tr>
  <tr>
    <td><b>Heute</b> – eine kurze Runde, passend zum Alter. Das Lernfeuer zählt die Übungstage.</td>
    <td><b>Meine Karte</b> – jede sichere Karte ist ein Schritt. Steine zeigen, wo es noch hakt; antippen und wegräumen.</td>
  </tr>
  <tr>
    <td><img src="docs/media/lernwort.png" alt="Lernwörter: Welcher Artikel passt?"></td>
    <td>
      <b>Lernwörter richtig</b> – Artikel, groß oder klein, Mehrzahl, Vergangenheit, Steigerung.
      Genau das, was im Schulmaterial steht.<br><br>
      Fragen werden mit der Zeit schwerer: erst auswählen, dann ergänzen, dann selbst schreiben.
      Was schwierig war, kommt bald wieder; was sitzt, kommt seltener.
    </td>
  </tr>
</table>

## Was die Eltern sehen

<table>
  <tr>
    <td width="50%"><img src="docs/media/eltern.png" alt="Für Eltern: Fortschritt, Stolpersteine und Lernkalender"></td>
    <td width="50%"><img src="docs/media/drucken.png" alt="Arbeitsblätter zum Ausdrucken mit Vorschau"></td>
  </tr>
  <tr>
    <td><b>Fortschritt</b> – wie viel schon sitzt, ob es bis zum Test reicht, und die <i>Stolpersteine</i>: welche Wörter oder Aufgaben oft falsch sind, und wie.</td>
    <td><b>Zum Ausdrucken</b> – weniger Bildschirm: die heutige Runde, die Stolpersteine, Abschreiben, Lückenwörter oder ein Probetest auf Papier. Mit Lösungsblatt, wenn gewünscht.</td>
  </tr>
</table>

Der Elternbereich ist mit einer kleinen Sperre geschützt. Mehrere Kinder pro Gerät, jedes mit
eigenem Tier-Avatar und eigenem Fortschritt. Eine **Familien-Sicherung** (eine Datei) nimmt alles
auf ein anderes Gerät mit.

## So funktioniert's

```mermaid
flowchart LR
  A["📄 Schulmaterial<br/>Fotos oder PDF"] --> B["🤖 KI-Chat<br/>mit der KompassMe-Anleitung"]
  B --> C["📦 Lernpaket<br/>eine Datei"]
  C --> D["✅ KompassMe prüft<br/>und zeigt alle Karten"]
  D --> E["🧒 Tägliche Runden<br/>bis zum Test"]
  D --> F["🖨️ Arbeitsblätter<br/>zum Ausdrucken"]
```

1. **Lernpaket machen** – mit dem KI-Chat, den du schon nutzt (siehe unten).
2. **In die App laden** – KompassMe prüft das Paket, zeigt jede Karte zum Durchsehen und fragt,
   welches Kind damit lernt und wann der Test ist.
3. **Üben** – jeden Tag eine Runde. Neue Karten, Wiederholungen und Rechenaufgaben werden
   automatisch gemischt; vor dem Test kommt ein Probetest.

## Ein Lernpaket machen

<img src="docs/media/anleitung.png" alt="Die Anleitung für den KI-Chat in der App" width="48%" align="right">

In der App unter **Für Eltern → Lernpakete → Lernpaket hinzufügen → Anleitung für den KI-Chat**:

- auswählen, was im Material steht (Wissen, Lernwörter, Rechnen oder gemischt), Alter und Fach,
- die fertige Anleitung kopieren und mit den Fotos in einen neuen Chat geben
  (ChatGPT, Gemini, Claude, Copilot …),
- die Antwort zurück in die App kopieren – fertig.

Wer öfter Pakete macht, richtet sich einmal einen **KompassMe-Helfer** ein (ein gespeicherter
Assistent mit den Anweisungen). Alle Anleitungen liegen auch als Text in [`prompts/`](prompts/),
mit einer [Kurzanleitung für Eltern](prompts/anleitung-eltern.de.md).

Bitte vor dem Fotografieren Namen und Gesichter abdecken. Die Fotos werden nur für den Chat
gebraucht und danach gelöscht; in KompassMe kommt nur das fertige Lernpaket.

<br clear="right">

## Versprechen zur Privatsphäre

> [!NOTE]
>
> - **Alles bleibt auf dem Gerät.** Lernpakete und Fortschritt verlassen es nie.
> - **Kein Konto, keine Werbung, kein Tracking, keine Statistik-Dienste.**
> - **Keine KI in der Kinder-App.** Die KI hilft nur den Eltern beim Erstellen des Lernpakets –
>   außerhalb der App, im eigenen Chat.
> - **Dieses Repository enthält nur Code und eigene Beispielinhalte** – nie echtes Schulmaterial,
>   Fotos oder etwas über ein Kind. Ein automatischer Check (`npm run guard`) sorgt dafür.

## Stand

Version **0.11** – die App, das Drucken und die Anleitungen für den KI-Chat sind fertig und
getestet. Als Nächstes kommt das **Lern-Studio** (M5): ein privates Claude-Werkzeug, das aus Fotos
direkt ein geprüftes Lernpaket macht. Danach Extras (M6) und ein Pilot mit Familien (M7).
Details: [`docs/README.md`](docs/README.md).

---

## Für Entwicklerinnen und Entwickler

KompassMe ist eine statische Web-App (Preact, offline-fähig) auf GitHub Pages. Der Kern ist
reines TypeScript ohne Abhängigkeiten und läuft gleich im Browser, in Node und im Lern-Studio.

```mermaid
flowchart LR
  P["prompts/ · apps/studio · cli<br/>Lerninhalt erstellen"] --> Q["quelle.json<br/>lesbarer Lerninhalt"]
  Q --> K["packages/core<br/>Compiler + Prüfungen"]
  K --> L[".lernpaket<br/>geprüft, eine Datei"]
  L --> R["apps/reader<br/>die App"]
  E["packages/core<br/>Engine · Planer · Drucken"] --> R
  U["packages/ui · packages/pictures<br/>Bausteine, Texte, Bilder"] --> R
```

| Ordner              | Inhalt                                                                       |
| ------------------- | ---------------------------------------------------------------------------- |
| `apps/reader`       | Die App für Kinder und Eltern (statische Website, offline)                   |
| `apps/studio`       | Lern-Studio: macht aus Fotos ein geprüftes Lernpaket (kommt in M5)           |
| `prompts`           | Anleitungen für jeden KI-Chat – erzeugt aus dem Kern (`npm run prompts`)     |
| `packages/core`     | Format, Compiler, Prüfungen, Frage-Engine, Planer, Fortschritt, Drucken      |
| `packages/ui`       | Design-Tokens, Bausteine und alle Texte der Oberfläche                       |
| `packages/pictures` | Bilderkatalog mit Herkunft und Lizenz für jedes Bild                         |
| `examples`          | Beispielpakete mit eigenen Inhalten; dazu Golden-Tests und Benchmark-Blätter |
| `cli`               | Lernpakete auf dem Computer aus einem Ordner bauen                           |
| `docs`              | Meilensteine, Benchmark, Bilder für diese Seite                              |

### Befehle

Benötigt Node.js 22.18 oder neuer.

```sh
npm install
npm run check          # Lint, Typen, Unit-Tests, Inhalts-Check, Anleitungen, Build
npm run serve          # die gebaute App auf http://localhost:4173
npm run e2e            # End-to-End-Tests (vorher: npx playwright install)
npm run prompts        # Anleitungen in prompts/ neu erzeugen
npm run golden:update  # Golden-Dateien der Beispielpakete neu erzeugen

# Ein Lernpaket aus einem Ordner mit quelle.json (und Bildern) bauen:
node cli/src/main.ts build examples/sonnensystem --out /tmp/out

# Bilder und GIF für diese Seite neu machen (nach npm run build; braucht Chrome und ffmpeg):
node scripts/readme-media.mjs
```

Das Format ist in [`packages/core/schema/`](packages/core/schema/) beschrieben (JSON Schema, jedes
Feld dokumentiert); [`examples/`](examples/) hat für jede Art von Karte ein kleines Paket.

### Tests

- Unit-Tests mit `node:test` für Kern, CLI und App-Logik; Golden-Tests für jedes Beispielpaket.
- End-to-End-Tests mit Playwright auf iPad-Größe und Desktop: Einrichten, Runden, Lernkarte,
  Drucken, Sicherung, Anleitung.
- Der **Inhalts-Check** (`npm run guard`) lässt nur erlaubte Ordner und Dateitypen ins Repository
  und weist Fotos aus Schulmaterial und als privat markierte Pakete zurück.
- Der [Benchmark](docs/benchmark-m4.md) prüft die Anleitungen mit echten KI-Chats an drei eigenen
  Übungsblättern.

### Lizenzen

- Code: MIT (siehe [`LICENSE`](LICENSE)).
- Beispielinhalte in `examples/`: CC BY 4.0 (siehe [`examples/LICENSE`](examples/LICENSE)).
- Bilder: die Lizenz jedes Bildes steht in `packages/pictures/index.json`.
- Schriften: Atkinson Hyperlegible und Caveat (Benchmark-Blätter), beide SIL Open Font License.

---

## In English

**KompassMe** is a free learning app for school children from age 6. Parents turn school material –
worksheets, book pages, spelling words, maths – into a **Lernpaket** (learning pack) with any AI
chat they already use, following a ready-made prompt. The child practises a few minutes a day; the
app plans the way to the test date, brings back what was hard, and shows progress as a path with
rocks where mistakes pile up. Parents see what sits and what doesn't, and can print worksheets
for screen-free practice.

Everything stays on the device: no accounts, no ads, no tracking, and no AI inside the children's
app. The interface is in German (the first users are in Austria).
[**Open the app**](https://lr3git.github.io/KompassMe/) · the developer section above has the
architecture, commands and licences (MIT for the code, CC BY 4.0 for the example content).
