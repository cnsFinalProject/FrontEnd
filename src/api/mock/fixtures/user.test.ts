import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { MOCK_OPENBANKING_TERMS, MOCK_SIGNUP_TERMS, mockAgreeTerms, mockStartSignup, mockSubmitIdentity, resetSignupMock } from './signup.ts';
import {
  doyunMe,
  mockAccountCandidates,
  mockBirthDateOf,
  mockCompleteSignup,
  mockLinkKakao,
  mockMe,
  mockRegisterAccount,
  mockSetPrimaryAccount,
  resetUserMock,
} from './user.ts';

const off = { noMainAccount: false, noAccountCandidates: false, accountRegisterFail: false, kakaoAlreadyLinked: false } as DevFlags;

test('내 정보 목업: 「주계좌 없음」이면 가입 대기(PENDING, nextStep=ACCOUNT)이고 primaryAccount 는 null (F2a a0)', () => {
  resetUserMock();
  assert.deepEqual(mockMe(off), doyunMe);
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
  assert.equal(mockAccountCandidates(off, 'SIGNUP').items.length, 1);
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
  assert.deepEqual(mockMe(off), doyunMe);
});

test('카카오 연동: 되면 내 정보 kakaoLinked=true, 「이미 다른 아이디의 카카오」면 KAKAO_ALREADY_LINKED(409)', () => {
  resetUserMock();
  const body = { accessToken: 'mock-kakao-token' };
  assert.throws(() => mockLinkKakao({ ...off, kakaoAlreadyLinked: true }, body), { code: 'KAKAO_ALREADY_LINKED', status: 409 });
  assert.throws(() => mockLinkKakao(off, { accessToken: '' }), { code: 'KAKAO_AUTH_FAILED', status: 422 });
  assert.equal(mockMe(off).kakaoLinked, false);
  assert.deepEqual(mockLinkKakao(off, body), { kakaoLinked: true });
  assert.equal(mockMe(off).kakaoLinked, true);
  assert.equal(mockMe({ ...off, noMainAccount: true }).kakaoLinked, true);
  resetUserMock();
});

test('가입 완료(API-USR-08): 쉬운 PIN, 다른 PIN, 동의 빠짐을 막고, 되면 ACTIVE 이고 내 정보가 그 사람이 된다', () => {
  resetUserMock();
  resetSignupMock();
  const flags = { ...off } as DevFlags;
  const { tokens } = mockStartSignup(flags, { loginId: 'newbie01', password: 'barobaro1!', passwordConfirm: 'barobaro1!' });
  const agreements = MOCK_SIGNUP_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
  const { identityVerificationId } = mockAgreeTerms(flags, tokens.accessToken, { agreements });
  mockSubmitIdentity(flags, tokens.accessToken, { identityVerificationId });
  assert.equal(mockMe(flags).status, 'PENDING');
  assert.equal(mockMe(flags).loginId, 'newbie01');

  const candidateId = mockAccountCandidates(flags, 'SIGNUP').items[0].accountRef;
  const consents = MOCK_OPENBANKING_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
  const good = '582917';
  assert.throws(() => mockCompleteSignup(flags, { pin: '904125', pinConfirm: '904125', candidateId, consents }), { code: 'PIN_POLICY' });
  assert.throws(() => mockCompleteSignup(flags, { pin: good, pinConfirm: '582916', candidateId, consents }), { code: 'PIN_CONFIRM_MISMATCH' });
  assert.throws(() => mockCompleteSignup(flags, { pin: good, pinConfirm: good, candidateId, consents: consents.slice(0, 1) }), { code: 'CONSENT_REQUIRED', status: 422 });
  assert.throws(() => mockCompleteSignup({ ...flags, signupFinishFail: true }, { pin: good, pinConfirm: good, candidateId, consents }), { code: 'UPSTREAM_UNAVAILABLE' });
  assert.equal(mockMe(flags).status, 'PENDING');

  assert.equal(mockCompleteSignup(flags, { pin: good, pinConfirm: good, candidateId, consents }).status, 'ACTIVE');
  assert.equal(mockMe(flags).status, 'ACTIVE');
  assert.equal(mockMe(flags).primaryAccount?.accountRef, candidateId);
  // 마친 뒤 같은 요청은 401(가입 전용 토큰이 끝남)
  assert.throws(() => mockCompleteSignup(flags, { pin: good, pinConfirm: good, candidateId, consents }), { code: 'UNAUTHENTICATED' });
  resetSignupMock();
});

