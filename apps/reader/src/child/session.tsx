/** A learning round: new cards and questions of every kind, saved after each answer. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  answerText,
  buildSession,
  check,
  diagnoseWord,
  genQuestion,
  letterDiff,
  peek,
  rng,
  rockRound,
  statement,
  type PackIndex,
  type Question,
  type Step,
} from '../../../../packages/core/src/index.ts';
import {
  AnswerTile,
  Button,
  Card,
  Chip,
  Icon,
  NumberPad,
  ProgressBar,
  UmlautRow,
  de,
} from '../../../../packages/ui/src/index.ts';
import { now, today, useStore } from '../context.ts';
import type { Child, ShelfEntry } from '../db.ts';
import { Picture } from '../picture.tsx';
import { hasGermanVoice, speak } from '../speak.ts';

export interface SessionResult {
  packId: string;
  answered: number;
  right: number;
  planned: number;
}

/** The steps of a round; an extra round when today's plan is done. */
export function planRound(
  store: ReturnType<typeof useStore>,
  child: Child,
  entry: ShelfEntry,
  extra: boolean,
  rockTopic?: string,
): Step[] {
  const p = structuredClone(store.progress(child.id, entry.id));
  const idx = store.idx(child.id, entry);
  const rnd = rng(Date.now() % 100000);
  if (rockTopic) return rockRound(p, idx, today(), rockTopic, rnd);
  return buildSession(p, idx, today(), rnd, extra).steps;
}

export function Session({
  child,
  entry,
  extra,
  rockTopic,
  onEnd,
  onPause,
}: {
  child: Child;
  entry: ShelfEntry;
  extra: boolean;
  /** "Steine wegräumen": a short round on the cards behind one rock */
  rockTopic?: string;
  onEnd: (r: SessionResult) => void;
  onPause: () => void;
}) {
  const store = useStore();
  const idx = store.idx(child.id, entry);
  const steps = useMemo(
    () => planRound(store, child, entry, extra, rockTopic),
    [entry.id, extra, rockTopic],
  );
  const [i, setI] = useState(0);
  const score = useRef({ answered: 0, right: 0 });
  const planned = steps.filter((s) => s.kind === 'q').length;
  const step = steps[i];
  useEffect(() => {
    if (!steps.length) onEnd({ packId: entry.id, answered: 0, right: 0, planned: 0 });
  }, []);
  const next = () => {
    if (i + 1 >= steps.length) onEnd({ packId: entry.id, ...score.current, planned });
    else {
      setI(i + 1);
      scrollTo(0, 0);
    }
  };
  if (!step) return null;
  const asked = steps.slice(0, i + 1).filter((s) => s.kind === 'q').length;
  return (
    <main class="screen">
      <div class="row gap16">
        <button type="button" class="k-iconbtn" aria-label={de.pause} onClick={onPause}>
          <Icon name="close" />
        </button>
        <div class="grow stack gap6">
          <ProgressBar value={i / steps.length} label="Fortschritt" />
          <span class="muted small">
            {step.kind === 'short' ? de.newCardOf : de.questionOf(asked, planned)}
          </span>
        </div>
      </div>
      {step.kind === 'short' ? (
        <NewCard key={i} entry={entry} idx={idx} step={step} onDone={next} />
      ) : (
        <QuestionView
          key={i}
          entry={entry}
          idx={idx}
          step={step}
          level={step.level ?? peek(store.progress(child.id, entry.id), step.id).lvl}
          onAnswer={(res) => {
            score.current.answered++;
            if (res.ok) score.current.right++;
            store.answer(child.id, entry, idx.byId[step.id], res, now());
          }}
          onDone={next}
        />
      )}
    </main>
  );
}

