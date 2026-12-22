// F8b 날짜 알림 보내기(API-TR-08), 주인 탁유진(12번)
// 누르는 동안 잠그고(처리 중), 한 번에 하나만 보낸다. 저절로 다시 보내지 않는다(a2 「다시 알리기」를 눌러야 다시).
// TR-08 에는 요청번호(Idempotency-Key)가 없어(src/api/MISSING.md) 같은 알림이 두 줄 생기지 않게 앱이 내역(API-TR-10)으로 막는다.
//   1. 보내기 전에 늘 내역을 새로 읽는다. 못 읽으면 보내지 않고 a2.
//   2. 결과를 모르게 끝나면(연결 끊김, 시간 초과, 429, 5xx) 그 시도의 「보내기 전 알림 번호」와 보낸 값을 기억하고, 내역을 읽어
//      보내기 전에 없던 같은 알림이 있으면 보낸 것으로(s4) 본다.
//   3. 확인하지 못한 시도가 남아 있으면 다시 누를 때 POST 보다 먼저 내역을 읽어 기억한 값으로 찾는다. 있으면 s4, 내역을 못 읽으면
//      보내지 않고 a2 그대로, 내역을 읽었는데 없을 때만 다시 보낸다.
// 보낸 내용(사정, 보낼 말)은 기록(console)에 남기지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { contractKeys } from '@/api/contract';
import { createOverdueNote, listOverdueNotes, overdueKeys } from '@/api/repay';
import { findSentNote, sendOutcome } from '@/domain/overdue';
import type { CreateOverdueNoteRequest, OverdueNote } from '@/types';

export type NotifyResult = { kind: 'sent'; note: OverdueNote } | { kind: 'failed' } | { kind: 'reload' } | { kind: 'blocked'; message: string } | { kind: 'busy' };

/** 결과를 확인하지 못한 시도: 보내기 전 알림 번호와 보낸 값 */
type Unconfirmed = { before: Set<number>; body: CreateOverdueNoteRequest };

/** 내역을 읽는다. 못 읽으면 null */
async function readNotes(contractId: number): Promise<OverdueNote[] | null> {
  try {
    return (await listOverdueNotes(contractId)).items;
  } catch {
    return null;
  }
}

export function useNotifySend(contractId: number) {
  const client = useQueryClient();
  const [sending, setSending] = useState(false);
  const lock = useRef(false);
  const unconfirmed = useRef<Unconfirmed | null>(null);

  const send = useCallback(
    async (body: CreateOverdueNoteRequest): Promise<NotifyResult> => {
      if (lock.current) return { kind: 'busy' };
      lock.current = true;
      setSending(true);
      try {
        // 보내기 전에 늘 내역부터(못 읽으면 보내지 않음)
        const items = await readNotes(contractId);
        if (!items) return { kind: 'failed' };
        const last = unconfirmed.current;
        if (last) {
          const found = findSentNote(items, last.before, last.body);
          if (found) {
            unconfirmed.current = null;
            return { kind: 'sent', note: found };
          }
          // 내역을 읽었고 앞 시도의 알림이 없음: 이제 보내도 된다
          unconfirmed.current = null;
        }
        const before = new Set(items.map((note) => note.noteId));
        try {
          const note = await createOverdueNote(contractId, body);
          return { kind: 'sent', note };
        } catch (error) {
          const outcome = sendOutcome(error);
          if (outcome.kind === 'reload') {
            // 그 사이 연체가 풀림: 약속과 회차를 새로 읽으면 화면이 b2 로 바뀐다
            await client.invalidateQueries({ queryKey: contractKeys.all });
            return { kind: 'reload' };
          }
          if (outcome.kind === 'blocked') return outcome;
          // 결과를 모름: 기억하고 내역으로 확인
          unconfirmed.current = { before, body };
          const fresh = await readNotes(contractId);
          const found = fresh ? findSentNote(fresh, before, body) : null;
          if (found) {
            unconfirmed.current = null;
            return { kind: 'sent', note: found };
          }
          return { kind: 'failed' };
        }
      } finally {
        lock.current = false;
        setSending(false);
        void client.invalidateQueries({ queryKey: overdueKeys.notes(contractId) });
      }
    },
    [client, contractId],
  );

  return { send, sending };
}
