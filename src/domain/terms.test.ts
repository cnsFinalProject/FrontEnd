import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TERMS_SECTIONS, termsKey, termsReadingPath } from './terms.ts';

const numbers = (code: string | undefined) => termsReadingPath(code).sections.map((section) => section.no);

test('가입 약관으로 들어오면 그 구역부터 4번까지', () => {
  assert.deepEqual(numbers('SERVICE'), [1, 2, 3, 4]);
  assert.deepEqual(numbers('PRIVACY'), [2, 3, 4]);
  assert.deepEqual(numbers('ESIGN'), [3, 4]);
});

test('오픈뱅킹 동의 둘 가운데 아무거나로 들어와도 4번만', () => {
  assert.deepEqual(numbers('OPENBANKING_INQUIRY'), [4]);
  assert.deepEqual(numbers('OPENBANKING_WITHDRAW'), [4]);
});

test('모르는 code, 빈 code, 옛 code(E_SIGNATURE)는 1번부터 읽기만', () => {
  for (const code of [undefined, '', 'E_SIGNATURE', 'service']) {
    assert.deepEqual(numbers(code), [1, 2, 3, 4], String(code));
    assert.equal(termsReadingPath(code).known, false, String(code));
  }
  assert.equal(termsReadingPath('SERVICE').known, true);
});

test('순번은 1~4, 약관 종류는 겹치지 않는다', () => {
  assert.deepEqual(TERMS_SECTIONS.map((section) => section.no), [1, 2, 3, 4]);
  const codes = TERMS_SECTIONS.flatMap((section) => section.codes);
  assert.equal(new Set(codes).size, codes.length);
});

test('약관 열쇠는 ID 와 버전', () => {
  assert.equal(termsKey({ termsId: 'terms-service', version: '2026-12-01' }), 'terms-service@2026-12-01');
});
