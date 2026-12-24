// 변경 요청의 새 차용증에 내가 서명했는지. 7m 화면 고르기(bundleReceived)와 약속 상세 타일(contractDetail changeTile)이 같이 쓴다. 주인 탁유진(18번)
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail } from '../types/index.ts';

/**
 * 내가 새 차용증에 서명했는지. 상세의 document 가 새 판을 가리킬 때만 서명 목록을 믿는다(옛 차용증 서명을 새 서명으로 보지 않게).
 * 새 판을 모르거나 아직 옛 판이면 할 일로 본다: WAIT_CHANGE 면 서명함, 그 밖(SIGN_CHANGE 등)은 아직(src/api/MISSING.md)
 */
export function signedByMe(detail: Pick<ContractDetail, 'myRole' | 'myAction' | 'document'>, paperVersion: number | null): boolean {
  const { document } = detail;
  if (document && paperVersion !== null && document.version === paperVersion) return document.signatures.some((one) => one.role === detail.myRole);
  return detail.myAction === 'WAIT_CHANGE';
}
