import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFiles } from '../../scripts/content-guard.mjs';

const read = (files) => (p) => files[p] ?? '';

test('a photo outside the allowed folders fails', () => {
  const problems = checkFiles(['worksheet.jpg'], read({}));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /worksheet\.jpg/);
});

test('pictures in the catalog and examples are allowed', () => {
  assert.deepEqual(
    checkFiles(['packages/pictures/svg/flag-at.svg', 'examples/x.lernpaket'], read({})),
    [],
  );
});

test('a pack with source-photo pictures fails even in examples', () => {
  const files = { 'examples/a.json': '{"image":{"origin": "source-photo"}}' };
  assert.equal(checkFiles(['examples/a.json'], read(files)).length, 1);
});

test('a pack marked private fails', () => {
  const files = { 'apps/reader/x.json': '{"private": true}' };
  assert.equal(checkFiles(['apps/reader/x.json'], read(files)).length, 1);
});

test('ordinary JSON passes', () => {
  const files = { 'package.json': '{"name":"x"}' };
  assert.deepEqual(checkFiles(['package.json'], read(files)), []);
});

test('npm package files with "private": true are not mistaken for private packs', () => {
  const files = {
    'package.json': '{"private": true}',
    'packages/core/package.json': '{"private": true}',
  };
  assert.deepEqual(checkFiles(Object.keys(files), read(files)), []);
});
