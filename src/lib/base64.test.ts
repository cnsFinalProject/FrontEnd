import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bytesToBase64 } from './base64.ts';

test('바이트를 base64 로: 나머지 0, 1, 2 와 모든 값', () => {
  const all = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (const size of [0, 1, 2, 3, 4, 255, 256]) assert.equal(bytesToBase64(all.slice(0, size)), Buffer.from(all.slice(0, size)).toString('base64'));
});
