import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CANNOT_SEE_CODES, cannotSeeCode, cannotSeeError, contractCannotSeeError, firstCannotSee } from './cannotSee.ts';

test('볼 수 없음 코드는 없는 약속, 남의 약속, 없는 문서와 코드 없는 403, 404 다', () => {
  assert.deepEqual([...CANNOT_SEE_CODES].sort(), ['CONTRACT_NOT_FOUND', 'DOCUMENT_NOT_FOUND', 'HTTP_403', 'HTTP_404', 'NOT_PARTY']);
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

test('본문에 코드가 없는 403, 404(api/client 가 만든 HTTP_403, HTTP_404)도 볼 수 없음이다. 코드가 있는 다른 403, 그 밖의 HTTP 코드는 아니다', () => {
  assert.equal(cannotSeeError({ code: 'HTTP_403', message: '요청을 처리하지 못했어요.', status: 403 }), true);
  assert.equal(cannotSeeError({ code: 'HTTP_404', message: '요청을 처리하지 못했어요.', status: 404 }), true);
  for (const code of ['FORBIDDEN', 'SESSION_REPLACED', 'TOKEN_EXPIRED', 'HTTP_401', 'HTTP_500', 'HTTP_409']) {
    assert.equal(cannotSeeError({ code, message: '', status: code === 'HTTP_401' ? 401 : 403 }), false, code);
  }
});

test('여러 읽기 가운데 처음 볼 수 없음인 오류: 코드 없는 403, 404 도, 인터넷 끊김은 아니다(들어옴 F5b, F6e 의 회차와 문서 목록, PR #65)', () => {
  const forbidden = { code: 'HTTP_403', message: '요청을 처리하지 못했어요.', status: 403 };
  const missing = { code: 'HTTP_404', message: '요청을 처리하지 못했어요.', status: 404 };
  const offline = { code: 'NETWORK_ERROR', message: '인터넷 연결을 확인해 주세요.', status: 0 };
  assert.equal(firstCannotSee([forbidden, null]), forbidden);
  assert.equal(firstCannotSee([null, missing]), missing);
  assert.equal(firstCannotSee([offline, missing]), missing);
  assert.equal(firstCannotSee([offline, null]), null);
  assert.equal(firstCannotSee([null, null]), null);
});

test('문서 읽기의 볼 수 없음: 남의 약속, 없는 약속, 코드 없는 403 은 약속 전체, 없는 문서와 코드 없는 404 는 그 문서만(F9c, F9e, PR #83)', () => {
  for (const code of ['NOT_PARTY', 'CONTRACT_NOT_FOUND', 'HTTP_403']) assert.equal(contractCannotSeeError({ code }), true, code);
  for (const code of ['DOCUMENT_NOT_FOUND', 'HTTP_404', 'NETWORK_ERROR', 'HTTP_500', 'FORBIDDEN']) assert.equal(contractCannotSeeError({ code }), false, code);
  assert.equal(contractCannotSeeError(null), false);
});
