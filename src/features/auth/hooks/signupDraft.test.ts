import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clearTokens, configureSessionStorage, createMemoryStorage, saveTokens } from '../../../lib/session.ts';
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

test('로그인이나 로그아웃으로 세션이 바뀌면 고른 계좌와 동의를 지운다(다른 사람 초안이 PIN 화면으로 가지 않게)', async () => {
  configureSessionStorage(createMemoryStorage());
  const consents = [{ termsId: 't1', version: 'v1', agreed: true as const }];
  saveSignupDraft({ account, consents });
  await saveTokens({ accessToken: 'a', refreshToken: 'r', accessTokenExpiresAt: '2027-01-01T00:00:00+09:00', refreshTokenExpiresAt: '2027-01-02T00:00:00+09:00' });
  assert.equal(readSignupDraft(), null);
  saveSignupDraft({ account, consents });
  await clearTokens();
  assert.equal(readSignupDraft(), null);
});
