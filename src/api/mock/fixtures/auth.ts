// 로그인(auth) 목업 데이터, 주인 탁유진
// 모양: API 명세 초안 v0.6.15 API-USR-11 POST /auth/login 응답(LoginResponse).
// 목업 계정은 내 정보 목업(user.ts)의 박도윤 하나다. 아이디는 doyunMe.loginId 를 그대로 쓴다.
// 비밀번호는 목업 전용 시험 값이다(실제 계정과 상관없음). 가입 규칙(8자 이상, 영문 소문자, 숫자, 특수문자)을 지킨다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { LoginRequest, LoginResponse } from '../../../types/index.ts';
import { doyunMe } from './user.ts';

/** 목업에서 로그인되는 아이디와 비밀번호(시험 값) */
export const MOCK_LOGIN: LoginRequest = { loginId: doyunMe.loginId, password: 'barobaro1!' };

/** F-USR-03: 아이디와 비밀번호 중 어느 쪽이 틀렸는지 구분하지 않는다 */
export const LOGIN_FAILED_MESSAGE = '아이디나 비밀번호가 맞지 않아요.';

/** 목업 글. 실제 글은 서버가 준다(명세에 글이 없음, src/api/MISSING.md) */
export const LOGIN_RATE_LIMITED_MESSAGE = '로그인을 너무 많이 시도했어요. 잠시 뒤 다시 해 주세요.';

const MOCK_TOKENS: LoginResponse['tokens'] = {
  accessToken: 'mock-access-token',
  accessTokenExpiresAt: '2027-02-19T10:15:00+09:00',
  refreshToken: 'mock-refresh-token',
  refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00',
};

/**
 * API-USR-11 로그인.
 * - 아이디와 비밀번호가 목업 계정과 같으면 ACTIVE(nextStep=NONE)
 * - 「주계좌 없음」 스위치가 켜져 있으면 가입 대기(PENDING, nextStep=ACCOUNT): 주계좌 선택(F1c)부터 이어간다(F-USR-03)
 * - 다르면 LOGIN_FAILED(401). 어느 쪽이 틀렸는지 알려 주지 않는다
 * - 「로그인 너무 많이 시도」 스위치: 맞게 넣어도 RATE_LIMITED(429)
 * - 「다른 기기 로그인 끊음」 스위치: ACTIVE 응답의 replacedOtherDevice=true → F1g 토스트 「다른 기기의 로그인을 끊었어요」
 */
export function mockLogin(flags: DevFlags, body: LoginRequest): LoginResponse {
  if (body.loginId !== MOCK_LOGIN.loginId || body.password !== MOCK_LOGIN.password) {
    // mock/index.ts 의 mockFail 은 '@/' 별칭을 써서 node 테스트에서 못 읽는다. 같은 모양(apiError)으로 던진다
    throw apiError('LOGIN_FAILED', LOGIN_FAILED_MESSAGE, 401);
  }
  if (flags.loginRateLimited) throw apiError('RATE_LIMITED', LOGIN_RATE_LIMITED_MESSAGE, 429);
  if (flags.noMainAccount) {
    // 가입 전용 토큰은 다른 기기 세션을 끊지 않는다(한 기기 정책은 ACTIVE 일반 토큰에만, API-USR-11 설명)
    return { tokens: MOCK_TOKENS, status: 'PENDING', nextStep: 'ACCOUNT', replacedOtherDevice: false };
  }
  return { tokens: MOCK_TOKENS, status: 'ACTIVE', nextStep: 'NONE', replacedOtherDevice: flags.loginReplacedDevice };
}
