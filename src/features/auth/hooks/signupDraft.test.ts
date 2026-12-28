import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clearTokens, configureSessionStorage, createMemoryStorage, saveTokens, sessionGeneration } from '../../../lib/session.ts';
import { clearSignupDraft, isCurrentSignupDraft, readSignupDraft, saveSignupDraft } from './signupDraft.ts';

const account = { accountRef: 'acc-1', bankCode: '088', bankName: '모의은행', productName: '모의은행 입출금', maskedNumber: '110-***-482910' };

test('고른 계좌와 동의를 두었다가 읽고 지운다', () => {
  assert.equal(readSignupDraft(), null);
  const consents = [{ termsId: 't1', version: 'v1', agreed: true as const }];
  saveSignupDraft({ account, consents }, sessionGeneration());
  consents.pop();
  assert.equal(readSignupDraft()?.account.accountRef, 'acc-1');
  assert.equal(readSignupDraft()?.consents.length, 1);
  clearSignupDraft();
  assert.equal(readSignupDraft(), null);
});

test('로그인이나 로그아웃으로 세션이 바뀌면 고른 계좌와 동의를 지운다(다른 사람 초안이 PIN 화면으로 가지 않게)', async () => {
  configureSessionStorage(createMemoryStorage());
  const consents = [{ termsId: 't1', version: 'v1', agreed: true as const }];
  saveSignupDraft({ account, consents }, sessionGeneration());
  await saveTokens({ accessToken: 'a', refreshToken: 'r', accessTokenExpiresAt: '2027-01-01T00:00:00+09:00', refreshTokenExpiresAt: '2027-01-02T00:00:00+09:00' }, 'ACTIVE');
  assert.equal(readSignupDraft(), null);
  saveSignupDraft({ account, consents }, sessionGeneration());
  await clearTokens();
  assert.equal(readSignupDraft(), null);
});

const tokens = { accessToken: 'a', refreshToken: 'r', accessTokenExpiresAt: '2027-01-01T00:00:00+09:00', refreshTokenExpiresAt: '2027-01-02T00:00:00+09:00' };

test('이전 세션에서 시작한 「주계좌 등록」이 늦게 끝나면 표를 두지 않는다(지운 표가 되살아나지 않게)', async () => {
  configureSessionStorage(createMemoryStorage());
  const consents = [{ termsId: 't1', version: 'v1', agreed: true as const }];
  const startedIn = sessionGeneration();
  await saveTokens(tokens, 'ACTIVE');
  assert.equal(saveSignupDraft({ account, consents }, startedIn), false);
  assert.equal(readSignupDraft(), null);
  assert.equal(saveSignupDraft({ account, consents }, sessionGeneration()), true);
  assert.equal(readSignupDraft()?.account.accountRef, 'acc-1');
  clearSignupDraft();
});

test('F1d 가 들고 있던 표는 세션이 바뀌면 지금 표가 아니다(보내기 전에 막음)', async () => {
  configureSessionStorage(createMemoryStorage());
  const consents = [{ termsId: 't1', version: 'v1', agreed: true as const }];
  saveSignupDraft({ account, consents }, sessionGeneration());
  const held = readSignupDraft();
  assert.equal(isCurrentSignupDraft(held), true);
  await saveTokens(tokens, 'ACTIVE');
  assert.equal(isCurrentSignupDraft(held), false);
  saveSignupDraft({ account, consents }, sessionGeneration());
  assert.equal(isCurrentSignupDraft(held), false);
  assert.equal(isCurrentSignupDraft(null), false);
  clearSignupDraft();
});
