// F2c 를 열 때 이 기기의 로그인 상태, 주인 진성민
// 토큰이 있는지만 보면 가를 수 없는 두 세션을 차례 번호(src/lib/session.ts)로 적어 둔다. 새로 로그인하거나 토큰을 지우면 번호가 올라 표시도 풀린다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { clearTokensIf, hasSession, sessionGeneration } from '../../../../../lib/session.ts';

/** 401 을 받았는데 기기 저장소에서 토큰을 못 지운 세션 */
let endedIn: number | null = null;
/** 로그인이 도는 중에 화면을 닫아 F1c 로 보내지 못한, 가입을 덜 마친 세션 */
let signupIn: number | null = null;

/** 로그인이 풀린 지금 세션의 토큰을 지운다. 못 지우면 적어 두어, 다시 열 때 이 세션으로 초대를 읽지 않고 지우기를 다시 한다 */
export async function endOpenSession(): Promise<void> {
  const generation = sessionGeneration();
  try {
    await clearTokensIf(generation);
  } catch {
    endedIn = generation;
  }
}

/** 화면이 닫힌 뒤 끝난 로그인이 가입을 덜 마친 계정이었다고 적어 둔다 */
export function noteSignupSession(): void {
  signupIn = sessionGeneration();
}

/** none = 로그인 전(s1), signup = 가입을 덜 마침(F1c 로), member = 초대를 읽는다 */
export type OpenSession = 'none' | 'signup' | 'member';

export async function readOpenSession(): Promise<OpenSession> {
  if (!(await hasSession())) return 'none';
  const generation = sessionGeneration();
  if (generation === endedIn) {
    await endOpenSession();
    // 지우는 사이 다른 로그인이 끝났으면 그 세션으로 다시 본다
    return sessionGeneration() !== generation && (await hasSession()) ? 'member' : 'none';
  }
  return generation === signupIn ? 'signup' : 'member';
}
