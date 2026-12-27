import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { clearTokens } from '../../../lib/session.ts';
import { clearTermsReading, finishTermsReading, openTermsReading, takeTermsRead } from './termsReading.ts';

const SIGNUP = [
  { termsId: 'a', version: '1', code: 'SERVICE' },
  { termsId: 'b', version: '2', code: 'PRIVACY' },
  { termsId: 'c', version: '3', code: 'ESIGN' },
];
const BANK = [
  { termsId: 'd', version: '1', code: 'OPENBANKING_INQUIRY' },
  { termsId: 'e', version: '1', code: 'OPENBANKING_WITHDRAW' },
];
const me = {};

beforeEach(clearTermsReading);

test('읽은 약관만 열 때 버전의 열쇠로 한 번 돌려주고 비운다', () => {
  openTermsReading(me, SIGNUP);
  finishTermsReading(['PRIVACY', 'ESIGN', 'OPENBANKING_INQUIRY', 'OPENBANKING_WITHDRAW']);
  assert.deepEqual(takeTermsRead(me), ['b@2', 'c@3']);
  assert.deepEqual(takeTermsRead(me), []);
});

test('4번을 읽으면 F1c 의 두 줄 모두', () => {
  openTermsReading(me, BANK);
  finishTermsReading(['OPENBANKING_INQUIRY', 'OPENBANKING_WITHDRAW']);
  assert.deepEqual(takeTermsRead(me), ['d@1', 'e@1']);
});

test('「확인」 없이 뒤로 가면 아무것도 없다', () => {
  openTermsReading(me, SIGNUP);
  assert.deepEqual(takeTermsRead(me), []);
  // 비운 뒤 늦게 온 「확인」도 남지 않는다
  finishTermsReading(['SERVICE']);
  assert.deepEqual(takeTermsRead(me), []);
});

test('연 화면이 아니면 받지 못하고, 남기지도 않는다', () => {
  openTermsReading(me, SIGNUP);
  finishTermsReading(['SERVICE']);
  assert.deepEqual(takeTermsRead({}), []);
  assert.deepEqual(takeTermsRead(me), []);
});

test('세션이 바뀌면 지운다', async () => {
  openTermsReading(me, SIGNUP);
  finishTermsReading(['SERVICE']);
  await clearTokens();
  assert.deepEqual(takeTermsRead(me), []);
});
