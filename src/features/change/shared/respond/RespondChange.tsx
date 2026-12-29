// 받은 변경 제안에 답하기: 7b(빌려준 사람), 7e(다시 온 제안), 7h(빌린 사람)가 같이 쓰는 흐름. 피그마 1208 프론트 12.16, 주인 진성민(4.6.2, 4.6.5, 4.6.7)
// 받은 요청(s1) → 수락(a1) → 새 차용증 서명 → 상대 서명 기다림 → 변경 완료(7d), 또는 거절. 화면은 서버 상태로만 고른다.
// 세 화면이 다른 것은 look 하나로 고른다: 머리 글, 견준 칸, 거절 이유를 여는 모양(7b 는 화면, 7e 와 7h 는 시트), 알림창의 내 이름.
// 읽기, 답, 서명의 규칙은 묶음 요청(7m)과 같아 그 훅을 그대로 쓴다. 수락 취소는 없다(API-CTR-36 은 묶음 요청용).
// 결과를 기다리는 갚기(API-TR-03 pendingRepayment)가 있는 동안에는 배너를 두고 수락만 끈다. 거절은 된다.
// 결과를 모르면 다시 보내지 않고 약속을 먼저 읽는다. 끝난 요청은 a5(답 기한), a7(상대가 거둠), 그 밖의 까닭으로 알리고 약속 상세로 보낸다.
// 주소는 /contract/[id]/change/review, 이 화면을 고르는 곳은 change/shared/ReceivedChangeRoute.

import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useChangeHistory } from '@/api/change';
import { useInstallments } from '@/api/contract';
import {
  balanceChangedCopy,
  expiredCopy,
  rejectBody,
  repayingCopy,
  shownDialog,
  unsureCopy,
  type DialogCopy,
  type ReceivedDialog,
} from '@/domain/bundleReceived';
import {
  acceptSingleCopy,
  canRepropose,
  endedSingleCopy,
  myRepayingCopy,
  myRepayingSignCopy,
  previousRequest,
  rejectedSub,
  rejectSingleCopy,
  signedSingleCopy,
  withdrawnCopy,
} from '@/domain/changeRequest';
import { useMyName } from '@/api/sign';
import { peerCall } from '@/domain/contractDetail';
import { kstDateOf } from '@/domain/dates';
import { formatDeadline, parseDeadline } from '@/domain/remaining';
import { CONFIRMING_POLL_MS } from '@/features/contract/shared/hooks/detailPoll';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { useChangeSign } from '@/features/helper/lender/R7mBundleReceived/hooks/useChangeSign';
import { useReceivedAnswer } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedAnswer';
import { useReceivedData } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedData';
import { RECEIVED_STEP, ReceivedPage } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { S2RejectSheet, type RejectDraft } from '@/features/helper/lender/R7mBundleReceived/S2RejectSheet';
import { SignNewPaper } from '@/features/helper/lender/R7mBundleReceived/SignNewPaper';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { ChangeRequest, Contract } from '@/types';
import { toast } from '@/ui/toast';

import { ChangeSheet, unreadSpec, type DialogSpec } from '../parts/ChangeParts';
import { NewPaperSummary } from '../parts/NewPaperSummary';
import { signSpec } from '../parts/signDialogs';
import { R7dChanged } from '../R7dChanged';
import { S1Proposal } from './S1Proposal';
import { S2Reason } from './S2Reason';

/** answer 7b, resent 7e, offer 7h */
export type RespondLook = 'answer' | 'resent' | 'offer';

export type RespondProps = {
  contractId: number;
  /** 이 화면을 고를 때 읽은 약속과 요청. 뒤에는 이 화면이 스스로 다시 읽는다 */
  detail: Contract;
  change: ChangeRequest;
};

const EMPTY_DRAFT: RejectDraft = { reason: null, message: '' };
const TITLE = '일정 바꾸기 요청';
const STEPS = ['제안 보기', '답하기', '새 차용증'] as const;

