import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { doyunMe, mockAccountCandidates, mockLinkKakao, mockMe, mockRegisterAccount, mockSetPrimaryAccount, resetUserMock } from './user.ts';

const off = { noMainAccount: false, noAccountCandidates: false, accountRegisterFail: false, kakaoAlreadyLinked: false } as DevFlags;

test('내 정보 목업: 「주계좌 없음」이면 가입 대기(PENDING, nextStep=ACCOUNT)이고 primaryAccount 는 null (F2a a0)', () => {
  resetUserMock();
  assert.equal(mockMe(off), doyunMe);
  const pending = mockMe({ ...off, noMainAccount: true });
  assert.equal(pending.status, 'PENDING');
  assert.equal(pending.nextStep, 'ACCOUNT');
  assert.equal(pending.primaryAccount, null);
  // 계좌번호는 가린 값만
  assert.match(doyunMe.primaryAccount?.maskedNumber ?? '', /\*/);
});

test('계좌 등록(API-TR-11 CHANGE) 전에는 CHANGE 후보가 없고, 등록하면 B 가 생긴다. 몇 번 불러도 같고 reset 이면 처음으로', () => {
  resetUserMock();
  assert.deepEqual(mockAccountCandidates(off, 'CHANGE').items, []);
  assert.deepEqual(mockRegisterAccount(off, { purpose: 'CHANGE' }), { mode: 'MOCK', registered: true, authorizeUrl: null, state: null, expiresAt: null });
  assert.deepEqual(mockRegisterAccount(off, { purpose: 'CHANGE' }), { mode: 'MOCK', registered: true, authorizeUrl: null, state: null, expiresAt: null });
  assert.deepEqual(
    mockAccountCandidates(off, 'CHANGE').items.map((account) => account.accountRef),
    ['acc-doyun-02'],
  );
  resetUserMock();
  assert.deepEqual(mockAccountCandidates(off, 'CHANGE').items, []);
});

test('계좌 등록 실패 스위치: UPSTREAM_UNAVAILABLE(503)이고 후보는 그대로 비어 있다 (F10b a2)', () => {
  resetUserMock();
  assert.throws(() => mockRegisterAccount({ ...off, accountRegisterFail: true }, { purpose: 'CHANGE' }), { code: 'UPSTREAM_UNAVAILABLE', status: 503 });
  assert.deepEqual(mockAccountCandidates(off, 'CHANGE').items, []);
});

test('주계좌 후보(CHANGE)는 지금 주계좌를 빼고, 「바꿀 계좌 없음」이면 빈 목록', () => {
  resetUserMock();
  mockRegisterAccount(off, { purpose: 'CHANGE' });
  const items = mockAccountCandidates(off, 'CHANGE').items;
  assert.deepEqual(
    items.map((account) => account.accountRef),
    ['acc-doyun-02'],
  );
  assert.equal(mockAccountCandidates(off, 'SIGNUP').items.length, 2);
  assert.deepEqual(mockAccountCandidates({ ...off, noAccountCandidates: true }, 'CHANGE').items, []);
  for (const account of mockAccountCandidates(off, 'SIGNUP').items) assert.match(account.maskedNumber, /\*/);
});

test('주계좌를 바꾸면 내 정보와 후보가 새 계좌 기준이 되고, 후보가 아닌 계좌는 ACCOUNT_NOT_CANDIDATE', () => {
  resetUserMock();
  // 등록 전에는 B 도 후보가 아니다
  assert.throws(() => mockSetPrimaryAccount(off, { candidateId: 'acc-doyun-02' }), { code: 'ACCOUNT_NOT_CANDIDATE' });
  mockRegisterAccount(off, { purpose: 'CHANGE' });
  const result = mockSetPrimaryAccount(off, { candidateId: 'acc-doyun-02' });
  assert.equal(result.primaryAccount.bankName, '새솔저축은행');
  assert.equal(result.nextStep, 'NONE');
  assert.equal(mockMe(off).primaryAccount?.accountRef, 'acc-doyun-02');
  assert.deepEqual(
    mockAccountCandidates(off, 'CHANGE').items.map((account) => account.accountRef),
    ['acc-doyun-01'],
  );
  // 지금 주계좌는 후보가 아니다
  assert.throws(() => mockSetPrimaryAccount(off, { candidateId: 'acc-doyun-02' }), { code: 'ACCOUNT_NOT_CANDIDATE' });
  resetUserMock();
  assert.equal(mockMe(off), doyunMe);
});

test('카카오 연동: 되면 내 정보 kakaoLinked=true, 「이미 다른 아이디의 카카오」면 KAKAO_ALREADY_LINKED(409)', () => {
  resetUserMock();
  const body = { authorizationCode: 'mock-code', redirectUri: 'baroborrow://kakao' };
  assert.throws(() => mockLinkKakao({ ...off, kakaoAlreadyLinked: true }, body), { code: 'KAKAO_ALREADY_LINKED', status: 409 });
  assert.equal(mockMe(off).kakaoLinked, false);
  assert.deepEqual(mockLinkKakao(off, body), { kakaoLinked: true });
  assert.equal(mockMe(off).kakaoLinked, true);
  assert.equal(mockMe({ ...off, noMainAccount: true }).kakaoLinked, true);
  resetUserMock();
});
