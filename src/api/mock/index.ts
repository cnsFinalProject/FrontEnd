// 목업 틀 · 주인: 진성민
// 모든 목업 함수는 mockCall 로 감싼다. 300ms 지연, devState 반영.

import { apiError } from '@/api/client';
import { onSessionChange, sessionGeneration } from '@/lib/session';
import { reportSessionEnd } from '@/lib/sessionEnd';
import { getDevFlags, type DevFlags, useDevState } from '@/store/devState';

/** 로딩 화면 확인용 지연. 팀 공통 300ms */
export const MOCK_DELAY_MS = 300;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// 세션이 끝나거나 새로 로그인하면 아래 두 스위치를 끈다. 켜 둔 채면 다시 로그인하자마자 또 로그아웃된다
onSessionChange(() => {
  const { sessionReplaced, sessionEnded } = getDevFlags();
  if (sessionReplaced || sessionEnded) useDevState.setState({ sessionReplaced: false, sessionEnded: false });
});

/**
 * 목업 응답을 만든다.
 * - 「네트워크 오류」 스위치가 켜져 있으면 NETWORK_ERROR 로 실패
 * - 「다른 기기에서 로그인됨」, 「로그인 끝남」 스위치면 실제 요청(client.ts)처럼 401 로 실패하고 세션 끝을 알린다.
 *   로그인 전 API(로그인, 가입, 계정 찾기)는 auth: false 를 넘겨 막히지 않는다(client.ts 의 auth 와 같음)
 * - resolve 안에서 flags 를 보고 예외 응답(빈 목록, 연체 등)을 만들거나 mockFail 로 실패시킨다
 * - 돌려주는 값은 깊은 복사본이라 화면에서 고쳐도 원본 fixture 는 그대로다
 */
export async function mockCall<T>(resolve: (flags: DevFlags) => T, { auth = true }: { auth?: boolean } = {}): Promise<T> {
  const generation = sessionGeneration();
  await wait(MOCK_DELAY_MS);
  const flags = getDevFlags();
  if (flags.networkError) {
    throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
  }
  if (auth && (flags.sessionReplaced || flags.sessionEnded)) {
    const replaced = flags.sessionReplaced === true;
    reportSessionEnd({ generation, replaced });
    throw replaced ? apiError('SESSION_REPLACED', '다른 기기에서 로그인해 로그아웃됐어요.', 401) : apiError('UNAUTHENTICATED', '로그인이 필요해요.', 401);
  }
  // Hermes 에 structuredClone 이 없을 수 있어 JSON 으로 복사한다(목업 데이터는 JSON 값만 쓴다)
  // 돌려줄 값이 없는 요청(로그아웃, 비밀번호 재설정)은 undefined 를 그대로 준다(JSON.parse(undefined) 는 던진다)
  const value = resolve(flags);
  return (value === undefined ? value : JSON.parse(JSON.stringify(value))) as T;
}

/** resolve 안에서 실패 응답을 흉내 낼 때 */
export function mockFail(code: string, message: string, status = 400): never {
  throw apiError(code, message, status);
}
