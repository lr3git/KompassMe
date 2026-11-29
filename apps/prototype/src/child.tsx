/** Child screens: who's learning, shelf, session, done, map. */
import { useMemo, useState } from 'preact/hooks';
import {
  answerText,
  buildSession,
  check,
  daysBetween,
  genQuestion,
  letterDiff,
  peek,
  rng,
  statement,
  type Question,
  type Step,
} from '../../../packages/core/src/index.ts';
import {
  AnswerTile,
  Button,
  Card,
  Chip,
  Icon,
  NumberPad,
  ProgressBar,
  ProgressRing,
  StarRow,
  UmlautRow,
  de,
} from '../../../packages/ui/src/index.ts';
import { CHILDREN, SHELF, TODAY, type Child, type ShelfPack } from './data.ts';
import { Picture } from './picture.tsx';
import { speak } from './speak.ts';

export type ChildNav =
  | { s: 'who' }
  | { s: 'home' }
  | { s: 'session'; pack: number }
  | { s: 'done'; pack: number; answered: number; right: number }
  | { s: 'map'; pack: number };

export function Who({ go }: { go: (n: ChildNav, child?: Child) => void }) {
  return (
    <main class="screen center">
      <h1 class="title">{de.whoLearns}</h1>
      <div class="who">
        {CHILDREN.map((c) => (
          <button type="button" class="who__tile" key={c.id} onClick={() => go({ s: 'home' }, c)}>
            <span class="avatar avatar--big" style={{ background: c.color }}>
              {c.name[0]}
            </span>
            <span class="who__name">{c.name}</span>
          </button>
        ))}
      </div>
    </main>
  );
}

const solidShare = (child: Child, sp: ShelfPack) => {
  const p = child.progress[sp.pack.pack.id];
  const core = sp.pack.units.filter((u) => u.scope === 'core');
  return core.filter((u) => peek(p, u.id).st === 'solid').length / Math.max(1, core.length);
};

export function Home({
  child,
  go,
  openParent,
}: {
  child: Child;
  go: (n: ChildNav) => void;
  openParent: () => void;
}) {
  const today = SHELF[0];
  const left = today.testDate ? daysBetween(TODAY, today.testDate) : null;
  return (
    <main class="screen">
      <header class="row between">
        <div class="row gap16">
          <button
            type="button"
            class="avatar"
            style={{ background: child.color }}
            aria-label="Kind wechseln"
            onClick={() => go({ s: 'who' })}
          >
            {child.name[0]}
          </button>
          <div>
            <h1 class="title">Hallo {child.name}!</h1>
            <p class="muted">Schön, dass du da bist.</p>
          </div>
        </div>
        <div class="row gap12">
          <span class="pill">
            <Icon name="flame" style={{ color: 'var(--flame)' }} />
            {de.flame(child.flame)}
          </span>
          <button type="button" class="k-iconbtn" aria-label={de.parentArea} onClick={openParent}>
            <Icon name="lock" />
          </button>
        </div>
      </header>

      <section class="k-card hero">
        <div class="stack gap10">
          <span class="eyebrow">{de.today.toUpperCase()}</span>
          <h2 class="hero__title">{today.pack.pack.title}</h2>
          <p class="muted">
            {left != null ? de.testIn(left) + ' · ' : ''}
            {de.minutes(10)}
          </p>
          <div class="row gap8 wrap">
            {today.pack.topics.map((t) => (
              <Chip key={t.id}>{t.name}</Chip>
            ))}
          </div>
          <div>
            <Button big icon="play" onClick={() => go({ s: 'session', pack: 0 })}>
              {de.start}
            </Button>
          </div>
        </div>
        <img class="hero__art" src={compassSrc} alt="" />
      </section>

      <h2 class="section-title">{de.myShelf}</h2>
      <div class="shelf">
        {SHELF.slice(1).map((sp, i) => {
          const share = solidShare(child, sp);
          return (
            <button
              type="button"
              class="k-card shelf__card"
              key={sp.pack.pack.id}
              onClick={() => go({ s: 'session', pack: i + 1 })}
            >
              <span class="shelf__icon" style={{ background: sp.tint, color: sp.ink }}>
                <Icon name={sp.icon} size={28} />
              </span>
              <span class="stack grow">
                <strong class="shelf__name">{sp.pack.pack.title}</strong>
                <span class="muted small">
                  {sp.testDate ? de.testIn(daysBetween(TODAY, sp.testDate)) : sp.note}
                </span>
              </span>
              <ProgressRing value={share} label={share > 0.95 ? 'Alles entdeckt' : 'Fortschritt'} />
            </button>
          );
        })}
      </div>

      <nav class="tabs" aria-label="Hauptmenü">
        <button type="button" class="tab is-on">
          {de.today}
        </button>
        <button type="button" class="tab" onClick={() => go({ s: 'map', pack: 0 })}>
          {de.myMap}
        </button>
        <button type="button" class="tab" onClick={() => go({ s: 'session', pack: 3 })}>
          {de.practice}
        </button>
      </nav>
    </main>
  );
}

