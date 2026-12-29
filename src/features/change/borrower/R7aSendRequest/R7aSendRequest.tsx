// 7a 변경 요청 보내기: 고치기(s1) → 확인(s2). 피그마 1208 프론트 1258:9906(12.16), 빌린 사람 화면, 주인 진성민(4.6.1)
// 빌려준 사람이 먼저 바꿔 주는 7f(lender/R7fOffer)도 규칙이 같아 이 화면을 쓴다. 다른 것은 글, 미루기 칸의 「지금」 줄, 갚기 결과를 기다릴 때의 배너다.
// 보낸 뒤(s3 답 기다림, s4 새 차용증 서명)는 R7aWaiting, 어느 화면을 그릴지는 SendChangeRoute 가 서버 상태로 고른다.
// 요청에는 요청번호가 없다(API-CTR-29). 결과를 모르면 다시 보내지 않고 약속을 먼저 읽어, 저장돼 있으면 답 기다림으로, 그대로면 사용자가 다시 누르게 한다.
// 회차가 바뀌면(그사이 갚음, 다른 기기에서 바꿈) 고치던 안을 버리고 지금 일정에서 다시 시작한다.

import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { changeKeys, useAnswerSending, useAnswerUnread, useChangeSend } from '@/api/change';
import { contractKeys } from '@/api/contract';
import { appToday } from '@/api/repay';
import { useMyName } from '@/api/sign';
import {
  draftFor,
  draftFromPlan,
  draftProblem,
  newScheduleOf,
  nextDueOf,
  nothingToChangeCopy,
  openSchedule,
  rejectedPlans,
  rejectedResult,
  reproposeBlock,
  reproposeBlockCopy,
  sameSchedule,
  sendCopy,
  sendCount,
  sendFailure,
  type ChangeDraft,
  type ReproposeBlock,
  type SendDialog,
} from '@/domain/changeRequest';
import { peerCall } from '@/domain/contractDetail';
import { toastConnectError } from '@/features/connect/shared/connectErrors';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { ReceivedPage } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { sealOnce } from '@/lib/sealOnce';
import { useAliveRef } from '@/lib/useAliveRef';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { ChangeHistory, ChangeRequest, ChangeType, Contract, InstallmentList, ScheduleItem } from '@/types';
import type { SheetAction } from '@/ui/Sheet';
import { useNow } from '@/ui/useNow';

import { ChangeSheet, SEND_STEPS, SEND_TITLE, unreadSpec, type DialogSpec } from '../../shared/parts/ChangeParts';
import { S1Edit } from './S1Edit';
import { S2Confirm } from './S2Confirm';

/** 날짜가 바뀌는 것(고를 수 있는 첫날)을 보는 간격 */
const CLOCK_MS = 60_000;
/** 누른 순간의 날짜. 누를 때만 부른다 */
const todayNow = (contractId: number): string => appToday(Date.now(), contractId);

type Props = {
  contractId: number;
  detail: Contract;
  /** detail 을 받은 시각. 답을 보낸 뒤 다시 읽었는지 가린다 */
  readAt: number;
  list: InstallmentList;
  history: ChangeHistory | undefined;
  /** 주소 값 type(연체 화면이 나누기, 미루기를 고르고 들어옴) */
  type: ChangeType;
  /** 7c 에서 고쳐서 다시 제안할 거절된 요청 */
  from: ChangeRequest | null;
  onSent: (change: ChangeRequest) => void;
  /** 이미 보낸 요청 보기(a1). 없으면 onSent 와 같다 */
  onSeeSent?: (change: ChangeRequest) => void;
  /** 약속 상세로 */
  onLeave: () => void;
  onBack: () => void;
  onReread: () => void;
  rereading: boolean;
};

/** 보내기 전에 이미 아는 막힘. 서버가 다시 본다 */
function blockOf(detail: Contract, list: InstallmentList): SendDialog | null {
  const { pendingChange, changeLimits, myRole } = detail;
  if (pendingChange) return pendingChange.requesterRole === myRole ? 'mine' : 'theirs';
  if (changeLimits && changeLimits.changesUsed >= changeLimits.changesMax) return 'limit';
  return list.pendingRepayment ? 'repaying' : null;
}

