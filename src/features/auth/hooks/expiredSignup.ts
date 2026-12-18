// 가입 대기 기한 지남(SIGNUP_EXPIRED) 뒤 어디로 갈지, 주인 탁유진
// F1c 주계좌 후보 읽기와 F1d 가입 완료가 같이 쓴다. 이 파일은 node --test 로도 읽는다.

import { clearTokensIf, hasSession } from '../../../lib/session.ts';

/**
 * 가입 전용 토큰을 지우고 갈 곳을 고른다. sessionAt 은 그 요청을 보낸(화면을 연) 세션의 차례 번호.
 * - login: 그 세션의 토큰을 지웠거나, 기기 저장소에서 못 지웠거나(메모리 토큰은 남아 다시 로그아웃할 때 쓴다), 그사이 로그아웃해 세션이 없음 → F1a
 * - home: 그사이 다른 계정으로 로그인함. 그 계정 토큰은 지우지 않고 그 계정의 홈으로(PR #37 코드레빗)
 */
export async function leaveExpiredSignup(sessionAt: number): Promise<'login' | 'home'> {
  let cleared: boolean;
  try {
    cleared = await clearTokensIf(sessionAt);
  } catch {
    return 'login';
  }
  if (cleared) return 'login';
  return (await hasSession()) ? 'home' : 'login';
}
