// 가입을 멈춘 뒤(기한 지남, 그사이 다른 계정 로그인이나 로그아웃) 어디로 갈지, 주인 탁유진
// F1c 주계좌 후보 읽기와 F1d 가입 완료가 같이 쓴다. 이 파일은 node --test 로도 읽는다.

import { clearTokensIf, hasSession } from '../../../lib/session.ts';

/**
 * 가입을 멈춘 뒤 갈 곳.
 * - login: F1a 로그인
 * - home: 지금 세션 계정의 홈
 * - account: 지금 세션 계정이 가입 대기라 그 계정의 F1c(로그인 뒤 갈 곳과 같음, routeAfterLogin)
 */
export type SignupExit = 'login' | 'home' | 'account';

/** 지금 세션 계정의 상태를 읽는 함수(화면은 내 정보 getMe 를 넘긴다). 테스트는 가짜를 넘긴다 */
export type ReadStatus = () => Promise<{ status: string }>;

/**
 * 그사이 세션이 바뀐 뒤(다른 계정 로그인, 로그아웃) 지금 세션이 갈 곳.
 * 세션이 없으면 login. 있으면 그 계정 상태로 고른다: 가입 대기(PENDING)면 account(F1c), 그 밖에는 home.
 * 상태를 못 읽으면(인터넷 끊김 등) home 으로 두고, 홈이 다시 읽는다(PR #37 코드레빗)
 */
export async function placeOfCurrentSession(readStatus: ReadStatus): Promise<SignupExit> {
  if (!(await hasSession())) return 'login';
  try {
    return (await readStatus()).status === 'PENDING' ? 'account' : 'home';
  } catch {
    return 'home';
  }
}

/**
 * 가입 대기 기한 지남(SIGNUP_EXPIRED): 가입 전용 토큰을 지우고 갈 곳을 고른다. sessionAt 은 그 요청을 보낸(화면을 연) 세션의 차례 번호.
 * - login: 그 세션의 토큰을 지웠거나, 기기 저장소에서 못 지웠거나(메모리 토큰은 남아 다시 로그아웃할 때 쓴다), 그사이 로그아웃해 세션이 없음 → F1a
 * - home, account: 그사이 다른 계정으로 로그인함. 그 계정 토큰은 지우지 않고 그 계정이 갈 곳으로(placeOfCurrentSession, PR #37 코드레빗)
 */
export async function leaveExpiredSignup(sessionAt: number, readStatus: ReadStatus): Promise<SignupExit> {
  let cleared: boolean;
  try {
    cleared = await clearTokensIf(sessionAt);
  } catch {
    return 'login';
  }
  if (cleared) return 'login';
  return placeOfCurrentSession(readStatus);
}

/**
 * 보낸 세션이 서버에서 끝났을 때(401, SESSION_REPLACED) 갈 곳. 고르는 규칙은 leaveExpiredSignup 과 같다.
 * login 이면 그 세션의 토큰을 지웠거나(못 지웠어도) 세션이 없다. home, account 면 그사이 로그인한 다른 계정이 갈 곳(F10b 계좌 등록, PR #39 리뷰)
 */
export const leaveEndedSession = leaveExpiredSignup;