function NewCard({
  entry,
  idx,
  step,
  onDone,
}: {
  entry: ShelfEntry;
  idx: PackIndex;
  step: Step;
  onDone: () => void;
}) {
  const u = idx.byId[step.id];
  const word = u.type === 'word';
  const d = u.data;
  const text = word ? statement(u, idx) : statement(u, idx) + (u.more ? ' ' + u.more : '');
  const extras: string[] = [];
  if (word && d.plural) extras.push(`Mehrzahl: die ${d.plural}`);
  if (word && d.comparison) extras.push(`${d.word} – ${d.comparison[0]} – ${d.comparison[1]}`);
  if (word && d.forms)
    for (const [t, name] of [
      ['present', 'Gegenwart'],
      ['past', 'Mitvergangenheit'],
      ['perfect', 'Vergangenheit'],
      ['future', 'Zukunft'],
    ] as const) {
      const f = d.forms[t]?.er?.[0];
      if (f) extras.push(`${name}: er/sie/es ${f}`);
    }
  const read = word ? `${text}. ${d.sentence ?? ''} ${extras.join('. ')}` : text;
  return (
    <section class="k-card newcard">
      <Chip tone="good">{word ? de.newWord : de.newCard}</Chip>
      <div class="row gap24 center-y wrap">
        <Picture pack={entry.pack} id={u.imageId} size={180} />
        <div class="stack gap12 grow">
          {word ? <p class="bigword">{text}</p> : <p class="newcard__text">{text}</p>}
          {word && d.sentence && <p class="muted">{d.sentence}</p>}
          {extras.length > 0 && (
            <ul class="extras">
              {extras.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
          <div class="row gap12">
            <Button variant="secondary" icon="speaker" onClick={() => speak(read)}>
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

export function QuestionView({
  entry,
  idx,
  step,
  level,
  onAnswer,
  onDone,
}: {
  entry: ShelfEntry;
  idx: PackIndex;
  step: Step;
  level: number;
  onAnswer: (r: {
    ok: boolean;
    level: number;
    format: string;
    input?: string;
    help?: boolean;
    ms?: number;
  }) => void;
  onDone: () => void;
}) {
  const u = idx.byId[step.id];
  const q: Question = useMemo(
    () => genQuestion(u, level, idx, rng(Math.floor(Math.random() * 1e6))),
    [step],
  );
  const started = useRef(Date.now());
  const [chosen, setChosen] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [hint, setHint] = useState(false);
  const [result, setResult] = useState<null | { ok: boolean; near?: boolean }>(null);
  const voice = useMemo(() => hasGermanVoice(), []);
  // Without a German voice, listen-and-write becomes look-and-write: the word shows for a moment.
  const lookMode = !!q.speak && q.format === 'type' && !q.masked && !voice;
  const [showWord, setShowWord] = useState(lookMode);
  useEffect(() => {
    if (!showWord) return;
    const t = setTimeout(() => setShowWord(false), 4000);
    return () => clearTimeout(t);
  }, [showWord]);
  const lenient = entry.pack.pack.settings.spelling !== 'strict';
  const inputRef = useRef<HTMLInputElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  // after an answer the "Weiter" button takes the focus, so Enter moves on
  useEffect(() => {
    if (result) feedbackRef.current?.querySelector('button')?.focus();
  }, [result]);
  const submit = (input: string | string[]) => {
    const r = check(q, input, lenient);
    setResult(r);
    onAnswer({
      ok: r.ok,
      level: q.level,
      format: q.format,
      input: Array.isArray(input) ? input.join(' | ') : input,
      help: hint,
      ms: Date.now() - started.current,
    });
  };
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
              picture={
                o.imageId ? <Picture pack={entry.pack} id={o.imageId} size={110} /> : undefined
              }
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
          <div class="row gap12 wrap">
            <div class="tiles grow">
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
            {chosen.length > 0 && (
              <Button variant="ghost" onClick={() => setChosen(chosen.slice(0, -1))}>
                Rückgängig
              </Button>
            )}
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
            aria-label="Deine Zahl"
          >
            {typed || ' '}
          </div>
          {result && !result.ok && (
            <Card class="solution">
              <strong>{de.stepByStep}</strong>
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
    // typed answer: knowledge, spelling, word forms
    const strict = q.strict || entry.pack.pack.settings.spelling === 'strict';
    const diag = result && !result.ok && u.type === 'word' ? diagnoseWord(typed, q.correct) : null;
    const diff = result && !result.ok && q.strict ? letterDiff(typed, q.correct) : null;
    body = (
      <div class="stack gap16">
        {q.masked && <p class="bigword masked">{q.masked}</p>}
        {lookMode && (
          <div class="stack gap8">
            <p class="muted">{showWord ? de.lookCarefully : de.nowWrite}</p>
            <p class={`bigword ${showWord ? '' : 'is-hidden'}`} aria-hidden={!showWord}>
              {showWord ? q.correct : '· · ·'}
            </p>
            {!showWord && !result && (
              <div>
                <Button variant="ghost" onClick={() => setShowWord(true)}>
                  {de.showWordAgain}
                </Button>
              </div>
            )}
          </div>
        )}
        {q.speak && voice && (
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
            ref={inputRef}
            class={`k-input ${result && !result.ok ? 'k-input--wrong' : ''}`}
            value={typed}
            disabled={!!result || showWord}
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck={false}
            onInput={(e) => setTyped((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && typed.trim() && !result && submit(typed)}
          />
        </label>
        {!result && (
          <div class="row between wrap gap12">
            {strict ? (
              <UmlautRow
                onKey={(k) => {
                  setTyped((t) => t + k);
                  inputRef.current?.focus();
                }}
              />
            ) : q.hint ? (
              <Button variant="secondary" icon="hint" onClick={() => setHint(true)}>
                {hint ? `Beginnt mit „${q.hint.first}“, ${q.hint.letters} Buchstaben` : de.hint}
              </Button>
            ) : (
              <span />
            )}
            <Button big disabled={!typed.trim() || showWord} onClick={() => submit(typed)}>
              {de.check}
            </Button>
          </div>
        )}
        {diag && diag.article && diag.article !== 'ok' && (
          <p class="notice notice--try">
            {diag.article === 'missing'
              ? de.articleMissing(q.correct.split(' ')[0])
              : de.articleWrong(q.correct.split(' ')[0])}
          </p>
        )}
        {diag && diag.word === 'capital' && q.rule && <p class="notice notice--try">{q.rule}</p>}
        {diff && (
          <div class="stack gap8">
            <span class="muted small">{de.soYouWriteIt}</span>
            <div class="k-letters">
              {diff
                .filter((d) => d.mark !== 'extra')
                .map((d, k) => (
                  <span key={k} class={`k-letter k-letter--${d.mark}`}>
                    {d.ch === ' ' ? ' ' : d.ch}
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
          <Chip>{entry.pack.topics.find((t) => t.id === u.topic)?.name}</Chip>
          <h2 class="question">{prompt}</h2>
          {q.format === 'tf' && <p class="tf">„{q.prompt}“</p>}
          {q.display && <p class="bigword display">{q.display}</p>}
          {q.list && <p class="muted">Diese gehören dazu: {q.list.join(', ')}</p>}
        </div>
        {q.visual?.imageId && <Picture pack={entry.pack} id={q.visual.imageId} size={170} />}
        {q.visual?.emoji && (
          <span class="emoji" aria-hidden="true">
            {q.visual.emoji}
          </span>
        )}
        {!q.speak && voice && (
          <button
            type="button"
            class="k-iconbtn"
            aria-label={de.readAloud}
            onClick={() =>
              speak(
                prompt +
                  (q.format === 'tf' ? ' ' + q.prompt : '') +
                  (q.display ? ' ' + q.display.replace(/___/g, 'Lücke') : ''),
              )
            }
          >
            <Icon name="speaker" />
          </button>
        )}
        {q.speak && q.format === 'mc' && voice && (
          <button
            type="button"
            class="k-iconbtn"
            aria-label={de.listen}
            onClick={() => speak(q.speak!)}
          >
            <Icon name="speaker" />
          </button>
        )}
      </div>
      {body}
      {result && (
        <div
          ref={feedbackRef}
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
                : `${de.theAnswer} ${answerText(q)}. ${q.format === 'number' || q.explain === answerText(q) ? '' : q.explain || ''}`}
            </span>
          </div>
          <Button big variant={result.ok ? 'good' : 'primary'} onClick={onDone}>
            {de.next}
          </Button>
        </div>
      )}
    </section>
  );
}
