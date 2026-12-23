// 날짜 알림 보내기 시도 기억(화면보다 오래 사는 메모리), 주인 탁유진(12번, PR #81 코드래빗)
// 날짜 알림(API-TR-08)에는 요청번호가 없어, 결과를 모른 채 F8b 를 나갔다 다시 들어와 같은 내용을 보내면 같은 알림이 두 줄 생길 수 있다.
// 그때 내역(API-TR-10)에서 앞 시도를 찾게, 결과가 확인되지 않은 시도의 「보내기 전 알림 번호」와 보낸 값을 여기 둔다.
// 갚기 시도 기억(repayAttempts.ts)과 같은 방식: 계정(내 정보 API-USR-19 의 userId)과 약속 번호로 하나를 기억하고, 다른 계정에는 보이지 않는다.
// 로그아웃이나 401 로 세션이 끝나도 지우지 않는다. 저장소(AsyncStorage 등)와 기록(console)에 쓰지 않고 앱을 끄면 사라진다.
// 언제 적고 지우는지는 F8b hooks/useNotifySend. 이 파일은 node --test 로도 읽을 수 있게 '@/' 경로 별칭을 쓰지 않는다.

import type { CreateOverdueNoteRequest } from '../types/index.ts';

/** 결과를 확인하지 못한 시도: 보내기 전 알림 번호와 보낸 값 */
export type NoteAttempt = { before: ReadonlySet<number>; body: CreateOverdueNoteRequest };

const attempts = new Map<string, NoteAttempt>();

const slot = (userId: number, contractId: number) => `${userId}:${contractId}`;

/** 이 계정이 이 약속에서 결과를 확인하지 못한 시도. 없으면 null */
export function openNoteAttempt(userId: number, contractId: number): NoteAttempt | null {
  return attempts.get(slot(userId, contractId)) ?? null;
}

/** 시도를 기억한다(앞 시도는 새 시도로 바뀐다) */
export function keepNoteAttempt(userId: number, contractId: number, attempt: NoteAttempt): void {
  attempts.set(slot(userId, contractId), attempt);
}

/** 결과를 알게 된 시도를 지운다. 그 사이 새 시도로 바뀌었으면 새 시도는 남긴다 */
export function dropNoteAttempt(userId: number, contractId: number, attempt: NoteAttempt): void {
  const name = slot(userId, contractId);
  if (attempts.get(name) === attempt) attempts.delete(name);
}

/** 모두 지운다(테스트만 쓴다. 앱은 로그아웃 때도 지우지 않는다) */
export function clearNoteAttempts(): void {
  attempts.clear();
}
