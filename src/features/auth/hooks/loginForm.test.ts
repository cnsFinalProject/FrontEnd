import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apiError } from '../../../api/client.ts';
import { canSubmitLogin, LOGIN_FAILED_TEXT, LOGIN_UNKNOWN_TEXT, loginErrorText, routeAfterLogin, toLoginRequest } from './loginForm.ts';

test('F1g 로그인 버튼: 두 칸이 다 차야 켜진다', () => {
  assert.equal(canSubmitLogin('', ''), false);
  assert.equal(canSubmitLogin('doyun99', ''), false);
  assert.equal(canSubmitLogin('', 'pw'), false);
  assert.equal(canSubmitLogin('   ', 'pw'), false);
  assert.equal(canSubmitLogin('doyun99', 'pw'), true);
  // 비밀번호는 공백도 글자로 센다(서버가 판단)
  assert.equal(canSubmitLogin('doyun99', ' '), true);
});

test('F1g 보낼 값: 아이디 앞뒤 공백만 떼고 비밀번호는 그대로', () => {
  assert.deepEqual(toLoginRequest('  doyun99 ', ' pw 1 '), { loginId: 'doyun99', password: ' pw 1 ' });
});

test('F1g 오류 글: LOGIN_FAILED 는 피그마 글, 나머지는 서버 글(끝 마침표 뗌)', () => {
  assert.equal(loginErrorText(apiError('LOGIN_FAILED', '아무 글', 401)), LOGIN_FAILED_TEXT);
  assert.equal(loginErrorText(apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0)), '인터넷 연결을 확인해 주세요');
  assert.equal(loginErrorText(apiError('RATE_LIMITED', '  ', 429)), LOGIN_UNKNOWN_TEXT);
  assert.equal(loginErrorText(new Error('x')), LOGIN_UNKNOWN_TEXT);
  assert.equal(loginErrorText(undefined), LOGIN_UNKNOWN_TEXT);
});

test('F1g 로그인 뒤 갈 곳: 가입을 덜 마쳤으면(PENDING) 주계좌 선택 F1c, 아니면 홈', () => {
  assert.equal(routeAfterLogin({ status: 'PENDING' }), '/(auth)/account');
  assert.equal(routeAfterLogin({ status: 'ACTIVE' }), '/(tabs)/home');
});
