import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { readJson, ROOT } from './helpers.ts';

const ajv = new Ajv2020({ allErrors: true, strict: false });
const quelle = ajv.compile(readJson('packages/core/schema/quelle-1.0.schema.json'));
const pack = ajv.compile(readJson('packages/core/schema/pack-1.0.schema.json'));
const examples = readdirSync(join(ROOT, 'examples'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'benchmark')
  .map((d) => d.name);

for (const name of examples) {
  test(`schema: example "${name}" is a valid Quelle 1.0`, () => {
    assert.equal(
      quelle(readJson(`examples/${name}/quelle.json`)),
      true,
      JSON.stringify(quelle.errors),
    );
  });
  test(`schema: golden pack "${name}" is a valid Pack 1.0`, () => {
    assert.equal(
      pack(readJson(`tests/golden/${name}.pack.json`)),
      true,
      JSON.stringify(pack.errors),
    );
  });
}

test('schema: every top-level field and every unit field of the Quelle is documented', () => {
  const s = readJson('packages/core/schema/quelle-1.0.schema.json');
  const missing = (
    props: Record<string, { description?: string; $ref?: string }>,
    allow: string[],
  ) =>
    Object.entries(props)
      .filter(([k, v]) => !v.description && !v.$ref && !allow.includes(k))
      .map(([k]) => k);
  assert.deepEqual(missing(s.properties, []), []);
  // Unit fields whose meaning is given by their group (prompts of sets and orders, pair columns) are listed here.
  const selfExplained = [
    'a',
    'b',
    'alt',
    'group',
    'label',
    'memberPrompt',
    'nonMemberPrompt',
    'multiPrompt',
    'missingPrompt',
    'prompts',
    'orderPrompt',
    'comparePrompt',
    'emoji',
    'id',
  ];
  assert.deepEqual(missing(s.$defs.unit.properties, selfExplained), []);
});
