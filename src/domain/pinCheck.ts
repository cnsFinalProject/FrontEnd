// PIN 확인(F1i, F10g s1), 다시 정하기(F1j), 바꾸기(F10g)에서 서버 답을 화면이 할 일로 바꾼다, 주인 탁유진
// 근거: API 명세 v0.6.41 API-USR-09, 10, 23 과 오류 코드 표(12-19).
//   PIN_MISMATCH 422(details.remainingAttempts), PIN_LOCKED 423, PIN_NOT_SET 403
//   PIN_POLICY, PIN_CONFIRM_MISMATCH, PIN_SAME_AS_BEFORE, VERIFICATION_TOKEN_INVALID 422, PIN_APPROVAL_INVALID 403
// 틀린 횟수는 서버가 센다. 앱은 남은 횟수(remainingAttempts)나 내 정보(Me.pinFailedCount)를 그대로 보여 줄 뿐이다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import { isUnknownResultError } from './accountManage.ts';
import { moneyText, moneyTight } from './money.ts';
import { callName } from './people.ts';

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

/**
 * a1 「PIN이 맞지 않아요」 아래 글. 예: 「3번 더 틀리면 송금과 갚기가 잠겨요.」
 * breakLine 이면 「틀리면」 뒤에서 줄을 바꾼다(갚기 모양 a1, 12.20 F6a 2308:869 「3번 더 틀리면⏎송금과 갚기가 잠겨요.」)
 */
export function wrongPinText(used: number, breakLine = false): string {
  const left = Math.max(PIN_MAX_TRIES - used, 1);
  return `${left}번 더 틀리면${breakLine ? '\n' : ' '}송금과 갚기가 잠겨요.`;
}

/** 틀린 횟수 글. 예: 「틀린 횟수 2/5」(a1 알림창) */
export function triesCountText(used: number): string {
  return `틀린 횟수 ${used}/${PIN_MAX_TRIES}`;
}

/**
 * F1i 높이 기준(안전 영역을 뺀 높이). 웹 목업에서 잰 값.
 * compact: 이보다 낮으면 머리 말풍선을 빼서 PIN 점이 숫자판 위에 보이게 한다(F1d 와 같은 방법).
 *   다 펼친 모양의 점 아래 끝 + 여유 2 + 숫자판 높이 366(아래 안전 영역 제외). 갚기 모양은 큰 제목을 두고 보내는 돈 카드를 뺀다(12.20 F6a 844 판 a1~a4).
 * tight: 이보다도 낮으면 보내기 전 확인 판을 「하린님께」와 금액 한 줄로 줄인다. 갚기 모양은 큰 제목도 뺀다.
 * small: 이보다도 낮으면(360x640, 320x568 등) 보내기 전 확인 판을 빼고 숫자판 위아래 회색 글도 뺀다.
 *   점, 틀린 횟수, 「은행에 보내는 중이에요」가 숫자판에 가리지 않게 한다(PR #52 리뷰)
 */
export const CONFIRM_PIN_HEIGHT = { compact: 900, tight: 790, small: 712 } as const;

/** F1i 를 높이에 따라 얼마나 줄일지. moneyShown: 받는 사람과 금액이 판(갚기 모양은 보내는 돈 카드, 대여 송금은 보내기 전 확인 판)에 보이는지 */
export type ConfirmPinLayout = { compact: boolean; tight: boolean; small: boolean; moneyShown: boolean };

/**
 * 갚기 모양(12.20 stepPlate)은 900 아래에서 보내는 돈 카드가 빠지고, 대여 송금(12.10 모양)은 712 아래에서 보내기 전 확인 판이 빠진다.
 * 판과 위 제목이 같은 moneyShown 을 보므로, 판에서 빠지면 늘 위 제목에 받는 사람과 금액이 보인다(PR #69 코드레빗)
 */
export function confirmPinLayout(usableHeight: number, repay: boolean): ConfirmPinLayout {
  const compact = usableHeight < CONFIRM_PIN_HEIGHT.compact;
  const tight = usableHeight < CONFIRM_PIN_HEIGHT.tight;
  const small = usableHeight < CONFIRM_PIN_HEIGHT.small;
  return { compact, tight, small, moneyShown: repay ? !compact : !small };
}

/**
 * F1i 위 제목. 받는 사람과 금액이 판에 안 보이면(moneyShown 거짓) 위 제목으로 올리고, 보이면 「PIN 확인」.
 * 갚기 모양은 12.20 글처럼 붙여 쓴다(「도윤님께 3만원」), 대여 송금은 「하린님께 10만 원」
 */
