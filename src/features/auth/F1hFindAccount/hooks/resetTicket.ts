// F1h → F1h 이어서로 넘기는 비밀번호 재설정 표, 주인 탁유진
// 아이디 찾기(API-USR-17)가 준 재설정 토큰(passwordResetToken, 5분, 한 번만)과 가린 아이디를 메모리에만 둔다.
// 토큰은 주소, 저장소, 로그에 넣지 않는다(AGENTS.md). 그래서 새로고침하거나 5분이 지나면 표가 없어지고
// F1h 이어서는 a2 「아이디 확인이 필요해요」를 띄운다(피그마 「본인인증 없이 들어오면 → a2」).
// 표는 그 표를 만든 아이디 찾기 한 번(흐름 번호)과 묶는다. F1h 가 흐름 번호만 주소로 넘기고(토큰이 아님),
// F1h 이어서는 그 번호의 표만 읽고 지운다. 그사이 다른 아이디 찾기가 새 표를 만들었으면 앞 흐름은 표를 못 읽고(a2),
// 앞 흐름이 끝나도 새 표를 지우지 않는다.
// 이 파일은 node --test 로도 읽는다.

export type ResetTicket = { flow: string; token: string; maskedLoginId: string; issuedAt: number };

/** 토큰 유효 시간(API-USR-16, 17: 5분). 서버보다 조금 먼저 끝난 것으로 본다 */
export const RESET_TICKET_TTL_MS = 5 * 60_000 - 10_000;

let ticket: ResetTicket | null = null;
let seq = 0;

/** 표를 두고 흐름 번호를 돌려준다. 앞에 있던 표는 버린다 */
export function saveResetTicket(token: string, maskedLoginId: string, now = Date.now()): string {
  seq += 1;
  const flow = `${now.toString(36)}-${seq}`;
  ticket = { flow, token, maskedLoginId, issuedAt: now };
  return flow;
}

/** 그 흐름의 아직 쓸 수 있는 표. 없거나, 다른 흐름의 표거나, 시간이 지났으면 null */
export function readResetTicket(flow: string | undefined, now = Date.now()): ResetTicket | null {
  if (ticket && now - ticket.issuedAt >= RESET_TICKET_TTL_MS) ticket = null;
  if (!ticket || !flow || ticket.flow !== flow) return null;
  return ticket;
}

/** 그 흐름의 표만 지운다(다른 흐름이 새로 만든 표는 그대로) */
export function clearResetTicket(flow: string | undefined): void {
  if (ticket && flow && ticket.flow === flow) ticket = null;
}