export function R7aSendRequest({ contractId, detail, readAt, list, history, type, from, onSent, onSeeSent = onSent, onLeave, onBack, onReread, rereading }: Props) {
  const client = useQueryClient();
  const alive = useAliveRef();
  const go = useNavigateOnce();
  const single = useSingleFlight();
  const ticked = appToday(useNow(CLOCK_MS), contractId);
  /** 보내기를 누른 순간의 날짜. 화면의 시계는 1분마다 가서 그보다 앞설 수 있다 */
  const [pressedDay, setPressedDay] = useState('');
  const today = pressedDay > ticked ? pressedDay : ticked;
  const call = peerCall(detail.peer?.name);
  const peerName = detail.peer?.name ?? '상대';
  const myCall = peerCall(useMyName(detail.myRole));
  const limits = detail.changeLimits ?? null;
  const lender = detail.myRole === 'LENDER';
  const sending = useAnswerSending(contractId);
  const unread = useAnswerUnread(contractId, readAt);

  const open = openSchedule(list.installments);
  const openKey = JSON.stringify(open);
  const start = (): ChangeDraft | null => (from && draftFromPlan(open, from, today)) ?? (open[0] ? draftFor(open[0], type, today, nextDueOf(open, open[0].label)) : null);
  const [draft, setDraft] = useState(start);
  const [step, setStep] = useState<'edit' | 'confirm'>('edit');
  const [message, setMessage] = useState('');
  const [drawnKey, setDrawnKey] = useState(openKey);
  if (drawnKey !== openKey) {
    setDrawnKey(openKey);
    setDraft(start);
    setStep('edit');
  }

  const blocked = blockOf(detail, list);
  /** 7f 는 갚기 결과를 기다리는 동안 배너로 말하고 「확인하러 가기」를 끈다(피그마 7f a2 상태) */
  const waitingPay = lender && blocked === 'repaying';
  // 이미 막혀 있으면 들어오자마자 까닭을 알린다(a1, a1b, a6). 배너로 말하는 것은 뺀다
  const [dialog, setDialog] = useState<SendDialog | null>(waitingPay ? null : blocked);
  // 거절 결과(7c, 7p)에서 왔으면 고치는 사이 다시 제안 기한이 지났는지 넘기기와 보내기 직전에 다시 본다(7c a1, a2)
  const requestsMax = limits?.requestsMax ?? 3;
  const rejected = from && rejectedResult(history, detail.myRole, from.changeId);
  const [stopped, setStopped] = useState<ReproposeBlock | null>(null);
  /** 화면의 시계는 1분마다 가서, 누른 순간의 날짜로 다시 본다. 막혔으면 알리고 true */
  const stopIfOver = (): boolean => {
    const block = rejected && reproposeBlock(rejected, requestsMax, todayNow(contractId));
    if (block) setStopped(block);
    return Boolean(block);
  };
  /** 서버가 거절된 안과 같다고 한 일정 */
  const [refused, setRefused] = useState<ScheduleItem[] | null>(null);
  /** 보냈는데 약속을 다시 못 읽음. 다시 읽히면 저장됐는지 가린다 */
  const [lost, setLost] = useState<{ schedule: ScheduleItem[]; readAt: number } | null>(null);
  const lastSent = useRef<ScheduleItem[]>([]);

  const target = open.find(({ label }) => label === draft?.label);
  const schedule = draft && newScheduleOf(open, draft);
  const problem = draft && target ? draftProblem(target, draft, today, nextDueOf(open, target.label)) : 'DATE';

  const send = useChangeSend(contractId, {
    onDone: (_kind, change) => {
      if (alive.current) onSent(change);
    },
    onFailed: (_kind, error) => {
      if (!alive.current) return;
      const fresh = client.getQueryData<Contract>(contractKeys.detail(contractId));
      const notRead = client.getQueryData<number | null>(changeKeys.answerUnread(contractId)) != null;
      const next = sendFailure(error, lastSent.current, fresh, notRead);
      switch (next) {
        case 'sent':
          return onSent(fresh?.pendingChange as ChangeRequest);
        case 'unread':
          setDialog(null);
          return setLost({ schedule: lastSent.current, readAt: client.getQueryState(contractKeys.detail(contractId))?.dataUpdatedAt ?? 0 });
        case 'moved':
          return onLeave();
        case 'same':
          return setRefused(lastSent.current);
        case 'other':
          return toastConnectError(error);
        case 'repaying':
          if (lender) {
            setStep('edit');
            onReread();
          }
          return setDialog(next);
        case 'schedule':
        case 'splits':
          setStep('edit');
          return setDialog(next);
        default:
          return setDialog(next);
      }
    },
  });

  // 다시 못 읽던 약속을 새로 읽음: 저장돼 있으면 답 기다림으로, 아니면 아직 모른다고 알린다
  const { pendingChange: pending } = detail;
  const reread = lost !== null && !unread && readAt !== lost.readAt;
  const saved = reread && pending !== null && pending.requesterRole === detail.myRole && sameSchedule(pending.after, lost.schedule) ? pending : null;
  if (reread && !saved) {
    setLost(null);
    setDialog(blocked === 'mine' || blocked === 'theirs' ? blocked : 'unsure');
  }
  useEffect(() => {
    if (saved) onSent(saved);
  }, [onSent, saved]);

  const submit = () => {
    if (!schedule || !draft || sending || unread) return;
    setDialog(null);
    if (stopIfOver()) return;
    // 확인 화면에서 자정을 넘기면 날짜가 안 맞을 수 있어, 누른 순간의 날짜로 다시 본다. 고치기가 까닭을 보인다
    const day = todayNow(contractId);
    setPressedDay(day);
    if (!target || draftProblem(target, draft, day, nextDueOf(open, target.label)) !== null) return setStep('edit');
    lastSent.current = schedule;
    const text = message.trim();
    single((done) =>
      send.mutate({ kind: 'send', body: sealOnce({ type: draft.type, newSchedule: schedule, source: 'MANUAL' as const, ...(text ? { message: text } : null) }) }, { onSettled: done }),
    );
  };

  const confirming = step === 'confirm';
  const toEdit = () => setStep('edit');
  const back = () => {
    if (!confirming) return onBack();
    if (!sending) toEdit();
  };

  const same = schedule !== null && [...rejectedPlans(history, detail.myRole), ...(refused ? [refused] : [])].some((plan) => sameSchedule(plan, schedule));

  const close = () => setDialog(null);
  const closer: SheetAction = { label: '닫기', onPress: close };
  const ok = { primary: { label: '확인', onPress: close }, onClose: close };
  const toDetail = { primary: { label: '약속 보기', onPress: onLeave }, onClose: onLeave };
  const actions: Record<SendDialog, Pick<DialogSpec, 'primary' | 'secondary' | 'onClose'>> = {
    mine: pending ? { primary: { label: '보낸 요청 보기', onPress: () => onSeeSent(pending) }, secondary: closer, onClose: close } : ok,
    theirs: pending
      ? {
          primary: { label: '받은 요청 보기', onPress: () => go(() => router.push({ pathname: '/contract/[id]/change/review', params: { id: String(contractId), requestId: String(pending.changeId) } })) },
          secondary: closer,
          onClose: close,
        }
      : ok,
    failed: { primary: { label: '다시 보내기', onPress: submit }, secondary: closer, onClose: close },
    limit: toDetail,
    requests: toDetail,
    splits: ok,
    repaying: ok,
    schedule: lender ? { ...ok, primary: { label: '다시 고치기', onPress: close } } : ok,
    unsure: ok,
  };
  const spec: DialogSpec | null = unread
    ? unreadSpec({ reread: onReread, reading: rereading, home: () => go(goHome) })
    : rejected && stopped
      ? { ...reproposeBlockCopy(stopped, rejected, requestsMax), tag: '예외', ...toDetail }
      : dialog && { ...sendCopy(dialog, call, { changesMax: limits?.changesMax ?? 3, requestsMax }, lender), tag: '예외', ...actions[dialog] };
  // 고치는 사이 회차를 모두 갚음(다른 기기 등): 빈 화면 대신 까닭을 알리고 약속 상세로
  if (!draft || !target || !schedule)
    return (
      <>
        <ReceivedPage title={SEND_TITLE} steps={SEND_STEPS} step={0} onBack={onBack}>
          {null}
        </ReceivedPage>
        <ChangeSheet spec={unread ? spec : { ...nothingToChangeCopy(lender), tag: '예외', ...toDetail }} />
      </>
    );
  return (
    <>
      <ReceivedPage key={step} title={SEND_TITLE} steps={SEND_STEPS} step={confirming ? 1 : 0} onBack={back}>
        {confirming ? (
          <S2Confirm
            lender={lender}
            peerName={peerName}
            call={call}
            myCall={myCall}
            limits={limits}
            plan={{ before: open, after: schedule }}
            installments={list.installments}
            message={message}
            onMessage={setMessage}
            count={sendCount(history, detail.myRole, limits)}
            same={same}
            sending={sending}
            disabled={unread || blocked !== null}
            onSend={submit}
            onBack={toEdit}
          />
        ) : (
          <S1Edit
            lender={lender}
            repaying={waitingPay}
            peerName={peerName}
            limits={limits}
            list={list}
            target={target}
            draft={draft}
            problem={problem}
            today={today}
            nextDue={nextDueOf(open, target.label)}
            onPick={(label) => {
              const item = open.find((one) => one.label === label);
              if (item && label !== draft.label) setDraft(draftFor(item, draft.type, today, nextDueOf(open, label)));
            }}
            onChange={setDraft}
            onNext={() => {
              if (stopIfOver()) return;
              if (!blocked) return setStep('confirm');
              setDialog(blocked);
              onReread();
            }}
          />
        )}
      </ReceivedPage>
      <ChangeSheet spec={spec} />
    </>
  );
}