export function RespondChange({ contractId, detail, change: opened, look }: RespondProps & { look: RespondLook }) {
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const data = useReceivedData(contractId, detail, opened);
  const { view, section, closed, missing, call, change } = data;
  const list = useInstallments(contractId, {
    networkMode: 'always',
    refetchInterval: (query) => (focused && !data.closed && query.state.data?.pendingRepayment ? CONFIRMING_POLL_MS : false),
  });
  /** 같은 변경에서 다시 온 제안: 지난 안을 이력에서 읽어 견준다(F-CTR-27, 두 사람 같은 규칙) */
  const resent = opened.requestNo > 1;
  const history = useChangeHistory(view === 'rejected' || resent ? contractId : undefined);
  const past = resent ? previousRequest(history.data, opened) : null;
  const lender = data.detail.myRole === 'LENDER';
  /** 7e, 7h 는 내 이름을 부르고 거절 이유를 시트로 연다 */
  const named = look !== 'answer';
  const myCall = peerCall(useMyName(data.detail.myRole));
  const paidWord = lender ? '받았어요' : '냈어요';
  const [dialog, setDialog] = useState<ReceivedDialog | null>(null);
  const [refusing, setRefusing] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);

  // 거절을 쓰는 사이 다른 기기에서 답함: 거절 이유를 닫는다
  if (refusing && section !== 'respond') setRefusing(false);

  const leave = useCallback(() => go(() => router.dismissTo({ pathname: '/contract/[id]', params: { id: String(contractId) } })), [contractId, go]);
  const back = useCallback(() => {
    if (router.canGoBack()) go(() => router.back());
    else leave();
  }, [go, leave]);
  const home = useCallback(() => go(goHome), [go]);
  const stopRefusing = useCallback(() => setRefusing(false), [setRefusing]);

  const sign = useChangeSign(data, setDialog);
  const answer = useReceivedAnswer(data, {
    open: setDialog,
    // 알림과 이동은 아래에서 한 번에 한다(다시 제안 날짜를 이력에서 읽은 뒤)
    onRejected: () => undefined,
    onRejectFailed: () => undefined,
    quiet: true,
    doubt503: true,
  });

  // 더 볼 것이 없는 요청: 내가 거절함, 어디서도 못 찾음. 새 일정으로 바뀌었으면 7d 를 그린다
  const rejected = view === 'rejected';
  const until = history.data?.groups.find(({ requests }) => requests.some(({ changeId }) => changeId === change.changeId))?.reproposeUntil ?? null;
  const over = (missing || (rejected && !history.isFetching)) && !data.sending;
  /** 이 화면에서 답할 수 있던 요청인지. 예전에 거절한 요청을 다시 열면 토스트 없이 나간다 */
  const [asked, setAsked] = useState(view === 'respond');
  if (!asked && view === 'respond') setAsked(true);
  const requestsMax = data.limits?.requestsMax ?? 3;
  /** 거절하면 상대에게 남는 요청이 한 번뿐 */
  const last = change.requestNo === requestsMax - 1;
  const left = useRef(false);
  useEffect(() => {
    if (!focused || !over || left.current) return;
    left.current = true;
    if (rejected && asked) toast('거절을 보냈어요', { sub: rejectedSub(call, until, last) });
    leave();
  }, [asked, call, focused, last, leave, over, rejected, until]);

  // 이 화면에서 답해 서명 차례가 됨(7e, 7h). 서버가 준 서명 기한이 있을 때만 그 시각을 말한다
  const welcomed = useRef(false);
  const toSign = named && asked && view === 'sign';
  const due = parseDeadline(change.signDueAt);
  useEffect(() => {
    if (!focused || !toSign || welcomed.current) return;
    welcomed.current = true;
    toast('수락했어요', { sub: `${due === null ? '이어서' : `${formatDeadline(due)}까지`} 새 차용증에 서명해 주세요` });
  }, [due, focused, toSign]);

  const close = () => setDialog(null);
  const body = rejectBody(draft.reason, draft.message);
  /** 답 기한이 지난 순간에 눌렀으면 보내지 않고 창을 닫는다 */
  const inTime = (send: () => void) => () => (data.stopIfLate() ? close() : send());
  const ok = { primary: { label: '확인', onPress: close }, onClose: close };
  const toDetail = { primary: { label: '약속 보기', onPress: leave }, onClose: leave };
  const back1 = { label: '돌아가기', onPress: close };
  const warn = (copy: DialogCopy, rest: Omit<DialogSpec, 'title' | 'lines'>): DialogSpec => ({ ...copy, tag: '예외', ...rest });

  const spec = ((): DialogSpec | null => {
    if (data.unread) return unreadSpec({ reread: data.reread, reading: data.reading, home });
    const now = shownDialog(dialog, view);
    // 확인창을 연 채 답 기한이 지나면 창을 닫는다. 뒤의 버튼도 꺼져 있고, 끝난 까닭은 다시 읽은 뒤에 알린다
    const shown = data.late && !data.sending && (now === 'accept' || now === 'reject') ? null : now;
    switch (shown) {
      case 'accept':
        return { ...acceptSingleCopy(change, named ? myCall : undefined), tag: '확인', primary: { label: '수락하고 서명하기', onPress: inTime(answer.accept), busy: data.sending }, secondary: back1, onClose: close };
      case 'reject':
        return { ...rejectSingleCopy(call, body), tag: '확인', primary: { label: '거절 보내기', onPress: inTime(() => answer.reject(body)), busy: data.sending }, secondary: back1, onClose: close };
      case 'signed':
        return { ...signedSingleCopy(call), tag: '확인', primary: { label: '홈으로', onPress: home }, onClose: close };
      case 'expired':
        return warn(expiredCopy(change.expiresAt), toDetail);
      case 'ended':
        return warn(change.status === 'WITHDRAWN' ? withdrawnCopy(call) : endedSingleCopy(change), toDetail);
      case 'repayingAccept':
      case 'repayingSign':
        if (!lender) return warn(shown === 'repayingAccept' ? myRepayingCopy : myRepayingSignCopy, ok);
        return warn(repayingCopy(call, shown === 'repayingAccept' ? 'accept' : 'sign'), ok);
      case 'balanceAccept':
      case 'balanceSign':
        return warn(balanceChangedCopy(shown === 'balanceAccept' ? 'accept' : 'sign'), closed ? toDetail : ok);
      case 'unsureAccept':
        return warn(unsureCopy('accept'), ok);
      case 'unsureReject':
        return warn(unsureCopy('reject'), ok);
      default:
        return sign.dialog ? signSpec(sign.dialog, sign) : null;
    }
  })();
  const sheet = <ChangeSheet spec={spec} />;
  const installments = list.data?.installments;
  const note = `${call}까지 서명하면 바로 새 일정이에요\n지금 차용증은 「대체됨」으로 남아요`;

  if (view === 'applied') return <R7dChanged contractId={contractId} detail={data.detail} change={change} title={TITLE} onBack={back} />;
  /** 두 사람이 다 서명했는데 서버가 아직 수락됨으로 줌. 새 일정으로 바뀌기를 기다린다 */
  const { document } = data.detail;
  const bothSigned = document?.version === data.paperVersion && (['LENDER', 'BORROWER'] as const).every((role) => document?.signatures.some((one) => one.role === role));
  if (section === 'signed')
    return (
      <>
        <ReceivedPage step={RECEIVED_STEP.paper} onBack={back}>
          <NewPaperSummary data={data} installments={installments} title={bothSigned ? '두 사람 서명이\n끝났어요' : `서명했어요\n${call} 서명을 기다려요`} paidWord={paidWord} giving={!lender} note={bothSigned ? '새 일정으로 바꾸고 있어요\n지금 차용증은 「대체됨」으로 남아요' : note} waiting disabled={closed} onLater={home} />
        </ReceivedPage>
        {sheet}
      </>
    );
  if (section === 'sign')
    return (
      <>
        <SignNewPaper
          data={data}
          sign={sign}
          onHome={home}
          onBack={back}
          look={{
            page: { title: TITLE, steps: STEPS, step: RECEIVED_STEP.paper },
            peerWait: '내 서명 다음',
            summary: { installments, title: named ? '새 차용증에\n서명해 주세요' : '수락했어요\n먼저 서명해 주세요', paidWord, giving: !lender, note },
          }}
        />
        {sheet}
      </>
    );
  const locked = view !== 'respond' || data.late || data.sending || data.unread;
  const repaying = Boolean(list.data?.pendingRepayment);
  const again = canRepropose(change, requestsMax, kstDateOf(data.now));
  if (refusing && !named)
    return (
      <>
        <S2Reason data={data} draft={draft} onChange={setDraft} again={again} disabled={locked} onSend={() => setDialog('reject')} onBack={stopRefusing} />
        {sheet}
      </>
    );
  return (
    <>
      <S1Proposal
        data={data}
        look={look}
        installments={installments}
        past={past}
        pastFailed={resent && history.isError && past === null}
        onReadPast={() => void history.refetch()}
        paidWord={paidWord}
        answering={refusing}
        repaying={repaying && !data.closed}
        disabled={locked}
        onAccept={() => setDialog('accept')}
        onReject={() => setRefusing(true)}
        onBack={back}
      />
      {/* 시트가 떠 있으면 알림창은 시트 안에 둔다(창 위의 창, 7m 과 같음) */}
      {named ? (
        <S2RejectSheet
          visible={refusing}
          call={call}
          note={`거절해도 지금 일정 그대로예요${again ? `\n${call}은 ${last ? '마지막으로 한 번 더' : '고쳐서 다시'} 보낼 수 있어요` : ''}`}
          draft={draft}
          onChange={setDraft}
          disabled={locked}
          onSend={() => setDialog('reject')}
          onClose={stopRefusing}
        >
          {refusing ? sheet : null}
        </S2RejectSheet>
      ) : null}
      {named && refusing ? null : sheet}
    </>
  );
}
