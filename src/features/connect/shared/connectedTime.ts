// 「연결 HH:MM」 시각 규칙(순수 함수), F2a(띄운 쪽)와 F2d(찍은 쪽)가 같이 쓴다. 주인 진성민
// 사용자 12.17 결정: 연결 시각은 명세의 connectedAt(두 사람 확인이 끝나 협상 중이 된 시각, API v0.6.30 ContractDetail) 하나만 보인다.
// connectedAt 은 협상 전(PEER_JOINED, PEER_CONFIRMED)에는 null 이라 그 단계(F2a s3, F2d s3)에서는 줄을 숨긴다. joinedAt 으로 대신하지 않는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail } from '../../../types/index.ts';

/** 「연결 HH:MM」에 쓸 시각(ISO). connectedAt 이 없으면(협상 전, 상세를 읽기 전) null 이라 줄을 숨긴다 */
export function connectedTimeOf(detail: Partial<Pick<ContractDetail, 'connectedAt'>> | undefined): string | null {
  return detail?.connectedAt ?? null;
}
