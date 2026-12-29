import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountDialog, accountLoadFailure, accountSpot, duplicateBody, finishFailure, identityFailure, isLoginIdValid, previousStep, shouldRegisterByItself, signupStartFailure, signupStepIndex, termsFailure } from './signup.ts';

test('아이디: 4~20자 영문 소문자와 숫자만', () => {
  assert.equal(isLoginIdValid('doyun99'), true);
  assert.equal(isLoginIdValid('abcd'), true);
  assert.equal(isLoginIdValid('a'.repeat(20)), true);
  assert.equal(isLoginIdValid('abc'), false);
  assert.equal(isLoginIdValid('a'.repeat(21)), false);
  assert.equal(isLoginIdValid('doyun_park'), false);
  assert.equal(isLoginIdValid('Doyun99'), false);
  assert.equal(isLoginIdValid('도윤1234'), false);
});

test('단계 번호와 뒤로 가기', () => {
  assert.equal(signupStepIndex('account'), 1);
  assert.equal(signupStepIndex('done'), 5);
  assert.equal(previousStep('account'), null);
  assert.equal(previousStep('identity'), 'guide');
  assert.equal(previousStep('done'), null);
});

test('가입 시작 실패: 쓰는 아이디 a5, 규칙 a6, 확인 다름은 칸', () => {
  assert.equal(signupStartFailure('LOGIN_ID_TAKEN'), 'a5');
  assert.equal(signupStartFailure('PASSWORD_POLICY'), 'a6');
  assert.equal(signupStartFailure('PASSWORD_CONFIRM_MISMATCH'), 'confirm');
  assert.equal(signupStartFailure('NETWORK_ERROR'), 'toast');
});

test('약관 동의 실패: 기한 지남은 처음부터, 버전 바뀜은 다시 받기', () => {
  assert.equal(termsFailure('SIGNUP_EXPIRED'), 'expired');
  assert.equal(termsFailure('UNAUTHENTICATED'), 'lost');
  assert.equal(termsFailure('TERMS_VERSION_MISMATCH'), 'reload');
  assert.equal(termsFailure(undefined), 'toast');
});

test('가입 요청 토큰이 만료되면(TOKEN_EXPIRED) 가입 기한 지남과 같다. 본인인증 확인 결과를 모르는 채면 로그인으로', () => {
  assert.equal(termsFailure('TOKEN_EXPIRED'), termsFailure('SIGNUP_EXPIRED'));
  assert.equal(identityFailure('TOKEN_EXPIRED'), identityFailure('SIGNUP_EXPIRED'));
  assert.equal(termsFailure('TOKEN_EXPIRED', true), 'lost');
  assert.equal(identityFailure('TOKEN_EXPIRED', true), 'lost');
  // 다른 답은 그대로
  assert.equal(identityFailure('SIGNUP_EXPIRED', true), 'expired');
  assert.equal(identityFailure('TIMEOUT', true), 'a8');
});

test('본인인증 확인 실패를 피그마 알림창으로', () => {
  assert.equal(identityFailure('UPSTREAM_UNAVAILABLE'), 'a8');
  assert.equal(identityFailure('NETWORK_ERROR'), 'a8');
  assert.equal(identityFailure('TIMEOUT'), 'a8');
  assert.equal(identityFailure('HTTP_504'), 'a8');
  assert.equal(identityFailure('IDENTITY_NOT_VERIFIED'), 'a2');
  assert.equal(identityFailure('UNDERAGE'), 'a3');
  assert.equal(identityFailure('DUPLICATE_IDENTITY'), 'a4');
  assert.equal(identityFailure('LOGIN_ID_TAKEN'), 'a5');
  assert.equal(identityFailure('SIGNUP_EXPIRED'), 'expired');
  assert.equal(identityFailure('UNAUTHENTICATED'), 'lost');
  assert.equal(identityFailure('SESSION_SAVE_FAILED'), 'lost');
  assert.equal(identityFailure('TERMS_REQUIRED'), 'terms');
  assert.equal(identityFailure('SOMETHING'), 'toast');
});

test('a4 본문: 가린 아이디가 있으면 넣는다', () => {
  assert.match(duplicateBody('doy****'), /아이디 doy\*\*\*\*로 로그인해 주세요/);
  assert.match(duplicateBody(undefined), /가입한 아이디로/);
});

