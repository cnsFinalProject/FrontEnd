// 변경 요청의 새 차용증에 내가 서명했는지. 7m 화면 고르기(bundleReceived)와 약속 상세 타일(contractDetail changeTile)이 같이 쓴다. 주인 탁유진(18번)
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeRequest, ContractDetail } from '../types/index.ts';

/**
 * 내가 새 차용증에 서명했는지. 상세의 document 가 새 판을 가리킬 때만 서명 목록을 믿는다(옛 차용증 서명을 새 서명으로 보지 않게).
 * 새 판을 모르거나 아직 옛 판이면 할 일로 본다: WAIT_CHANGE 면 서명함, 그 밖(SIGN_CHANGE 등)은 아직(src/api/MISSING.md)
 */
export function signedByMe(detail: Pick<ContractDetail, 'myRole' | 'myAction' | 'document'>, paperVersion: number | null): boolean {
  const { document } = detail;
  if (document && paperVersion !== null && document.version === paperVersion) return document.signatures.some((one) => one.role === detail.myRole);
  return detail.myAction === 'WAIT_CHANGE';
}

/** 새 차용증을 만든 수락. 수락을 취소하고 다시 수락하면 판 번호가 같아도 새로 만들어진 장이다. 서버가 수락한 때를 주지 않으면 null */
export type Acceptance = { changeId: number; answeredAt: string | null };
export const acceptanceOf = (change: Pick<ChangeRequest, 'changeId' | 'answeredAt'>): Acceptance => ({ changeId: change.changeId, answeredAt: change.answeredAt ?? null });
export const isSameAcceptance = (a: Acceptance, b: Acceptance): boolean => a.changeId === b.changeId && a.answeredAt === b.answeredAt;

/** 이 기기에서 서명이 저장된 것을 안 새 차용증: 서명을 보낸 판과, 보낼 때의 수락. 수락한 때를 모르면 다시 수락한 새 장과 가릴 수 없어 만들지 않는다 */
export type SavedPaper = { version: number; changeId: number; answeredAt: string };

/** 약속 상세가 아직 「내 차례」라고 해도, 서버가 저장했다고 답한(성공, 옛 이름 ALREADY_SIGNED) 바로 그 판인지. 판을 모르면(null) 요청과 수락만 견준다 */
export const isSavedPaper = (saved: SavedPaper | null | undefined, change: Pick<ChangeRequest, 'changeId' | 'answeredAt' | 'status'> | null | undefined, paperVersion: number | null): boolean =>
  saved != null && change?.status === 'ACCEPTED' && saved.changeId === change.changeId && saved.answeredAt === change.answeredAt && (paperVersion === null || saved.version === paperVersion);
