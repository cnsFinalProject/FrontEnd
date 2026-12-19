// F10b 계좌 등록(API-TR-11 CHANGE)이 401, SESSION_REPLACED 로 끝났을 때 할 일, 주인 탁유진
// 이 파일은 node --test 로도 읽는다.

import { clearTokensIf, sessionGeneration } from '../../../lib/session.ts';

/**
 * - stay: 그사이 로그아웃이나 다른 계정 로그인. 그 세션은 이미 제 화면에 있으므로 화면, 토큰, 불러온 값을 건드리지 않는다
 * - login: 보낸 세션의 토큰을 지웠다. 로그인으로 가고 불러온 값(캐시)도 지운다
 * - loginOnly: 보낸 세션인데 기기 저장소에서 못 지웠다. 로그인으로만 간다(메모리 토큰은 남아 다시 로그아웃할 때 쓴다)
 */
export type RegisterSessionEnd = 'stay' | 'login' | 'loginOnly';

/** sentIn 은 등록을 보낸 때의 세션 차례 번호. 보낸 세션일 때만 그 세션을 끝낸다(PR #39 코드레빗) */
export async function endRegisterSession(sentIn: number): Promise<RegisterSessionEnd> {
  if (sessionGeneration() !== sentIn) return 'stay';
  try {
    // 번호 확인과 지우기 사이에 다른 계정 로그인이 끼면 false(지우지 않음)
    return (await clearTokensIf(sentIn)) ? 'login' : 'stay';
  } catch {
    // 지우기가 실패하면 번호가 오르지 않는다. 그사이 세션이 바뀌었으면 그 세션은 그대로 둔다
    return sessionGeneration() === sentIn ? 'loginOnly' : 'stay';
  }
}
