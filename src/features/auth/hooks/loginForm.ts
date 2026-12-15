// F1g 아이디로 로그인 입력 규칙과 오류 글, 주인 탁유진
// React Native 를 불러오지 않는 순수 함수라 옆의 loginForm.test.ts 로 검사한다(docs/structure.md 7-5절).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { isApiError } from '../../../api/client.ts';

/** 피그마 F1g 「틀렸을 때 (화면 조각)」 1649:509. 아이디와 비밀번호 중 어느 쪽이 틀렸는지 구분하지 않는다(F-USR-03) */
export const LOGIN_FAILED_TEXT = '아이디나 비밀번호가 맞지 않아요';

/** 로그인이 끝난 뒤 갈 곳. 가입을 덜 마친 계정(PENDING)은 홈 대신 남은 가입 단계(주계좌 선택 F1c)부터(F-USR-03) */
export function routeAfterLogin(result: { status: string }): '/(auth)/account' | '/(tabs)/home' {
  return result.status === 'PENDING' ? '/(auth)/account' : '/(tabs)/home';
}

/** 서버가 글을 주지 않았을 때 */
export const LOGIN_UNKNOWN_TEXT = '로그인하지 못했어요. 잠시 뒤 다시 해 주세요';

/**
 * 「로그인」 버튼을 켤지. 두 칸이 다 차야 켠다(앞뒤 공백만 있는 아이디는 빈칸).
 * 아이디, 비밀번호 형식은 서버가 판단한다. 앱은 형식으로 막지 않는다.
 */
export function canSubmitLogin(loginId: string, password: string): boolean {
  return loginId.trim().length > 0 && password.length > 0;
}

/** 보낼 값. 아이디 앞뒤 공백만 뗀다. 비밀번호는 손대지 않는다 */
export function toLoginRequest(loginId: string, password: string): { loginId: string; password: string } {
  return { loginId: loginId.trim(), password };
}

/**
 * 실패를 비밀번호 칸 아래 한 줄로 바꾼다.
 * - LOGIN_FAILED: 피그마 글 그대로
 * - 그 밖(탈퇴한 계정, 너무 많이 시도, 가입 기한 지남, 네트워크): 서버나 client.ts 가 준 글. 끝의 마침표는 피그마 오류 글처럼 뗀다
 */
// TODO(팀결정): SIGNUP_EXPIRED 는 명세(API-USR-11)에 「가입 재시작 안내」라고만 있고 피그마에 화면이 없다. 정해질 때까지 서버 글을 칸 아래에 보여 준다
export function loginErrorText(error: unknown): string {
  if (!isApiError(error)) return LOGIN_UNKNOWN_TEXT;
  if (error.code === 'LOGIN_FAILED') return LOGIN_FAILED_TEXT;
  const message = error.message.trim().replace(/\.$/, '');
  return message.length > 0 ? message : LOGIN_UNKNOWN_TEXT;
}
