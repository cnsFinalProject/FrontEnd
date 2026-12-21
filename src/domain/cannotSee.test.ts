import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CANNOT_SEE_CODES, cannotSeeCode, cannotSeeError } from './cannotSee.ts';

test('볼 수 없음 코드는 없는 약속, 남의 약속, 없는 문서 셋이다', () => {
  assert.deepEqual([...CANNOT_SEE_CODES].sort(), ['CONTRACT_NOT_FOUND', 'DOCUMENT_NOT_FOUND', 'NOT_PARTY']);
  assert.equal(cannotSeeCode('NOT_PARTY'), true);
  assert.equal(cannotSeeCode('NETWORK_ERROR'), false);
  assert.equal(cannotSeeCode(null), false);
  assert.equal(cannotSeeCode(undefined), false);
});

test('읽기 오류는 code 로만 가른다(오류가 없거나 모양이 다르면 볼 수 없음이 아니다)', () => {
  assert.equal(cannotSeeError({ code: 'CONTRACT_NOT_FOUND', message: '', status: 404 }), true);
  assert.equal(cannotSeeError({ code: 'NOT_PARTY', message: '', status: 403 }), true);
  assert.equal(cannotSeeError({ code: 'NETWORK_ERROR', message: '', status: 0 }), false);
  assert.equal(cannotSeeError(null), false);
  assert.equal(cannotSeeError(undefined), false);
  assert.equal(cannotSeeError(new Error('NOT_PARTY')), false);
  assert.equal(cannotSeeError({ code: 404 }), false);
});