test('F1c 후보 실패: 503, 연결 끊김은 a2, 기한 지남, 401 은 따로', () => {
  assert.equal(accountLoadFailure('UPSTREAM_UNAVAILABLE'), 'a2');
  assert.equal(accountLoadFailure('NETWORK_ERROR'), 'a2');
  assert.equal(accountLoadFailure(undefined), 'a2');
  assert.equal(accountLoadFailure('SIGNUP_EXPIRED'), 'expired');
  assert.equal(accountLoadFailure('UNAUTHENTICATED'), 'lost');
  assert.equal(accountLoadFailure('SESSION_REPLACED'), 'replaced');
  assert.equal(accountLoadFailure('VALIDATION_FAILED'), 'toast');
});

test('F1c 계좌 등록을 저절로 보낼 때: 새로 읽은 후보가 0개이고, 이 화면에서 아직 보내거나 계좌를 보인 적이 없을 때만', () => {
  assert.equal(shouldRegisterByItself({ loaded: true, count: 0, used: false }), true);
  assert.equal(shouldRegisterByItself({ loaded: true, count: 0, used: true }), false);
  assert.equal(shouldRegisterByItself({ loaded: true, count: 1, used: false }), false);
  assert.equal(shouldRegisterByItself({ loaded: false, count: 0, used: false }), false);
});

test('F1c 계좌 자리: 계좌가 있으면 언제나 계좌, 등록하거나 읽는 중이면 불러오는 모양, 읽기 실패와 계좌 없음은 따로', () => {
  const idle = { count: 0, registering: false, reading: false, failed: false };
  assert.equal(accountSpot(idle), 'none');
  assert.equal(accountSpot({ ...idle, failed: true }), 'loadFailed');
  assert.equal(accountSpot({ ...idle, reading: true, failed: true }), 'loading');
  assert.equal(accountSpot({ ...idle, registering: true }), 'loading');
  assert.equal(accountSpot({ count: 1, registering: true, reading: true, failed: true }), 'account');
});

test('F1c 알림창은 하나만: 등록하는 동안 없음, a3 과 a2 가 같이 있으면 a3', () => {
  assert.equal(accountDialog({ registering: false, registerFailed: false, slow: false }), null);
  assert.equal(accountDialog({ registering: false, registerFailed: false, slow: true }), 'a2');
  assert.equal(accountDialog({ registering: false, registerFailed: true, slow: true }), 'a3');
  assert.equal(accountDialog({ registering: true, registerFailed: true, slow: true }), null);
});

test('F1d 가입 완료 실패: PIN 은 a1 a2, 계좌와 동의는 F1c, 그 밖은 a4', () => {
  assert.equal(finishFailure('PIN_POLICY'), 'a1');
  assert.equal(finishFailure('PIN_CONFIRM_MISMATCH'), 'a2');
  assert.equal(finishFailure('CONSENT_REQUIRED'), 'consent');
  assert.equal(finishFailure('ACCOUNT_NOT_CANDIDATE'), 'account');
  assert.equal(finishFailure('ACCOUNT_OWNER_MISMATCH'), 'account', '옛 이름');
  assert.equal(finishFailure('SIGNUP_EXPIRED'), 'expired');
  assert.equal(finishFailure('UNAUTHENTICATED'), 'lost');
  assert.equal(finishFailure('UPSTREAM_UNAVAILABLE'), 'a4');
  // 응답을 못 받으면 다시 보내지 않는다(결과 모름 → 로그인으로 확인)
  assert.equal(finishFailure('NETWORK_ERROR'), 'unknown');
  assert.equal(finishFailure('TIMEOUT'), 'unknown');
  assert.equal(finishFailure('SIGNUP_SUPERSEDED'), 'superseded');
  // Gateway 502, 504 가 본문에 UPSTREAM_UNAVAILABLE 을 실어도 결과 모름(다시 보내지 않음), 503 은 다시 시도
  assert.equal(finishFailure('UPSTREAM_UNAVAILABLE', 502), 'unknown');
  assert.equal(finishFailure('UPSTREAM_UNAVAILABLE', 504), 'unknown');
  assert.equal(finishFailure('UPSTREAM_UNAVAILABLE', 503), 'a4');
  assert.equal(finishFailure('HTTP_502', 502), 'unknown');
  // 401 은 본문 코드가 없어도(공용 요청 헬퍼의 HTTP_401) 로그인으로 잇는다. 끝난 토큰으로 다시 보내는 a4 가 뜨지 않게(PR #37 코드레빗)
  assert.equal(finishFailure('HTTP_401', 401), 'lost');
  assert.equal(finishFailure(undefined, 401), 'lost');
  // PIN 을 보낼 주소가 https 가 아니면 보내기 전에 막혀서 a4(다시 시도해도 안전)
  assert.equal(finishFailure('INSECURE_API_BASE'), 'a4');
});
