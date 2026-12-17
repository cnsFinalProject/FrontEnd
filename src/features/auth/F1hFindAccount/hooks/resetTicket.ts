// F1h → F1h 이어서로 넘기는 비밀번호 재설정 표, 주인 탁유진
// 아이디 찾기(API-USR-17)가 준 재설정 토큰(passwordResetToken, 5분, 한 번만)과 가린 아이디를 메모리에만 둔다.
// 토큰은 주소, 저장소, 로그에 넣지 않는다(AGENTS.md). 그래서 새로고침하거나 5분이 지나면 표가 없어지고
// F1h 이어서는 a2 「아이디 확인이 필요해요」를 띄운다(피그마 「본인인증 없이 들어오면 → a2」).
// 이 파일은 node --test 로도 읽는다.

export type ResetTicket = { token: string; maskedLoginId: string; issuedAt: number };

/** 토큰 유효 시간(API-USR-16, 17: 5분). 서버보다 조금 먼저 끝난 것으로 본다 */
export const RESET_TICKET_TTL_MS = 5 * 60_000 - 10_000;

let ticket: ResetTicket | null = null;

export function saveResetTicket(token: string, maskedLoginId: string, now = Date.now()): void {
  ticket = { token, maskedLoginId, issuedAt: now };
}

/** 아직 쓸 수 있는 표. 없거나 시간이 지났으면 null */
export function readResetTicket(now = Date.now()): ResetTicket | null {
  if (ticket && now - ticket.issuedAt >= RESET_TICKET_TTL_MS) ticket = null;
  return ticket;
}

export function clearResetTicket(): void {
  ticket = null;
}