test('가입 후보: 「은행 답이 늦음」이면 UPSTREAM_UNAVAILABLE(503)', () => {
  assert.throws(() => mockAccountCandidates({ ...off, bankSlow: true }, 'SIGNUP'), { code: 'UPSTREAM_UNAVAILABLE', status: 503 });
});

test('「가입 때 등록된 계좌 없음」: 계좌 등록(API-TR-11 SIGNUP) 전에는 가입 후보가 없고, 등록한 계정에만 생긴다. 가입 완료도 그 계정 후보로 본다 (F1c)', () => {
  resetUserMock();
  const flags = { ...off, noMainAccount: true, signupNoAccount: true };
  const consents = MOCK_OPENBANKING_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
  const finish = () => mockCompleteSignup(flags, { pin: '582917', pinConfirm: '582917', candidateId: 'acc-doyun-01', consents }, 'doyun_park');
  assert.deepEqual(mockAccountCandidates(flags, 'SIGNUP').items, []);
  assert.throws(finish, { code: 'ACCOUNT_NOT_CANDIDATE' });
  assert.throws(() => mockRegisterAccount({ ...flags, accountRegisterFail: true }, { purpose: 'SIGNUP' }), { code: 'UPSTREAM_UNAVAILABLE', status: 503 });
  assert.deepEqual(mockAccountCandidates(flags, 'SIGNUP').items, []);

  mockRegisterAccount(flags, { purpose: 'SIGNUP' }, 'someone_else');
  assert.deepEqual(mockAccountCandidates(flags, 'SIGNUP').items, []);
  assert.deepEqual(mockRegisterAccount(flags, { purpose: 'SIGNUP' }), { mode: 'MOCK', registered: true, authorizeUrl: null, state: null, expiresAt: null });
  assert.deepEqual(mockAccountCandidates(flags, 'SIGNUP').items, mockAccountCandidates(off, 'SIGNUP').items);
  // 가입 등록은 F10b 의 새 계좌를 만들지 않는다
  assert.deepEqual(mockAccountCandidates(off, 'CHANGE').items, []);
  resetUserMock();
  assert.deepEqual(mockAccountCandidates(flags, 'SIGNUP').items, []);
});

test('PIN 규칙에 쓰는 생년월일은 넘긴 계정 것이다(가입한 사람이면 그 사람, 아니면 박도윤)', () => {
  resetUserMock();
  resetSignupMock();
  const flags = { ...off } as DevFlags;
  const { tokens } = mockStartSignup(flags, { loginId: 'newbie02', password: 'barobaro1!', passwordConfirm: 'barobaro1!' });
  const agreements = MOCK_SIGNUP_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
  const { identityVerificationId } = mockAgreeTerms(flags, tokens.accessToken, { agreements });
  mockSubmitIdentity(flags, tokens.accessToken, { identityVerificationId });
  // 지금 로그인은 가입한 newbie02 지만, 박도윤(null)과 모르는 아이디는 박도윤 생년월일
  assert.equal(mockBirthDateOf('newbie02'), mockMe(flags).birthDate);
  assert.notEqual(mockBirthDateOf('newbie02'), doyunMe.birthDate);
  assert.equal(mockBirthDateOf(null), doyunMe.birthDate);
  assert.equal(mockBirthDateOf('someone_else'), doyunMe.birthDate);
});
