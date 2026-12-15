import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { doyunMe, mockMe } from './user.ts';

test('내 정보 목업: 「주계좌 없음」이면 가입 대기(PENDING, nextStep=ACCOUNT)이고 primaryAccount 는 null (F2a a0)', () => {
  assert.equal(mockMe({ noMainAccount: false } as DevFlags), doyunMe);
  const pending = mockMe({ noMainAccount: true } as DevFlags);
  assert.equal(pending.status, 'PENDING');
  assert.equal(pending.nextStep, 'ACCOUNT');
  assert.equal(pending.primaryAccount, null);
  // 계좌번호는 가린 값만
  assert.match(doyunMe.primaryAccount?.maskedNumber ?? '', /\*/);
});
