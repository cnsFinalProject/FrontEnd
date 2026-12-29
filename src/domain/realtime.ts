// 실시간 소식(명세 RT-01~16)의 본문을 읽고, 이미 본 옛 소식인지 가리는 셈, 주인 탁유진 (4.1.5)
// 본문은 {type, contractId, version} 뿐이라 화면 값은 늘 REST 로 다시 읽는다. 다시 읽는 곳은 src/api/realtime.ts.

import type { RealtimeSignal } from '../types/index.ts';

/** 소식 본문. 깨졌거나 모양이 다르면 null(조용히 버린다). 모르는 type 은 받는다. version 은 비어 오면 null 로 본다 */
export function readSignal(body: string): RealtimeSignal | null {
  try {
    const { type, contractId, version = null } = JSON.parse(body) as Record<string, unknown>;
    if (typeof type !== 'string' || !Number.isSafeInteger(contractId) || Number(contractId) < 1) return null;
    if (version !== null && !Number.isSafeInteger(version)) return null;
    return { type, contractId: contractId as number, version: version as number | null };
  } catch {
    return null;
  }
}

/**
 * 한 약속에 온 소식들이 모두 읽어 둔 상세(readVersion)보다 앞선 때의 것인지. 그러면 그 약속은 다시 읽지 않는다.
 * 같은 version 은 읽는다(한 version 안에서도 서명, 문서가 바뀐다). version 이 없는 소식(갚기, 연체)은 비교할 수 없어 읽는다
 */
export function isOldNews(versions: readonly (number | null)[], readVersion: number | undefined): boolean {
  return readVersion !== undefined && versions.every((version) => version !== null && version < readVersion);
}