export function confirmPinTitle(view: { repay: boolean; moneyShown: boolean; peerName: string; amount: number }): string {
  if (view.moneyShown) return 'PIN 확인';
  return `${callName(view.peerName)}님께 ${view.repay ? moneyTight(view.amount) : moneyText(view.amount)}`;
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
 * expired: 확인 토큰이나 승인 토큰이 끝남(처음 단계부터 다시),
 * notSet: 가입을 마치지 않아 PIN 이 없음(PIN_NOT_SET, F1i 와 같은 토스트 뒤 온 곳으로, PR #52 코드레빗), retry: 그 밖(같은 값으로 다시 보낼 수 있음)
 */
export type PinSaveFailure = 'notAllowed' | 'same' | 'mismatch' | 'expired' | 'notSet' | 'retry';

export function pinSaveFailure(code: string | undefined): PinSaveFailure {
  if (code === 'PIN_NOT_SET') return 'notSet';
  if (code === 'PIN_POLICY') return 'notAllowed';
  if (code === 'PIN_SAME_AS_BEFORE') return 'same';
  if (code === 'PIN_CONFIRM_MISMATCH') return 'mismatch';
  if (code === 'VERIFICATION_TOKEN_INVALID' || code === 'PIN_APPROVAL_INVALID') return 'expired';
  return 'retry';
}

/** 새 PIN 저장(API-USR-10, 23) 오류를 화면이 할 일로. unknown: 결과 모름(서버에서는 바뀌었을 수 있음) */
export type PinSaveOutcome = PinSaveFailure | 'unknown';

/**
 * 결과 모름(연결 끊김, 시간 넘김, HTTP 504)을 본문 코드보다 먼저 본다(F1j, F10g 같이 씀, PR #52 코드레빗).
 * 504 본문에 PIN_POLICY, PIN_APPROVAL_INVALID 같은 코드가 실려도 확정 거절로 보지 않는다(토큰을 버리거나 처음부터 다시 하지 않음).
 * 504 가 아닌 상태(400, 403, 422 등)의 거절은 pinSaveFailure 대로
 */
export function pinSaveOutcome(error: unknown): PinSaveOutcome {
  if (isUnknownResultError(error)) return 'unknown';
  return pinSaveFailure((error as { code: string }).code);
}

/**
 * 결과 모름 토스트 글. 504 본문의 글(예: 쓸 수 없는 번호)은 실제 결과가 아닐 수 있어 쓰지 않고,
 * 앱이 만든 끊김, 시간 넘김 글만 쓴다. 앱이 만든 오류는 응답이 없어 status 가 0 이다(src/api/client.ts).
 * 서버 응답(504 등)은 본문 코드가 TIMEOUT, NETWORK_ERROR 여도 그 글을 쓰지 않는다(PR #52 코드레빗)
 */
export function pinSaveUnknownText(error: unknown): string {
  const { code, message, status } = (typeof error === 'object' && error !== null ? error : {}) as {
    code?: unknown;
    message?: unknown;
    status?: unknown;
  };
  const appMade = status === 0 && (code === 'NETWORK_ERROR' || code === 'TIMEOUT');
  return appMade && typeof message === 'string' ? message : PIN_RETRY_TEXT;
}

/** 서버 expiresAt 이 받은 때(휴대폰 시계)보다 이만큼 넘게 뒤면 휴대폰 시계가 느린 것으로 본다(가안 3분 + 넉넉히) */
export const APPROVAL_LIFE_MAX_MS = 10 * 60_000;
/**
 * 받은 때 남은 시간이 이보다 짧으면 휴대폰 시계가 빠른 것으로 본다(가안 3분의 절반).
 * 그대로 재면 F10g 처럼 받은 뒤 새 PIN 을 두 번 누르는 화면이 몇 초 만에 「시간이 지났어요」로 되돌아가기를 되풀이한다(PR #52 리뷰)
 */
export const APPROVAL_LIFE_MIN_MS = 90_000;

/** 승인 토큰 유효 시간 가안(명세 「초안 3분」, src/api/MISSING.md 「PIN 승인 토큰 시간」). 휴대폰 시계가 어긋났을 때 받은 뒤 지난 시간의 상한으로 쓴다 */
export const APPROVAL_TTL_GUESS_MS = 3 * 60_000;

/**
 * 승인 토큰을 아직 보내도 되는지. expiresAt 을 읽지 못하면 쓰지 않는다.
 * 서버 시각(expiresAt)을 휴대폰 시각과 바로 비교하므로, 받은 때(receivedAt) 남은 시간이 1분 30초보다 짧거나 10분 넘게 남았다고 나오면
 * 휴대폰 시계가 어긋난 것으로 보고 expiresAt 대신 받은 뒤 지난 시간으로 잰다: 가안 3분에서 20초를 뺀 2분 40초까지만 쓴다(PR #52 코드레빗).
 * 그 뒤 서버가 PIN_APPROVAL_INVALID 로 거절하면 지금 PIN 부터 다시(PR #52 리뷰).
 * 시계가 맞는 범위(1분 30초에서 10분)에서는 expiresAt 20초 전과, 받은 때 남은 시간에서 받은 뒤 지난 시간을 뺀 값이 20초보다 큰지를 둘 다 본다.
 * elapsed: 받은 뒤 지난 밀리초. 기기 시계와 앱 시계 가운데 긴 쪽(src/lib/elapsedClock.ts)을 넘긴다.
 *   넘기지 않으면 now - receivedAt 이고, 시계를 뒤로 돌려 음수면 얼마나 지났는지 몰라 끝난 것으로 본다(elapsedClock 과 같음).
 * 시계를 믿지 않고 정확히 재려면 서버가 남은 초(expiresIn)를 같이 주어야 한다(src/api/MISSING.md)
 */
export function approvalAlive(expiresAt: string, receivedAt: number, now: number, elapsed: number = now - receivedAt): boolean {
  const end = Date.parse(expiresAt);
  if (Number.isNaN(end)) return false;
  const life = end - receivedAt;
  const spent = elapsed >= 0 ? elapsed : Number.POSITIVE_INFINITY;
  if (life < APPROVAL_LIFE_MIN_MS || life > APPROVAL_LIFE_MAX_MS) {
    return spent < APPROVAL_TTL_GUESS_MS - APPROVAL_MARGIN_MS;
  }
  // 받은 때 남은 시간에서 받은 뒤 지난 시간을 뺀 값으로도 본다: 받은 뒤 기기 시계를 뒤로 돌려도 끝난 토큰을 쓰지 않게(PR #52 코드레빗)
  return now < end - APPROVAL_MARGIN_MS && life - spent > APPROVAL_MARGIN_MS;
}
