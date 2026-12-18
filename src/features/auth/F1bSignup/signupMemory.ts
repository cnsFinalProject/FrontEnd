// F1b 가입 요청을 화면 밖 메모리에 잠깐 둔다, 주인 탁유진
// 가입 화면을 나갔다가(s2 에서 뒤로, a8 「나중에 하기」) 같은 앱 실행 안에서 같은 아이디로 다시 가입하면
// 내 앞 요청이 잡은 아이디 때문에 a5 가 뜨지 않게 그 요청으로 s2 부터 잇는다(PR #36 리뷰, 진성민). 다른 아이디면 새 요청.
// 기기 저장소에는 넣지 않는다(가입 요청 토큰은 30분, USER 권한 없음). 앱을 끄면 사라진다.
// 비밀번호는 같은 요청인지 맞춰 보려고 앱 메모리에만 같이 둔다(서버에 다시 보내지 않음, 기기 저장 안 함).
// 다른 비밀번호를 넣으면 이어 가지 않는다(서버에는 처음 비밀번호로 가입 요청이 있음). 30분이 지난 것은 버린다(서버도 SIGNUP_EXPIRED 를 준다).

/** 가입 요청 토큰 유효 시간(API-USR-02, 30분) */
export const SIGNUP_TICKET_TTL_MS = 30 * 60_000;

export type SavedSignup = { loginId: string; password: string; token: string; startedAt: number };

let saved: SavedSignup | null = null;

/** 이어 갈 가입 요청. 없거나 30분이 지났으면 null(지난 것은 지운다) */
export function readSavedSignup(now = Date.now()): SavedSignup | null {
  if (saved && now - saved.startedAt >= SIGNUP_TICKET_TTL_MS) saved = null;
  return saved;
}

export function saveSignup(value: SavedSignup): void {
  saved = value;
}

/** 가입이 끝났거나(본인인증 확인), 시간이 지났거나, 요청이 끝났을 때 */
export function forgetSignup(): void {
  saved = null;
}
