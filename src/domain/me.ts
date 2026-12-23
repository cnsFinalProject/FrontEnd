// 내 정보(F10a, F10b, F10c, F10h) 화면 글, 주인 탁유진
// 피그마 1208 프론트 12.10 판 F10a 1649:29, F10b 1649:140, F10c 1649:408 글을 숫자와 상태에 맞춰 만든다.
// 건수는 계약 목록(API-CTR-01)의 totalCount 다. 아직 못 읽었으면(undefined) 숫자 없는 글로 쓴다.

import type { AccountRegistrationResponse, AccountView } from '../types/index.ts';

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

/**
 * 계좌 등록(API-TR-11) 실패를 어떻게 다룰지(백엔드 답 12-18, 공통 규칙).
 * - a2: UPSTREAM_UNAVAILABLE(503), 서버 오류(500 등), 네트워크 오류, 시간 초과, 그 밖의 모르는 오류 → 「계좌를 등록하지 못했어요」
 * - a2Bug: 400(purpose 빠짐 같은 앱 실수) → a2 로 막고 오류 코드만 로그에 남긴다
 * - login: UNAUTHENTICATED(401) → 로그인으로(a2 아님)
 * - replaced: SESSION_REPLACED → 로그인 첫 화면 a2 「다른 기기 로그인으로 로그아웃됨」
 * - signupExpired: SIGNUP_EXPIRED(410, 가입 중 PENDING 만료) → 가입 처음부터(F1c 가 쓴다. F10b 는 ACTIVE 라 오지 않는다)
 */
export type RegisterFailure = 'a2' | 'a2Bug' | 'login' | 'replaced' | 'signupExpired';

export function registerFailure(code: string | undefined, status: number | undefined): RegisterFailure {
  if (code === 'SESSION_REPLACED') return 'replaced';
  if (code === 'UNAUTHENTICATED' || status === 401) return 'login';
  if (code === 'SIGNUP_EXPIRED') return 'signupExpired';
  if (status === 400) return 'a2Bug';
  return 'a2';
}

/** API-TR-11 응답이 TESTBED 인데 authorizeUrl 이 비었으면 서버 문제라 a2(백엔드 답 12-18) */
export function registerBroken(result: Pick<AccountRegistrationResponse, 'mode' | 'authorizeUrl'>): boolean {
  return result.mode === 'TESTBED' && !result.authorizeUrl;
}

/** 상환 알림 설정을 못 읽었을 때(F10a 줄, F10h 줄) */
export const ALERT_READ_FAILED = '불러오지 못했어요';

/** F10h 「이렇게 알려요」의 날. 서버 daysBefore(API-NTF-05)를 먼 날부터, 겹친 값과 1일보다 가까운 값은 뺀다(마지막 「갚는 날」은 화면이 붙임) */
export function alertDays(daysBefore: readonly number[]): number[] {
  return [...new Set(daysBefore)].filter((day) => Number.isInteger(day) && day > 0).sort((a, b) => b - a);
}

/** F10h 알림 날 카드를 읽는 글 「갚는 날 7일 전, 5일 전, 3일 전, 1일 전에 알려요」 */
export function alertDaysLabel(days: readonly number[]): string {
  return `갚는 날 ${days.map((day) => `${day}일 전`).join(', ')}에 알려요`;
}

/** F10h 로 들어온 약속 상세(F5c)의 약속 번호. 주소 값이 숫자가 아니면 없는 것으로 본다 */
export function contractIdParam(raw: string | string[] | undefined): number | undefined {
  const one = Array.isArray(raw) ? raw[0] : raw;
  return one !== undefined && /^[1-9]\d{0,15}$/.test(one) ? Number(one) : undefined;
}
