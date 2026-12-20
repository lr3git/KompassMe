/** A printed sheet on A4: name line, tasks with lines or boxes, and the parent's answer sheet. */
import type { Pack, PrintItem, Sheet } from '../../../../packages/core/src/index.ts';
import { Picture } from '../picture.tsx';

function Lines({ n, style }: { n: number; style: 'school' | 'plain' }) {
  return (
    <div class="p-lines">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} class={`p-line p-line--${style}`} />
      ))}
    </div>
  );
}

function Item({ it, pack, style }: { it: PrintItem; pack: Pack; style: 'school' | 'plain' }) {
  const num = it.n != null && <span class="p-n">{it.n}</span>;
  const pic = it.imageId && (
    <span class="p-pic">
      <Picture pack={pack} id={it.imageId} size={110} />
    </span>
  );
  if (it.kind === 'read')
    return (
      <div class="p-item p-read">
        <strong>{it.prompt}</strong>
        <div class="p-readtext">{it.display}</div>
        {pic}
      </div>
    );
  if (it.kind === 'choice' || it.kind === 'multi')
    return (
      <div class="p-item">
        <div class="p-q">
          {num}
          <span>
            {it.prompt}
            {it.display && <span class="p-display"> {it.display}</span>}
          </span>
          {pic}
        </div>
        <div class="p-options">
          {it.options?.map((o) => (
            <span key={o.v} class="p-opt">
              <span class="p-box" />
              {o.imageId ? <Picture pack={pack} id={o.imageId} size={70} /> : o.v}
            </span>
          ))}
        </div>
      </div>
    );
  if (it.kind === 'order')
    return (
      <div class="p-item">
        <div class="p-q">
          {num}
          <span>{it.prompt}</span>
        </div>
        <div class="p-options">
          {it.options?.map((o) => (
            <span key={o.v} class="p-opt">
              <span class="p-box p-box--num" />
              {o.v}
            </span>
          ))}
        </div>
      </div>
    );
  if (it.kind === 'calc')
    return (
      <div class="p-item p-calc">
        {num}
        <span class="p-calc__task">{it.prompt.replace(/\s*=\s*\?\s*$/, ' =')}</span>
        <span class="p-blank" />
      </div>
    );
  if (it.kind === 'copy')
    return (
      <div class="p-item p-copy">
        {num}
        <span class="p-copy__word">{it.display}</span>
        <div class="p-copy__lines">
          <div class={`p-line p-line--${style}`} />
          <div class={`p-line p-line--${style}`} />
        </div>
      </div>
    );
  if (it.kind === 'table')
    return (
      <div class="p-item">
        <div class="p-q">
          {num}
          <span>{it.prompt}</span>
        </div>
        <table class="p-table">
          <thead>
            <tr>
              {it.header?.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {it.rows?.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  // write, task
  return (
    <div class="p-item">
      <div class="p-q">
        {num}
        <span>{it.prompt}</span>
        {pic}
      </div>
      {it.display && <div class="p-display p-display--big">{it.display}</div>}
      {it.words && <div class="p-words">{it.words.join(' · ')}</div>}
      <Lines n={it.lines ?? 1} style={style} />
    </div>
  );
}

export function SheetView({
  sheet,
  pack,
  answers,
}: {
  sheet: Sheet;
  pack: Pack;
  /** also print the parent's answer sheet */
  answers: boolean;
}) {
  const numbered = sheet.items.filter((i) => i.n != null);
  return (
    <>
      <section class="p-page">
        <header class="p-head">
          <span>KompassMe · {pack.pack.title}</span>
          <span>
            Name: <span class="p-fill" /> Datum: <span class="p-fill p-fill--short" />
          </span>
        </header>
        <h1 class="p-title">{sheet.title}</h1>
        <p class="p-intro">{sheet.intro}</p>
        {sheet.items.map((it, i) => (
          <Item key={i} it={it} pack={pack} style={sheet.lineStyle} />
        ))}
      </section>
      {answers && numbered.length > 0 && (
        <section class="p-page p-answers">
          <header class="p-head">
            <span>KompassMe · {pack.pack.title}</span>
            <span>Für Eltern</span>
          </header>
          <h1 class="p-title">Lösungen: {sheet.title}</h1>
          <ol class="p-answerlist">
            {numbered.map((it) => (
              <li key={it.n} value={it.n!}>
                {it.answer}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