const compassSrc =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 210"><circle cx="105" cy="105" r="92" fill="#E4F0F2" stroke="#1F6F7F" stroke-width="4"/><circle cx="105" cy="105" r="70" fill="none" stroke="#1F6F7F" stroke-width="2" stroke-dasharray="4 8"/><path d="M105 35 L120 105 L105 175 L90 105 Z" fill="#fff" stroke="#1F6F7F" stroke-width="3"/><path d="M105 35 L120 105 L90 105 Z" fill="#C2571A"/><circle cx="105" cy="105" r="7" fill="#22313F"/><text x="105" y="28" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#22313F">N</text></svg>',
  );

// ---------------------------------------------------------------- session

const MAX_STEPS = 12;

export function Session({
  packNo,
  child,
  go,
}: {
  packNo: number;
  child: Child;
  go: (n: ChildNav) => void;
}) {
  const sp = SHELF[packNo];
  const steps = useMemo(() => {
    const p = structuredClone(child.progress[sp.pack.pack.id]);
    const s = buildSession(p, sp.idx, TODAY, rng(Date.now() % 1000)).steps;
    // The prototype keeps sessions short and always shows at least one new card.
    return s.slice(0, MAX_STEPS);
  }, [packNo]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState({ answered: 0, right: 0 });
  const step = steps[i];
  const next = (ok?: boolean) => {
    if (ok != null) setScore((s) => ({ answered: s.answered + 1, right: s.right + (ok ? 1 : 0) }));
    if (i + 1 >= steps.length)
      go({
        s: 'done',
        pack: packNo,
        answered: score.answered + (ok != null ? 1 : 0),
        right: score.right + (ok ? 1 : 0),
      });
    else setI(i + 1);
  };
  if (!step) return null;
  return (
    <main class="screen">
      <div class="row gap16">
        <button
          type="button"
          class="k-iconbtn"
          aria-label={de.pause}
          onClick={() => go({ s: 'home' })}
        >
          <Icon name="close" />
        </button>
        <div class="grow stack gap6">
          <ProgressBar value={i / steps.length} label="Fortschritt" />
          <span class="muted small">
            {step.kind === 'short'
              ? 'Neue Karte'
              : `Frage ${steps.slice(0, i + 1).filter((s) => s.kind === 'q').length} von ${steps.filter((s) => s.kind === 'q').length}`}
          </span>
        </div>
      </div>
      {step.kind === 'short' ? (
        <NewCard key={i} sp={sp} step={step} onDone={() => next()} />
      ) : (
        <QuestionView key={i} sp={sp} step={step} child={child} onDone={next} />
      )}
    </main>
  );
}

function NewCard({ sp, step, onDone }: { sp: ShelfPack; step: Step; onDone: () => void }) {
  const u = sp.idx.byId[step.id];
  const text =
    u.type === 'word'
      ? `Neues Lernwort: ${u.data.word}`
      : statement(u, sp.idx) + (u.more ? ' ' + u.more : '');
  return (
    <section class="k-card newcard">
      <Chip tone="good">{de.newCard}</Chip>
      <div class="row gap24 center-y">
        <Picture pack={sp.pack} id={u.imageId} size={180} />
        <div class="stack gap12 grow">
          {u.type === 'word' ? (
            <p class="bigword">{u.data.word}</p>
          ) : (
            <p class="newcard__text">{text}</p>
          )}
          {u.type === 'word' && u.data.sentence && <p class="muted">{u.data.sentence}</p>}
          <div class="row gap12">
            <Button
              variant="secondary"
              icon="speaker"
              onClick={() =>
                speak(u.type === 'word' ? `${u.data.word}. ${u.data.sentence ?? ''}` : text)
              }
            >
              {de.readAloud}
            </Button>
          </div>
        </div>
      </div>
      <div class="row end">
        <Button big onClick={onDone}>
          {de.gotIt}
        </Button>
      </div>
    </section>
  );
}

const praise = () => de.right[Math.floor(Math.random() * de.right.length)];

function QuestionView({
  sp,
  step,
  child,
  onDone,
}: {
  sp: ShelfPack;
  step: Step;
  child: Child;
  onDone: (ok: boolean) => void;
}) {
  const u = sp.idx.byId[step.id];
  const q: Question = useMemo(() => {
    const lvl = step.level ?? peek(child.progress[sp.pack.pack.id], u.id).lvl;
    return genQuestion(u, lvl, sp.idx, rng(Math.floor(Math.random() * 1e6)));
  }, [step]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [hint, setHint] = useState(false);
  const [result, setResult] = useState<null | { ok: boolean; near?: boolean }>(null);
  const lenient = sp.pack.pack.settings.spelling !== 'strict';
  const submit = (input: unknown) => setResult(check(q, input, lenient));
  const opts = q.options || [];

  let body;
  if (q.format === 'mc' || q.format === 'tf') {
    body = (
      <div class={`tiles ${q.imgOpts ? 'tiles--pics' : ''}`}>
        {opts.map((o) => {
          const state = !result
            ? 'idle'
            : o.v === q.correct
              ? 'right'
              : chosen[0] === o.v
                ? 'wrong'
                : 'dim';
          return (
            <AnswerTile
              key={o.v}
              state={state}
              picture={o.imageId ? <Picture pack={sp.pack} id={o.imageId} size={110} /> : undefined}
              disabled={!!result}
              onClick={() => {
                setChosen([o.v]);
                submit(o.v);
              }}
            >
              {q.imgOpts ? <span class="sr-only">{o.v}</span> : o.v}
            </AnswerTile>
          );
        })}
      </div>
    );
  } else if (q.format === 'multi') {
    body = (
      <>
        <div class="tiles">
          {opts.map((o) => {
            const on = chosen.includes(o.v);
            const state = !result
              ? on
                ? 'chosen'
                : 'idle'
              : (q.correct as string[]).includes(o.v)
                ? 'right'
                : on
                  ? 'wrong'
                  : 'dim';
            return (
              <AnswerTile
                key={o.v}
                state={state}
                disabled={!!result}
                onClick={() => setChosen(on ? chosen.filter((x) => x !== o.v) : [...chosen, o.v])}
              >
                {o.v}
              </AnswerTile>
            );
          })}
        </div>
        {!result && (
          <div class="row end">
            <Button big disabled={!chosen.length} onClick={() => submit(chosen)}>
              {de.check}
            </Button>
          </div>
        )}
      </>
    );
  } else if (q.format === 'order') {
    const left = opts.filter((o) => !chosen.includes(o.v));
    body = (
      <div class="stack gap16">
        <ol class="order">
          {chosen.map((c, k) => (
            <li key={c} class={result ? ((q.correct as string[])[k] === c ? 'ok' : 'no') : ''}>
              <span class="order__n">{k + 1}</span>
              {c}
            </li>
          ))}
        </ol>
        {!result && (
          <div class="tiles">
            {left.map((o) => (
              <AnswerTile
                key={o.v}
                onClick={() => {
                  const n = [...chosen, o.v];
                  setChosen(n);
                  if (n.length === opts.length) submit(n);
                }}
              >
                {o.v}
              </AnswerTile>
            ))}
          </div>
        )}
      </div>
    );
  } else if (q.format === 'number') {
    const withRest = /:/.test(q.prompt);
    body = (
      <div class="mathrow">
        <div class="stack gap16 grow">
          <div
            class={`mathbox ${result ? (result.ok ? 'is-right' : 'is-wrong') : ''}`}
            aria-live="polite"
          >
            {typed || ' '}
          </div>
          {result && !result.ok && (
            <Card class="solution">
              <strong>So geht's Schritt für Schritt:</strong>
              {(q.solution || []).map((l) => (
                <div key={l}>{l}</div>
              ))}
            </Card>
          )}
        </div>
        {!result && (
          <div class="stack gap12 padcol">
            <NumberPad
              withRest={withRest}
              onKey={(k) =>
                setTyped((t) => (k === '⌫' ? t.slice(0, -1) : k === 'R' ? t + ' R ' : t + k))
              }
            />
            <Button big disabled={!typed.trim()} onClick={() => submit(typed)}>
              {de.check}
            </Button>
          </div>
        )}
      </div>
    );
  } else {
    // typed answer (knowledge or spelling)
    const diff = result && !result.ok && q.strict ? letterDiff(typed, q.correct) : null;
    body = (
      <div class="stack gap16">
        {q.masked && <p class="bigword masked">{q.masked}</p>}
        {q.speak && (
          <div class="row gap12">
            <Button variant="secondary" icon="speaker" onClick={() => speak(q.speak!)}>
              {de.listen}
            </Button>
            <Button variant="ghost" onClick={() => speak(q.correct, true)}>
              {de.listenSlow}
            </Button>
          </div>
        )}
        <label class="stack gap6">
          <span class="muted small">{de.yourAnswer}</span>
          <input
            class={`k-input ${result && !result.ok ? 'k-input--wrong' : ''}`}
            value={typed}
            disabled={!!result}
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            onInput={(e) => setTyped((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && typed.trim() && submit(typed)}
          />
        </label>
        {!result && (
          <div class="row between wrap gap12">
            {sp.pack.pack.settings.spelling === 'strict' || q.strict ? (
              <UmlautRow onKey={(k) => setTyped((t) => t + k)} />
            ) : q.hint ? (
              <Button variant="secondary" icon="hint" onClick={() => setHint(true)}>
                {hint ? `Beginnt mit „${q.hint.first}“, ${q.hint.letters} Buchstaben` : de.hint}
              </Button>
            ) : (
              <span />
            )}
            <Button big disabled={!typed.trim()} onClick={() => submit(typed)}>
              {de.check}
            </Button>
          </div>
        )}
        {diff && (
          <div class="stack gap8">
            <span class="muted small">So schreibt man es:</span>
            <div class="k-letters">
              {diff
                .filter((d) => d.mark !== 'extra')
                .map((d, k) => (
                  <span key={k} class={`k-letter k-letter--${d.mark}`}>
                    {d.ch}
                  </span>
                ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const prompt = q.format === 'tf' ? 'Richtig oder falsch?' : q.prompt;
  return (
    <section class="stack gap20 qview">
      <div class="row gap24 center-y">
        <div class="stack gap10 grow">
          <Chip>{sp.pack.topics.find((t) => t.id === u.topic)?.name}</Chip>
          <h2 class="question">{prompt}</h2>
          {q.format === 'tf' && <p class="tf">„{q.prompt}“</p>}
          {q.list && <p class="muted">Diese gehören dazu: {q.list.join(', ')}</p>}
        </div>
        {q.visual?.imageId && <Picture pack={sp.pack} id={q.visual.imageId} size={170} />}
        {q.visual?.emoji && (
          <span class="emoji" aria-hidden="true">
            {q.visual.emoji}
          </span>
        )}
        {!q.speak && (
          <button
            type="button"
            class="k-iconbtn"
            aria-label={de.readAloud}
            onClick={() => speak(prompt + (q.format === 'tf' ? ' ' + q.prompt : ''))}
          >
            <Icon name="speaker" />
          </button>
        )}
      </div>
      {body}
      {result && (
        <div
          class={`k-feedback ${result.ok ? 'k-feedback--right' : 'k-feedback--try'}`}
          role="status"
        >
          <div class="stack gap4">
            <span class="k-feedback__title">
              {result.ok
                ? result.near
                  ? 'Richtig – achte auf die Schreibweise.'
                  : praise()
                : q.strict
                  ? de.almost
                  : de.notQuite}
            </span>
            <span>
              {result.ok
                ? q.explain
                : `${de.theAnswer} ${answerText(q)}. ${q.format === 'number' ? '' : q.explain || ''}`}
            </span>
          </div>
          <Button big variant={result.ok ? 'good' : 'primary'} onClick={() => onDone(result.ok)}>
            {de.next}
          </Button>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- done and map

export function Done({
  nav,
  child,
  go,
}: {
  nav: Extract<ChildNav, { s: 'done' }>;
  child: Child;
  go: (n: ChildNav) => void;
}) {
  const sp = SHELF[nav.pack];
  return (
    <main class="screen center stack gap20">
      <StarRow stars={3} size={88} />
      <h1 class="title">
        {de.done}, {child.name}!
      </h1>
      <p class="muted lead">
        Du hast heute {nav.answered} Fragen geübt
        {nav.right < nav.answered
          ? ` – ${nav.answered - nav.right} knifflige kommen morgen wieder.`
          : '.'}
      </p>
      <div class="cards3">
        <Card class="stack gap8">
          <Icon name="flame" size={36} style={{ color: 'var(--flame)' }} />
          <strong>{de.flame(child.flame + 1)}</strong>
          <span class="muted small">
            Ein Ruhetag pro Woche ist erlaubt – dein Feuer geht nicht aus.
          </span>
        </Card>
        <Card class="stack gap8">
          <Icon name="trend" size={36} style={{ color: 'var(--good)' }} />
          <strong>Stärker geworden</strong>
          <span class="muted small">{sp.pack.topics.map((t) => t.name).join(', ')}</span>
        </Card>
        <Card class="stack gap8">
          <Icon name="map" size={36} style={{ color: 'var(--accent)' }} />
          <strong>Deine Karte wächst</strong>
          <span class="muted small">Schau nach, welche Inseln du schon entdeckt hast.</span>
        </Card>
      </div>
      <div class="row gap12">
        <Button variant="secondary" onClick={() => go({ s: 'map', pack: nav.pack })}>
          {de.myMap}
        </Button>
        <Button big onClick={() => go({ s: 'home' })}>
          {de.backToShelf}
        </Button>
      </div>
    </main>
  );
}

export function MapScreen({
  packNo,
  child,
  go,
}: {
  packNo: number;
  child: Child;
  go: (n: ChildNav) => void;
}) {
  const sp = SHELF[packNo];
  const p = child.progress[sp.pack.pack.id];
  const islands = sp.pack.topics.map((t, i) => {
    const us = sp.pack.units.filter((u) => u.topic === t.id && u.scope === 'core');
    const seen = us.filter((u) => peek(p, u.id).st !== 'new').length / Math.max(1, us.length);
    const solid = us.filter((u) => peek(p, u.id).st === 'solid').length / Math.max(1, us.length);
    return { t, seen, solid, x: 160 + i * 260, y: 150 + (i % 2) * 60 };
  });
  return (
    <main class="screen">
      <header class="row between">
        <button
          type="button"
          class="k-iconbtn"
          aria-label="Zurück"
          onClick={() => go({ s: 'home' })}
        >
          <Icon name="back" />
        </button>
        <h1 class="title">{de.myMap}</h1>
        <span />
      </header>
      <div class="k-card mapcard">
        <svg
          viewBox="0 0 680 340"
          role="img"
          aria-label={`Karte zu ${sp.pack.pack.title}`}
          class="map"
        >
          <rect width="680" height="340" rx="20" fill="#CFE7EE" />
          {islands.map(({ t, seen, solid, x, y }) => (
            <g key={t.id}>
              <ellipse
                cx={x}
                cy={y}
                rx="110"
                ry="70"
                fill={seen > 0 ? '#F3E3B5' : '#E5E1D8'}
                stroke="#C9B98A"
                stroke-width="3"
              />
              <ellipse
                cx={x}
                cy={y}
                rx={110 * Math.max(0.15, solid)}
                ry={70 * Math.max(0.15, solid)}
                fill={solid > 0 ? '#9CC9A9' : 'none'}
              />
              {solid >= 0.99 && (
                <path
                  d={`M${x} ${y - 70}v-36l26 12-26 12`}
                  fill="#C2571A"
                  stroke="#22313F"
                  stroke-width="2"
                />
              )}
              <text
                x={x}
                y={y + 100}
                text-anchor="middle"
                font-size="20"
                font-weight="700"
                fill="#22313F"
              >
                {t.name}
              </text>
            </g>
          ))}
        </svg>
        <p class="muted">
          Grün wird eine Insel, wenn du ihre Karten sicher kannst. Die Fahne zeigt: ganz entdeckt!
        </p>
      </div>
    </main>
  );
}
