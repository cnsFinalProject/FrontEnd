// 「연결 18:40」 시각 규칙(순수 함수), F2a(띄운 쪽)와 F2d(찍은 쪽)가 같이 쓴다. 주인 진성민
// 사용자 12.17 결정: 연결 시각은 connectedAt(두 사람 확인이 끝나 협상 중이 된 시각, API v0.6.30) 하나로 맞춘다.
// connectedAt 은 협상 전(PEER_JOINED, PEER_CONFIRMED)에는 null 이라 그때는 joinedAt(상대가 붙은 시각)을 보인다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail } from '../../../types/index.ts';

/**
 * 「연결 HH:MM」에 쓸 시각(ISO). connectedAt ?? joinedAt.
 * joinedAt 은 상세에 없으면 찍기 응답(API-CTR-06 joinedAt, 찍은 직후 상세를 읽기 전)의 값을 쓴다. 둘 다 없으면 null(줄을 숨김)
 */
export function connectedTimeOf(
  detail: Partial<Pick<ContractDetail, 'connectedAt' | 'joinedAt'>> | undefined,
  scannedJoinedAt: string | null = null,
): string | null {
  return detail?.connectedAt ?? detail?.joinedAt ?? scannedJoinedAt;
}
