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
  return checkTokenAliveAfter(now - checkedAt);
}

/**
 * 확인 토큰(5분, API-USR-24 와 API-USR-16 이 같음)을 받은 뒤 elapsed 밀리초가 흘렀을 때 아직 보내도 되는지(4분 40초 전까지).
 * 흐른 시간은 기기 시계를 뒤로 돌려도 짧아지지 않게 src/lib/elapsedClock.ts 로 잰다(F1j, PR #52 코드레빗)
 */
export function checkTokenAliveAfter(elapsed: number): boolean {
  return elapsed < PASSWORD_CHECK_TTL_MS - PASSWORD_CHECK_MARGIN_MS;
}

/** 새 비밀번호가 지금 것과 같을 때. 앱이 먼저 막고(12.17 결정), 서버가 PASSWORD_SAME_AS_BEFORE 로 거절해도 같은 글 */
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

/**
 * pending: 처음 읽는 중. refreshing: 이미 읽은 값이 있는데 다시 읽는 중(들어올 때 새로 읽기, WITHDRAWAL_BLOCKED 뒤 다시 읽기).
 * 다시 읽는 동안 옛 「0건」으로 탈퇴를 열지 않는다(읽고 나서 연다). 옛 값이 「있음」이면 그대로 막아 두어 깜빡이지 않는다
 */
export function withdrawGuide(input: { pending: boolean; refreshing: boolean; failed: boolean; activeCount: number }): WithdrawGuide {
  if (input.failed) return 'error';
  if (input.pending) return 'loading';
  if (input.activeCount > 0) return 'blocked';
  return input.refreshing ? 'loading' : 'open';
}

/**
 * F10f 머리 말풍선 글. 피그마는 네 단계를 한 판에 그려 「아직 진행 중인 약속이 있어요」 하나뿐이라,
 * 그 글은 막혔을 때만 쓰고 나머지는 단계에 맞춘다(12.18 PR29 리뷰 반영, 글은 피그마와 같이 맞출 예정)
 */
export function withdrawHeadTitle(step: WithdrawStep, guide: WithdrawGuide): string {
  if (step === 'check') return '본인인지\n확인할게요';
  if (step === 'consent') return '남는 기록을\n확인해 주세요';
  if (step === 'done') return '그동안\n고마웠어요';
  if (guide === 'blocked') return '아직 진행 중인\n약속이 있어요';
  return '탈퇴하기 전에\n확인해 주세요';
}

/**
 * 응답을 못 받아 서버에서 처리됐는지 모르는 오류. 확인 토큰은 한 번만 쓰이므로 같은 토큰으로 다시 보내지 않고
 * 지금 비밀번호 확인부터 다시 하게 한다(AGENTS.md 4). HTTP_504 는 Gateway 가 기다리다 끊은 것이라 서비스는 처리했을 수 있다
 */
const RESULT_UNKNOWN_CODES: ReadonlySet<string> = new Set(['NETWORK_ERROR', 'TIMEOUT', 'HTTP_504']);

export function isResultUnknown(code: string | undefined): boolean {
  return code !== undefined && RESULT_UNKNOWN_CODES.has(code);
}

/**
 * 던져진 오류 하나가 결과 모름인지. 위 코드에 더해 HTTP 504 는 본문 코드(GATEWAY_TIMEOUT 등)와 상관없이 결과 모름이다
 * (본문에 코드가 있으면 code 가 HTTP_504 가 아니게 되므로 status 로 본다, PR #52 코드레빗).
 * ApiError 모양(code, status)이 아닌 오류도 응답을 받지 못한 것이라 결과 모름
 */
export function isUnknownResultError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return true;
  const { code, status } = error as { code?: unknown; status?: unknown };
  if (typeof code !== 'string' || typeof status !== 'number') return true;
  return status === 504 || isResultUnknown(code);
}

/** API-USR-21 이 새 비밀번호를 거절한 까닭을 어느 칸 아래에 무슨 글로 보일지. 다른 코드는 null */
export function changePasswordRejection(code: string | undefined): { field: 'next' | 'confirm'; text: string } | null {
  if (code === 'PASSWORD_POLICY') return { field: 'next', text: '비밀번호 규칙에 맞지 않아요, 다시 입력해 주세요' };
  if (code === 'PASSWORD_SAME_AS_BEFORE') return { field: 'next', text: SAME_AS_CURRENT };
  if (code === 'PASSWORD_CONFIRM_MISMATCH') return { field: 'confirm', text: '새 비밀번호와 달라요, 다시 입력해 주세요' };
  return null;
}
