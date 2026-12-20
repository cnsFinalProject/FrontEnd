// PIN 확인(F1i, F10g s1), 다시 정하기(F1j), 바꾸기(F10g)에서 서버 답을 화면이 할 일로 바꾼다, 주인 탁유진
// 근거: API 명세 v0.6.41 API-USR-09, 10, 23 과 오류 코드 표(12-19).
//   PIN_MISMATCH 422(details.remainingAttempts), PIN_LOCKED 423, PIN_NOT_SET 403
//   PIN_POLICY, PIN_CONFIRM_MISMATCH, PIN_SAME_AS_BEFORE, VERIFICATION_TOKEN_INVALID 422, PIN_APPROVAL_INVALID 403
// 틀린 횟수는 서버가 센다. 앱은 남은 횟수(remainingAttempts)나 내 정보(Me.pinFailedCount)를 그대로 보여 줄 뿐이다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

/** 5번 틀리면 송금과 갚기가 잠긴다(F-USR-09) */
export const PIN_MAX_TRIES = 5;

/** 승인 토큰이 끝나기 이만큼 전부터는 쓰지 않는다(보내는 사이에 끝나지 않게). 만료 시간은 서버가 준 expiresAt(가안 3분) */
export const APPROVAL_MARGIN_MS = 20_000;

/** 잠김 알림창(F1i, F10g 의 A2PinLocked) 첫 줄 */
export const PIN_LOCKED_TEXT = '5번 틀려서 송금과 갚기만 잠겼어요.';
/** 승인 토큰이나 본인인증 확인이 끝났을 때(서버 거절, 앱이 먼저 앎) */
export const PIN_APPROVAL_EXPIRED_TEXT = '시간이 지났어요. 지금 PIN부터 다시 눌러 주세요.';
export const RESET_VERIFY_EXPIRED_TEXT = '본인인증 시간이 지났어요. 다시 인증해 주세요.';
/** F1j 본인인증한 사람이 로그인한 회원이 아님(API-USR-16 IDENTITY_MISMATCH) */
export const RESET_IDENTITY_MISMATCH_TEXT = '로그인한 분의 휴대폰으로 다시 인증해 주세요.';
/** F1j 를 로그인 없이 열었거나, 모바일 웹에서 인증 앱을 다녀오는 사이 로그인이 풀림(웹 세션은 메모리에만 있음). F1a 로그인으로 보낸다 */
export const RESET_NEEDS_LOGIN_TEXT = '로그인이 풀렸어요. 다시 로그인한 뒤 새 PIN을 정해 주세요.';
/** PIN 을 아직 정하지 않음(PIN_NOT_SET). 가입을 마치지 않은 계정만 생긴다 */
export const PIN_NOT_SET_TEXT = 'PIN을 아직 정하지 않았어요. 가입을 마쳐 주세요.';
/** 바꾸기나 다시 정하기 응답을 못 받은 뒤 같은 토큰이 거절됨: 첫 요청이 이미 바꿨을 수 있다 */
export const PIN_MAYBE_CHANGED_TEXT = 'PIN이 이미 바뀌었을 수 있어요.';
export const PIN_MAYBE_CHANGED_SUB = '새 PIN으로 써 보고, 안 되면 다시 정해 주세요.';
/** 잠긴 뒤 알림창을 닫았을 때 숫자판 아래 글 */
export const PIN_LOCKED_PAD_TEXT = 'PIN이 잠겨 있어요. 새 PIN을 정해 주세요';
/** 새 PIN 을 저장하는 동안 숫자판 위 안내(F1j, F10g, PR #52 코드레빗) */
export const PIN_SAVING_TEXT = '새 PIN을 저장하는 중이에요';
/** 그 밖의 실패(인터넷 끊김, 503 등) */
export const PIN_RETRY_TEXT = '잠시 뒤 다시 해 주세요.';

