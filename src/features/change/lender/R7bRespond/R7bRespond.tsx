// 7b 받은 변경 제안에 답하기(피그마 1208 프론트 1258:11076, 12.16). 빌려준 사람 화면, 주인 진성민(4.6.2)
// 받은 요청(s1) → 수락(a1) → 새 차용증 서명(s3, s3b, s3c) → 상대 서명 기다림, 또는 거절(s2, a4). 화면은 서버 상태로만 고른다.
// 읽기, 답, 서명의 규칙은 묶음 요청(7m)과 같아 그 훅을 그대로 쓴다. 다른 점은 글, 한 화면으로 여는 거절 이유(s2), 수락 취소가 없음(API-CTR-36 은 묶음 요청용).
// 결과를 모르면 다시 보내지 않고 약속을 먼저 읽는다. 끝난 요청은 a5(답 기한), a7(상대가 거둠), 그 밖의 까닭으로 알리고 약속 상세로 보낸다.
// 주소는 /contract/[id]/change/review, 이 화면을 고르는 곳은 change/shared/ReceivedChangeRoute.

import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useChangeHistory } from '@/api/change';
import { useInstallments } from '@/api/contract';
import {
  appliedToast,
  balanceChangedCopy,
  expiredCopy,
  rejectBody,
  repayingCopy,
  shownDialog,
  unsureCopy,
  type DialogCopy,
  type ReceivedDialog,
} from '@/domain/bundleReceived';
import { acceptSingleCopy, endedSingleCopy, rejectSingleCopy, rejectedSub, signedSingleCopy, withdrawnCopy } from '@/domain/changeRequest';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { useChangeSign } from '@/features/helper/lender/R7mBundleReceived/hooks/useChangeSign';
import { useReceivedAnswer } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedAnswer';
import { useReceivedData } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedData';
import { RECEIVED_STEP, ReceivedPage } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import type { RejectDraft } from '@/features/helper/lender/R7mBundleReceived/S2RejectSheet';
import { SignNewPaper } from '@/features/helper/lender/R7mBundleReceived/SignNewPaper';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { ChangeRequest, Contract } from '@/types';
import { toast } from '@/ui/toast';

import { ChangeSheet, unreadSpec, type DialogSpec } from '../../shared/parts/ChangeParts';
import { NewPaperSummary } from '../../shared/parts/NewPaperSummary';
import { signSpec } from '../../shared/parts/signDialogs';
import { S1Proposal } from './S1Proposal';
import { S2Reason } from './S2Reason';

type Props = {
  contractId: number;
  /** 이 화면을 고를 때 읽은 약속과 요청. 뒤에는 이 화면이 스스로 다시 읽는다 */
  detail: Contract;
  change: ChangeRequest;
};

const EMPTY_DRAFT: RejectDraft = { reason: null, message: '' };
const TITLE = '일정 바꾸기 요청';
const STEPS = ['제안 보기', '답하기', '새 차용증'] as const;

export function R7bRespond({ contractId, detail, change: opened }: Props) {
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const data = useReceivedData(contractId, detail, opened);
  const { view, section, closed, missing, call, change } = data;
  const list = useInstallments(contractId, { networkMode: 'always' });
  const history = useChangeHistory(view === 'rejected' ? contractId : undefined);
  const [dialog, setDialog] = useState<ReceivedDialog | null>(null);
  const [refusing, setRefusing] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);

  // 거절을 쓰는 사이 다른 기기에서 답함: 거절 이유 화면을 닫는다
  if (refusing && section !== 'respond') setRefusing(false);

  const leave = useCallback(() => go(() => router.dismissTo({ pathname: '/contract/[id]', params: { id: String(contractId) } })), [contractId, go]);
  const back = useCallback(() => {
    if (router.canGoBack()) go(() => router.back());
    else leave();
  }, [go, leave]);
  const home = useCallback(() => go(goHome), [go]);
  const stopRefusing = useCallback(() => setRefusing(false), []);

  const sign = useChangeSign(data, setDialog);
  const answer = useReceivedAnswer(data, {
    open: setDialog,
    // 알림과 이동은 아래에서 한 번에 한다(다시 제안 날짜를 이력에서 읽은 뒤)
    onRejected: () => undefined,
    onRejectFailed: () => undefined,
    quiet: true,
    doubt503: true,
  });

  // 더 볼 것이 없는 요청: 새 일정으로 바뀜, 내가 거절함, 어디서도 못 찾음
  const applied = view === 'applied';
  const rejected = view === 'rejected';
  const until = history.data?.groups.find(({ requests }) => requests.some(({ changeId }) => changeId === change.changeId))?.reproposeUntil ?? null;
  const over = (applied || missing || (rejected && !history.isFetching)) && !data.sending;
  /** 이 화면에서 답할 수 있던 요청인지. 예전에 거절한 요청을 다시 열면 토스트 없이 나간다 */
  const [asked, setAsked] = useState(view === 'respond');
  if (!asked && view === 'respond') setAsked(true);
  const left = useRef(false);
  useEffect(() => {
    if (!focused || !over || left.current) return;
    left.current = true;
    if (applied) toast(appliedToast(call).message, { sub: appliedToast(call).sub });
    if (rejected && asked) toast('거절을 보냈어요', { sub: rejectedSub(call, until) });
    leave();
  }, [applied, asked, call, focused, leave, over, rejected, until]);

  const close = () => setDialog(null);
  const body = rejectBody(draft.reason, draft.message);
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
        return { ...acceptSingleCopy(change), tag: '확인', primary: { label: '수락하고 서명하기', onPress: answer.accept, busy: data.sending }, secondary: back1, onClose: close };
      case 'reject':
        return { ...rejectSingleCopy(call, body), tag: '확인', primary: { label: '거절 보내기', onPress: () => answer.reject(body), busy: data.sending }, secondary: back1, onClose: close };
      case 'signed':
        return { ...signedSingleCopy(call), tag: '확인', primary: { label: '홈으로', onPress: home }, onClose: close };
      case 'expired':
        return warn(expiredCopy(change.expiresAt), toDetail);
      case 'ended':
        return warn(change.status === 'WITHDRAWN' ? withdrawnCopy(call) : endedSingleCopy(change), toDetail);
      case 'repayingAccept':
      case 'repayingSign':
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

  if (section === 'signed')
    return (
      <>
        <ReceivedPage step={RECEIVED_STEP.paper} onBack={back}>
          <NewPaperSummary data={data} installments={installments} title={`서명했어요\n${call} 서명을 기다려요`} paidWord="받았어요" note={note} waiting disabled={closed} onLater={home} />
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
            summary: { installments, title: '수락했어요\n먼저 서명해 주세요', paidWord: '받았어요', note },
          }}
        />
        {sheet}
      </>
    );
  const locked = view !== 'respond' || data.late || data.sending || data.unread;
  return (
    <>
      {refusing ? (
        <S2Reason data={data} draft={draft} onChange={setDraft} disabled={locked} onSend={() => setDialog('reject')} onBack={stopRefusing} />
      ) : (
        <S1Proposal data={data} installments={installments} disabled={locked} onAccept={() => setDialog('accept')} onReject={() => setRefusing(true)} onBack={back} />
      )}
      {sheet}
    </>
  );
}
