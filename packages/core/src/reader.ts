/**
 * Tolerant reader for text pasted from an AI chat: finds the JSON inside the answer and repairs the
 * usual slips (code fences, typographic quotes as JSON quotes, trailing commas, a missing final bracket).
 */
import type { Json } from './types.ts';

export interface ReadResult {
  ok: boolean;
  value?: Json;
  /** what was repaired, in plain German */
  repairs: string[];
  error?: string;
}

/** Cuts out the JSON object: the ```json block if there is one, else from the first { to the end. */
function extract(text: string): string {
  const fence = text.match(/```(?:json|JSON)?\s*\n([\s\S]*?)```/);
  if (fence && fence[1].includes('{')) return fence[1];
  const open = text.match(/```(?:json|JSON)?\s*\n([\s\S]*)$/);
  if (open && open[1].includes('{')) return open[1];
  const i = text.indexOf('{');
  return i >= 0 ? text.slice(i) : text;
}

/** Cuts off anything after the end of the first complete top-level object (e.g. chat text after it). */
function trimAfterObject(s: string): string {
  let depth = 0,
    inStr = false,
    esc = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) return s.slice(0, i + 1);
    }
  }
  return s;
}

/** Replaces typographic quotes only where JSON expects a quote (around keys and values). */
function fixQuotes(s: string): string {
  return s
    .replace(/([{,[:]\s*)[“”„«»]/g, '$1"')
    .replace(/[“”«»]((?:\s*)[:,}\]])/g, '"$1')
    .replace(/([{,[:]\s*)[‘’‚]/g, '$1"')
    .replace(/[‘’]((?:\s*)[:,}\]])/g, '"$1');
}

const removeTrailingCommas = (s: string) => s.replace(/,(\s*[}\]])/g, '$1');

/** Closes brackets that were left open at the end (a chat answer cut off early). */
function closeOpen(s: string): string {
  const stack: string[] = [];
  let inStr = false,
    esc = false;
  for (const c of s) {
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') stack.push('}');
    else if (c === '[') stack.push(']');
    else if (c === '}' || c === ']') stack.pop();
  }
  let out = s.trimEnd();
  if (inStr) out += '"';
  out = out.replace(/,\s*$/, '');
  return out + stack.reverse().join('');
}

const tryParse = (s: string): { ok: true; value: Json } | { ok: false; error: string } => {
  try {
    return { ok: true, value: JSON.parse(s) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
};

export function readPack(text: string): ReadResult {
  const repairs: string[] = [];
  const raw = String(text ?? '')
    .replace(/^\uFEFF/, '')
    .trim();
  if (!raw) return { ok: false, repairs, error: 'Es wurde kein Text eingefügt.' };
  let s = extract(raw);
  if (s !== raw) repairs.push('Den JSON-Teil aus dem Chat-Text herausgesucht.');
  let r = tryParse(s.trim());
  if (r.ok) return { ok: true, value: r.value, repairs };
  const cut = trimAfterObject(s);
  if (cut !== s) {
    s = cut;
    r = tryParse(s);
    if (r.ok)
      return {
        ok: true,
        value: r.value,
        repairs: repairs.concat('Text nach dem JSON weggelassen.'),
      };
  }
  const steps: [string, (x: string) => string][] = [
    ['Typografische Anführungszeichen in JSON-Anführungszeichen umgewandelt.', fixQuotes],
    ['Überzählige Kommas entfernt.', removeTrailingCommas],
    ['Fehlende schließende Klammern ergänzt.', closeOpen],
  ];
  for (const [label, fn] of steps) {
    const next = fn(s);
    if (next !== s) {
      s = next;
      repairs.push(label);
      r = tryParse(s);
      if (r.ok) return { ok: true, value: r.value, repairs };
    }
  }
  return {
    ok: false,
    repairs,
    error: `Der Text ist kein gültiges JSON und ließ sich nicht automatisch reparieren (${(r as { error: string }).error}).`,
  };
}
