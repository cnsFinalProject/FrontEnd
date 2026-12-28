// 7m 의 답: 수락(API-CTR-31), 거절(32), 수락 취소(36). 주인 탁유진(18번)
// 요청번호가 없어 저절로 다시 보내지 않는다. 결과를 모르면 다시 읽은 약속으로 판단하고(domain answerFailure), 그대로면 사용자가 다시 누른다.
// 응답만 잃었고 다시 읽으니 보낸 대로 돼 있으면 성공했을 때와 똑같이 알린다. 다른 까닭으로 끝났으면 알리지 않는다.
// 답을 다시 읽은 뒤에 결과를 알린다(src/api/change.ts useChangeAnswer). 거절 이유와 말은 sealOnce 로 감싸 요청 기록에 남기지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { changeKeys, useChangeAnswer, type ChangeAnswer } from '@/api/change';
import {
  answerFailure,
  rejectedToast,
  undoneToast,
  type AnswerFailure,
  type AnswerKind,
  type ReceivedDialog,
  type ToastCopy,
} from '@/domain/bundleReceived';
import { toastConnectError } from '@/features/connect/shared/connectErrors';
import { sealOnce } from '@/lib/sealOnce';
import { useAliveRef } from '@/lib/useAliveRef';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { RejectChangeRequest } from '@/types';
import { toast } from '@/ui/toast';

import { freshView } from './freshView';
import type { ReceivedData } from './useReceivedData';

const UNSURE: Readonly<Record<AnswerKind, ReceivedDialog>> = { accept: 'unsureAccept', reject: 'unsureReject', undo: 'unsureUndo' };

/** 막힌 까닭마다 띄울 알림창. 없으면(이미 바뀜, 다시 못 읽음, 서버 글) 닫는다 */
const BLOCKED: Partial<Record<AnswerFailure, ReceivedDialog>> = { repaying: 'repayingAccept', balance: 'balanceAccept', expired: 'expired' };

const show = ({ message, sub }: ToastCopy) => toast(message, sub === undefined ? undefined : { sub });

type Options = {
  open: (dialog: ReceivedDialog | null) => void;
  /** 거절이 저장됨 */
  onRejected: () => void;
  /** 거절을 보내다 서버 글로 막힘. 시트가 덮으면 토스트가 안 보인다 */
  onRejectFailed: () => void;
  /** 화면이 떠 있으면 거절 토스트를 부른 화면이 띄운다(7b 는 다시 제안할 수 있는 날을 이력에서 읽어 함께 말한다, 진성민 12.28) */
  quiet?: boolean;
  /** 503 을 저장 안 됨으로 보지 않고 결과 모름으로 알린다(7b, 진성민 12.28). 안 주면 서버 글 그대로 */
  doubt503?: boolean;
};

export function useReceivedAnswer(data: ReceivedData, { open, onRejected, onRejectFailed, quiet = false, doubt503 = false }: Options) {
  const { contractId, change, paperVersion, view } = data;
  const { changeId } = change;
  const client = useQueryClient();
  const alive = useAliveRef();
  const single = useSingleFlight();
  /** 결과를 모른 채 끝난 답. 다시 보내면 비운다 */
  const [lost, setLost] = useState<{ kind: AnswerKind } | null>(null);
  const told = useRef(lost);

  const answer = useChangeAnswer(contractId, {
    onDone: (kind, next) => {
      // 떠난 화면이어도 보낸 결과는 알린다
      if (kind === 'reject' && !(quiet && alive.current)) show(rejectedToast);
      if (kind === 'undo' && next.status === 'PENDING') show(undoneToast(next.expiresAt));
      if (!alive.current) return;
      open(null);
      if (kind === 'reject') onRejected();
    },
    onFailed: (kind, error) => {
      if (!alive.current) return;
      const unread = client.getQueryData<number | null>(changeKeys.answerUnread(contractId)) != null;
      const fresh = freshView(client, contractId, changeId, paperVersion);
      const next = answerFailure(kind, error, fresh, unread, doubt503);
      const unknown = answerFailure(kind, error, null, false, doubt503) === 'unsure';
      if (unknown) setLost({ kind });
      // 약속도 못 읽었으면 다시 읽힌 뒤에 말한다(그사이 화면이 바뀌면 뜨지 않는다)
      const unsure = next === 'unsure' || (next === 'unread' && unknown);
      open(unsure ? UNSURE[kind] : (BLOCKED[next] ?? null));
      if (next !== 'other') return;
      if (kind === 'reject') onRejectFailed();
      toastConnectError(error);
    },
  });

  // 응답을 잃은 거절과 수락 취소가 저장돼 있는 것을 봄. 끝난 까닭은 이력을 읽은 뒤에 알 수 있어 화면이 바뀔 때마다 본다
  const saved = (lost?.kind === 'reject' && view === 'rejected') || (lost?.kind === 'undo' && view === 'respond');
  const { expiresAt } = change;
  useEffect(() => {
    if (!saved || told.current === lost) return;
    told.current = lost;
    if (lost?.kind === 'undo') return show(undoneToast(expiresAt));
    if (!quiet) show(rejectedToast);
    onRejected();
  }, [expiresAt, lost, onRejected, quiet, saved]);

  const send = (value: ChangeAnswer) => {
    if (data.sending || data.unread) return;
    setLost(null);
    single((done) => answer.mutate(value, { onSettled: done }));
  };
  return {
    accept: () => send({ kind: 'accept', changeId }),
    reject: (body: RejectChangeRequest) => send({ kind: 'reject', changeId, body: sealOnce(body) }),
    undo: () => send({ kind: 'undo', changeId }),
  };
}
