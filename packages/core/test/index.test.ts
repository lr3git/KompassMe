import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORE_VERSION } from '../src/index.ts';

test('core exposes a version string', () => {
  assert.match(CORE_VERSION, /^\d+\.\d+\.\d+$/);
});
