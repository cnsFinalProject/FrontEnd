import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clearSignupDraft, readSignupDraft, saveSignupDraft } from './signupDraft.ts';

const account = { accountRef: 'acc-1', bankCode: '088', bankName: '모의은행', productName: '모의은행 입출금', maskedNumber: '110-***-482910' };

test('고른 계좌와 동의를 두었다가 읽고 지운다', () => {
  assert.equal(readSignupDraft(), null);
  const consents = [{ termsId: 't1', version: 'v1', agreed: true as const }];
  saveSignupDraft({ account, consents });
  consents.pop();
  assert.equal(readSignupDraft()?.account.accountRef, 'acc-1');
  assert.equal(readSignupDraft()?.consents.length, 1);
  clearSignupDraft();
  assert.equal(readSignupDraft(), null);
});
