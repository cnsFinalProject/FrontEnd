// F1b 가입 요청을 화면 밖 메모리에 잠깐 둔다, 주인 탁유진
// 가입 화면을 나갔다가(s2 에서 뒤로, a8 「나중에 하기」) 같은 앱 실행 안에서 같은 아이디로 다시 가입하면
// 내 앞 요청이 잡은 아이디 때문에 a5 가 뜨지 않게 그 요청으로 s2 부터 잇는다(PR #36 리뷰, 진성민). 다른 아이디면 새 요청.
// 기기 저장소에는 넣지 않는다(가입 요청 토큰은 30분, USER 권한 없음). 앱을 끄면 사라진다.
// 비밀번호는 같은 요청인지 맞춰 보려고 앱 메모리에만 같이 둔다(서버에 다시 보내지 않음, 기기 저장 안 함).
// 다른 비밀번호를 넣으면 이어 가지 않는다(서버에는 처음 비밀번호로 가입 요청이 있음).
// 30분이 지나면 타이머로 바로 지운다(서버도 SIGNUP_EXPIRED 를 준다). 로그인, 로그아웃으로 세션이 바뀌어도 지운다(PR #36 승인 글).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { onSessionChange } from '../../../lib/session.ts';

/** 가입 요청 토큰 유효 시간(API-USR-02, 30분) */
export const SIGNUP_TICKET_TTL_MS = 30 * 60_000;

/** unsure 는 본인인증 확인(API-USR-05) 결과를 모르는지. 화면을 나갔다 와도 만료 때 로그인으로 잇게 같이 둔다 */
export type SavedSignup = { loginId: string; password: string; token: string; startedAt: number; unsure?: true };

let saved: SavedSignup | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

function stopTimer(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

/** 이어 갈 가입 요청. 없거나 30분이 지났으면 null(지난 것은 지운다) */
export function readSavedSignup(now = Date.now()): SavedSignup | null {
  if (saved && now - saved.startedAt >= SIGNUP_TICKET_TTL_MS) forgetSignup();
  return saved;
}

/** 저장하면서 남은 시간만큼 타이머를 건다. 시간이 다 되면 비밀번호와 토큰을 지운다 */
export function saveSignup(value: SavedSignup, now = Date.now()): void {
  stopTimer();
  saved = value;
  const left = Math.max(0, SIGNUP_TICKET_TTL_MS - (now - value.startedAt));
  timer = setTimeout(forgetSignup, left);
  // node 테스트가 이 타이머 때문에 끝나지 않고 기다리지 않게
  if (typeof timer === 'object' && timer !== null && 'unref' in timer) timer.unref();
}

/** 이 가입 요청의 본인인증 확인 결과를 모르게 됐다. 그사이 다른 요청으로 바뀌었으면 그대로 둔다 */
export function markSignupUnsure(token: string): void {
  if (saved?.token === token) saved = { ...saved, unsure: true };
}

/** 가입이 끝났거나(본인인증 확인), 시간이 지났거나, 요청이 끝났거나, 세션이 바뀌었을 때 */
export function forgetSignup(): void {
  stopTimer();
  saved = null;
}

onSessionChange(forgetSignup);
