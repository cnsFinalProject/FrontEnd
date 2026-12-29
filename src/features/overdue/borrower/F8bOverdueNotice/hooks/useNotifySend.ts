// F8b 날짜 알림 보내기(API-TR-08), 주인 탁유진(12번)
// 누르는 동안 잠그고(처리 중), 한 번에 하나만 보낸다. 저절로 다시 보내지 않는다(a2 「다시 남기기」를 눌러야 다시).
// TR-08 에는 요청번호(Idempotency-Key)가 없어(src/api/MISSING.md) 같은 알림이 두 줄 생기지 않게 앱이 내역(API-TR-10)으로 막는다.
//   1. 보내기 전에 늘 내역을 새로 읽는다. 못 읽으면 보내지 않고 a2.
//   2. 보낼 때 그 시도의 「보내기 전 알림 번호」와 보낸 값을 기억한다. 결과를 모르게 끝나면(연결 끊김, 시간 초과, 429, 5xx) 내역을 읽어
//      보내기 전에 없던 같은 알림이 있으면 보낸 것으로(s4) 본다. 보냈거나 확실히 거절됐으면 기억을 지운다(일부러 다시 남기는 것은 그대로 됨).
//   3. 확인하지 못한 시도가 남아 있으면 다시 누를 때 방금 읽은 내역에서 기억한 값으로 찾는다. 있고 지금 보내려는 값(날짜, 사정, 보낼 말)과
//      같으면 s4. 값을 고쳤으면 앞 알림은 두고 고친 값을 새로 보낸다. 내역에 없을 때도 새로 보낸다.
// 기억은 화면을 나갔다 들어와도 남게 계정별 앱 메모리(store/overdueNoteAttempts)에 둔다. 내 정보(userId)를 아직 못 읽었으면
// 남기기를 막지 않고 이 화면 안에서만 기억한다.
// 보낸 내용(사정, 보낼 말)은 기록(console)에 남기지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { contractKeys } from '@/api/contract';
import { createOverdueNote, listOverdueNotes, overdueKeys } from '@/api/repay';
import { userKeys } from '@/api/user';
import { findSentNote, lateInstallments, sameNoteBody, sendOutcome } from '@/domain/overdue';
import { dropNoteAttempt, keepNoteAttempt, openNoteAttempt, type NoteAttempt } from '@/store/overdueNoteAttempts';
import type { CreateOverdueNoteRequest, InstallmentList, Me, OverdueNote } from '@/types';

export type NotifyResult = { kind: 'sent'; note: OverdueNote } | { kind: 'failed' } | { kind: 'reload' } | { kind: 'blocked'; message: string } | { kind: 'busy' };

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
  /** 내 정보를 못 읽었을 때만 쓰는 화면 안 기억 */
  const local = useRef<NoteAttempt | null>(null);

  const send = useCallback(
    async (body: CreateOverdueNoteRequest): Promise<NotifyResult> => {
      if (lock.current) return { kind: 'busy' };
      lock.current = true;
      setSending(true);
      // 화면이 이미 읽은 내 정보(useMe)만 본다. 기다리지 않아 내 정보 때문에 남기기가 막히지 않는다.
      // 누를 때의 계정으로 정해 두어, 답을 기다리는 사이 계정이 바뀌어도 보낸 계정에만 적는다
      const userId = client.getQueryData<Me>(userKeys.me)?.userId ?? null;
      const keep = (attempt: NoteAttempt) => {
        if (userId === null) local.current = attempt;
        else keepNoteAttempt(userId, contractId, attempt);
      };
      const forget = (attempt: NoteAttempt) => {
        if (local.current === attempt) local.current = null;
        if (userId !== null) dropNoteAttempt(userId, contractId, attempt);
      };
      try {
        // 보내기 전에 늘 내역부터(못 읽으면 보내지 않음)
        const items = await readNotes(contractId);
        if (!items) return { kind: 'failed' };
        const last = local.current ?? (userId === null ? null : openNoteAttempt(userId, contractId));
        if (last) {
          const found = findSentNote(items, last.before, last.body);
          // 앞 시도가 보내졌든 아니든 이제 결과를 안다
          forget(last);
          // 같은 값이면 이미 보낸 것. 값을 고쳤으면 앞 알림은 남기고 고친 값을 아래에서 새로 보낸다
          if (found && sameNoteBody(last.body, body)) return { kind: 'sent', note: found };
        }
        const attempt: NoteAttempt = { before: new Set(items.map((note) => note.noteId)), body };
        keep(attempt);
        try {
          const note = await createOverdueNote(contractId, body);
          forget(attempt);
          return { kind: 'sent', note };
        } catch (error) {
          const outcome = sendOutcome(error);
          if (outcome.kind === 'reload') {
            forget(attempt);
            // 그 사이 연체가 풀림: 약속과 회차를 새로 읽으면 화면이 b2 로 바뀐다.
            // 새로 읽어도(또는 못 읽어서) 아직 밀린 회차가 보이면 화면이 그대로라 공통 알림창으로 알린다
            await client.invalidateQueries({ queryKey: contractKeys.all });
            const list = client.getQueryData<InstallmentList>(contractKeys.installments(contractId));
            return list && lateInstallments(list).length > 0 ? { kind: 'blocked', message: outcome.message } : { kind: 'reload' };
          }
          if (outcome.kind === 'blocked') {
            forget(attempt);
            return outcome;
          }
          // 결과를 모름: 기억해 둔 채 내역으로 확인
          const fresh = await readNotes(contractId);
          const found = fresh ? findSentNote(fresh, attempt.before, body) : null;
          if (found) {
            forget(attempt);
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
