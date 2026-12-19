import assert from 'node:assert/strict';
import { test } from 'node:test';

import { claimIdentityReturn, IDENTITY_RETURN_KEYS, readIdentityReturn } from './identityReturn.ts';

test('주소에 본인인증 ID 가 없으면 none', () => {
  assert.deepEqual(readIdentityReturn({}), { kind: 'none' });
  assert.deepEqual(readIdentityReturn({ identityVerificationId: '  ' }), { kind: 'none' });
  assert.deepEqual(readIdentityReturn({ code: 'FAILURE_TYPE_PG' }), { kind: 'none' });
});

test('code 가 없으면 성공으로 읽는다(결과 확정은 서버)', () => {
  assert.deepEqual(readIdentityReturn({ identityVerificationId: 'iv-1', transactionType: 'IDENTITY_VERIFICATION', identityVerificationTxId: 'tx' }), {
    kind: 'done',
    identityVerificationId: 'iv-1',
  });
});

test('code 가 있으면 실패나 취소', () => {
  assert.deepEqual(readIdentityReturn({ identityVerificationId: 'iv-2', code: 'FAILURE_TYPE_PG', message: '사용자가 취소' }), {
    kind: 'failed',
    identityVerificationId: 'iv-2',
  });
});

test('본인인증이 아닌 결과(결제 등)는 읽지 않는다', () => {
  assert.deepEqual(readIdentityReturn({ identityVerificationId: 'iv-3', transactionType: 'PAYMENT' }), { kind: 'none' });
});

test('같은 이름이 여러 번 붙으면 첫 값만 쓴다', () => {
  assert.deepEqual(readIdentityReturn({ identityVerificationId: ['iv-4', 'iv-5'] }), { kind: 'done', identityVerificationId: 'iv-4' });
});

test('같은 결과는 한 번만 처리한다(StrictMode 두 번 실행 막기)', () => {
  assert.equal(claimIdentityReturn('iv-once'), true);
  assert.equal(claimIdentityReturn('iv-once'), false);
  assert.equal(claimIdentityReturn('iv-other'), true);
});

test('지울 주소 이름에 결과 값이 모두 들어 있다', () => {
  for (const key of ['identityVerificationId', 'code', 'message', 'transactionType']) assert.ok((IDENTITY_RETURN_KEYS as readonly string[]).includes(key));
});
