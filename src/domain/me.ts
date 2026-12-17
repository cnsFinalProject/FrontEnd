// 내 정보(F10a, F10b, F10c) 화면 글, 주인 탁유진
// 피그마 1208 프론트 12.10 판 F10a 1649:29, F10b 1649:140, F10c 1649:408 글을 숫자와 상태에 맞춰 만든다.
// 건수는 계약 목록(API-CTR-01)의 totalCount 다. 아직 못 읽었으면(undefined) 숫자 없는 글로 쓴다.

import type { AccountView } from '../types/index.ts';

/** F10a 「끝난 약속 보기」 오른쪽 「4건」. 못 읽었으면 null(오른쪽에 숫자 없이 화살표만) */
export function closedCountText(count: number | undefined): string | null {
  return count === undefined ? null : `${count}건`;
}

/** F10a 「카카오 연결」 오른쪽 글 */
export function kakaoStateText(linked: boolean): string {
  return linked ? '연결됨' : '연결 안 됨';
}

/**
 * F10b s1 아래 한 줄. 진행 중 약속이 있으면 「약속 3건은 그대로, 다음 돈부터 새 계좌로 오가요」(피그마),
 * 없거나 아직 못 읽었으면 건수 없이 「다음 돈부터 새 계좌로 오가요」
 */
export function accountChangeNote(activeCount: number | undefined): string {
  if (activeCount === undefined || activeCount <= 0) return '다음 돈부터 새 계좌로 오가요';
  return `약속 ${activeCount}건은 그대로, 다음 돈부터 새 계좌로 오가요`;
}

/** 계좌 한 줄 「모의은행 110-***-482910」. 번호는 서버가 가린 값 그대로 */
export function accountLine(account: AccountView): string {
  return `${account.bankName} ${account.maskedNumber}`;
}

/** 계좌 카드 「박도윤 명의」 */
export function holderText(name: string): string {
  return `${name} 명의`;
}
