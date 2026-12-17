// 계정 관리(F10d 비밀번호 바꾸기, F10f 회원 탈퇴)의 글과 셈, 주인 탁유진
// 두 화면은 지금 비밀번호를 같은 방식으로 확인한다: API-USR-24 로 용도(CHANGE_PASSWORD, WITHDRAW)에 묶인 확인 토큰을 받고(5분, 한 번),
// 그 토큰을 다음 요청(API-USR-21, 22)에 보낸다. 비밀번호를 다음 요청에 직접 보내지 않는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { isPasswordValid, passwordProblem } from './passwordRules.ts';

/** 확인 토큰이 서버에서 사는 시간(API-USR-24, 5분) */
export const PASSWORD_CHECK_TTL_MS = 5 * 60_000;

/** 보내는 동안 끝나지 않게 이만큼 일찍 끝난 것으로 본다 */
export const PASSWORD_CHECK_MARGIN_MS = 20_000;

/** 지금 비밀번호를 확인한 때(checkedAt)부터 아직 그 토큰을 보내도 되는지 */
export function passwordCheckAlive(checkedAt: number, now: number): boolean {
  return now - checkedAt < PASSWORD_CHECK_TTL_MS - PASSWORD_CHECK_MARGIN_MS;
}

/** 새 비밀번호가 지금 것과 같을 때(API-USR-21 에는 이 오류가 없어 앱이 먼저 막는다, 12.17 결정) */
export const SAME_AS_CURRENT = '지금 비밀번호와 같아요';

/**
 * F10d 새 비밀번호 칸 아래 글. 규칙을 먼저 보고, 규칙을 다 지켰는데 지금 것과 같으면 SAME_AS_CURRENT.
 * show 가 거짓이면(아직 덜 씀) 아무것도 보이지 않는다
 */
export function newPasswordProblem(next: string, current: string, show: boolean): string | null {
  if (!show) return null;
  return passwordProblem(next) ?? (next === current ? SAME_AS_CURRENT : null);
}

/** F10d 「비밀번호 바꾸기」가 켜지는 조건 4개: 지금 비밀번호 확인, 규칙, 한 번 더 칸, 지금 것과 다름 */
export function canChangePassword(input: { checked: boolean; current: string; next: string; confirm: string }): boolean {
  const { checked, current, next, confirm } = input;
  return checked && isPasswordValid(next) && confirm === next && next !== current;
}

/** 서명본 보관 기간(년). 피그마 12.10 값이고 근거는 팀 확인 중(12.17 결정: 피그마대로 두고 여기 한 곳만 바꾼다) */
export const RETENTION_YEARS = 10;

/** F10f s3 「보관 동의」 타일 세 줄 */
export const RETENTION_ROWS: readonly { key: string; value: string }[] = [
  { key: '보관하는 것', value: '서명한 차용증, 거래 기록' },
  { key: '보관 기간', value: `서명본은 ${RETENTION_YEARS}년` },
  { key: '바로 지우는 것', value: '아이디, 카카오, 주계좌' },
];

/** F10f 단계. guide 안내, check 본인 확인, consent 보관 동의, done 완료 */
export type WithdrawStep = 'guide' | 'check' | 'consent' | 'done';

export const WITHDRAW_STEPS: readonly { step: WithdrawStep; label: string }[] = [
  { step: 'guide', label: '안내' },
  { step: 'check', label: '본인 확인' },
  { step: 'consent', label: '보관 동의' },
  { step: 'done', label: '완료' },
];

/** 진행 막대와 판 머리 「n / 4」의 번호(0부터) */
export function withdrawStepIndex(step: WithdrawStep): number {
  return WITHDRAW_STEPS.findIndex((item) => item.step === step);
}

/**
 * F10f s1 모양. 약속 목록(API-CTR-01 ACTIVE)과 금액 요약(API-TR-01)을 다 읽어야 막을지 안다.
 * - loading: 아직 읽는 중, error: 못 읽음(탈퇴 버튼은 잠근다, 서버도 확인 못 하면 막는다)
 * - blocked: 진행 중 약속이 있음, open: 0건이라 탈퇴할 수 있음
 */
export type WithdrawGuide = 'loading' | 'error' | 'blocked' | 'open';

export function withdrawGuide(input: { pending: boolean; failed: boolean; activeCount: number }): WithdrawGuide {
  if (input.failed) return 'error';
  if (input.pending) return 'loading';
  return input.activeCount > 0 ? 'blocked' : 'open';
}
