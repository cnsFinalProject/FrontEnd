import assert from 'node:assert/strict';
import { test } from 'node:test';

import { signedAtOf, signedAtText } from './signRecord.ts';

test('서명 시각은 한국 시간 「11월 19일 18:42:10」', () => {
  assert.equal(signedAtText('2026-11-19T09:42:10Z'), '11월 19일 18:42:10');
  // 한국 날짜로 넘어감
  assert.equal(signedAtText('2026-12-31T15:00:05.900Z'), '1월 1일 00:00:05');
  assert.equal(signedAtText('nope'), '');
});

test('역할로 서명 시각 찾기', () => {
  const list = [{ role: 'LENDER' as const, signedAt: 'a' }];
  assert.equal(signedAtOf(list, 'LENDER'), 'a');
  assert.equal(signedAtOf(list, 'BORROWER'), null);
  assert.equal(signedAtOf(undefined, 'LENDER'), null);
});