/** 오류 details 의 remainingAttempts. 숫자가 아니면 null */
export function remainingFrom(details: Record<string, unknown> | undefined): number | null {
  const value = details?.remainingAttempts;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** 틀린 횟수(0~5). 남은 횟수를 알면 5 - 남은 횟수, 모르면 내 정보의 pinFailedCount */
export function triesUsed(remaining: number | null, failedCount: number | undefined): number {
  const used = remaining !== null ? PIN_MAX_TRIES - remaining : (failedCount ?? 0);
  return Math.min(Math.max(Math.trunc(used), 0), PIN_MAX_TRIES);
}

/** a1 「PIN이 맞지 않아요」 아래 글. 예: 「3번 더 틀리면 송금과 갚기가 잠겨요.」 */
export function wrongPinText(used: number): string {
  const left = Math.max(PIN_MAX_TRIES - used, 1);
  return `${left}번 더 틀리면 송금과 갚기가 잠겨요.`;
}

/** API-USR-09 실패. wrong: a1, locked: 잠김 a2, notSet: 토스트, retry: 토스트 뒤 다시 누르기 */
export type ApprovalFailure = 'wrong' | 'locked' | 'notSet' | 'retry';

/** remaining: 오류 details 의 남은 횟수. 5번째 오답을 PIN_MISMATCH(남은 0)로 주어도 잠김으로 본다 */
export function approvalFailure(code: string | undefined, remaining: number | null = null): ApprovalFailure {
  if (code === 'PIN_MISMATCH') return remaining !== null && remaining <= 0 ? 'locked' : 'wrong';
  if (code === 'PIN_LOCKED') return 'locked';
  if (code === 'PIN_NOT_SET') return 'notSet';
  return 'retry';
}

/**
 * API-USR-10, 23 실패.
 * notAllowed: 쉬운 번호(a2), same: 바로 전이나 지금 PIN 과 같음(a2, 다른 글), mismatch: 두 번이 다름(a3),
 * expired: 확인 토큰이나 승인 토큰이 끝남(처음 단계부터 다시), retry: 그 밖(같은 값으로 다시 보낼 수 있음)
 */
export type PinSaveFailure = 'notAllowed' | 'same' | 'mismatch' | 'expired' | 'retry';

export function pinSaveFailure(code: string | undefined): PinSaveFailure {
  if (code === 'PIN_POLICY') return 'notAllowed';
  if (code === 'PIN_SAME_AS_BEFORE') return 'same';
  if (code === 'PIN_CONFIRM_MISMATCH') return 'mismatch';
  if (code === 'VERIFICATION_TOKEN_INVALID' || code === 'PIN_APPROVAL_INVALID') return 'expired';
  return 'retry';
}

/** 서버 expiresAt 이 받은 때(휴대폰 시계)보다 이만큼 넘게 뒤면 휴대폰 시계가 느린 것으로 본다(가안 3분 + 넉넉히) */
export const APPROVAL_LIFE_MAX_MS = 10 * 60_000;
/**
 * 받은 때 남은 시간이 이보다 짧으면 휴대폰 시계가 빠른 것으로 본다(가안 3분의 절반).
 * 그대로 재면 F10g 처럼 받은 뒤 새 PIN 을 두 번 누르는 화면이 몇 초 만에 「시간이 지났어요」로 되돌아가기를 되풀이한다(PR #52 리뷰)
 */
export const APPROVAL_LIFE_MIN_MS = 90_000;

/**
 * 승인 토큰을 아직 보내도 되는지. expiresAt 을 읽지 못하면 쓰지 않는다.
 * 서버 시각(expiresAt)을 휴대폰 시각과 바로 비교하므로, 받은 때(receivedAt) 남은 시간이 1분 30초보다 짧거나 10분 넘게 남았다고 나오면
 * 휴대폰 시계가 어긋난 것으로 보고 앱에서 막지 않는다(서버가 PIN_APPROVAL_INVALID 로 거절하면 지금 PIN 부터 다시, PR #52 리뷰).
 * 시계를 믿지 않고 정확히 재려면 서버가 남은 초(expiresIn)를 같이 주어야 한다(src/api/MISSING.md)
 */
export function approvalAlive(expiresAt: string, receivedAt: number, now: number): boolean {
  const end = Date.parse(expiresAt);
  if (Number.isNaN(end)) return false;
  const life = end - receivedAt;
  if (life < APPROVAL_LIFE_MIN_MS || life > APPROVAL_LIFE_MAX_MS) return true;
  return now < end - APPROVAL_MARGIN_MS;
}
