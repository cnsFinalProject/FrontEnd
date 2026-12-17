// 목업 틀 · 주인: 진성민
// 모든 목업 함수는 mockCall 로 감싼다. 300ms 지연, devState 반영.

import { apiError } from '@/api/client';
import { getDevFlags, type DevFlags } from '@/store/devState';

/** 로딩 화면 확인용 지연. 팀 공통 300ms */
export const MOCK_DELAY_MS = 300;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * 목업 응답을 만든다.
 * - 「네트워크 오류」 스위치가 켜져 있으면 NETWORK_ERROR 로 실패
 * - resolve 안에서 flags 를 보고 예외 응답(빈 목록, 연체 등)을 만들거나 mockFail 로 실패시킨다
 * - 돌려주는 값은 깊은 복사본이라 화면에서 고쳐도 원본 fixture 는 그대로다
 */
export async function mockCall<T>(resolve: (flags: DevFlags) => T): Promise<T> {
  await wait(MOCK_DELAY_MS);
  const flags = getDevFlags();
  if (flags.networkError) {
    throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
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
