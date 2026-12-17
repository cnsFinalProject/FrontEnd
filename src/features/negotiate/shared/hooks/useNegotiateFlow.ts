// 협상 화면 흐름(F3a, F3b 같이 씀): 보이는 구역과 도착 띠, 역제안 쓰는 중, 요청(제안, 거두기, 합의, 거절, 연결 끊기)과 실패 알림창, 주인 진성민
// 서버 구역은 negotiateStage.ts 가 정하고, 이 훅은 그 사이를 사람이 보기 좋게 잇는다:
// - 상대가 한 일로 구역이 앞으로 가면(보냄 → 받음, 보냄 → 합의) 지금 구역을 둔 채 아래 띠를 3초 띄우고 넘긴다(연결 공통 arrival 규칙).
// - 합의됨(SIGNING)이 보이면 /contract/[id]/sign 으로(내가 합의했으면 바로).
// - 보는 도중 끝나면(ENDED) a8 「협상이 끝났어요」, 내가 끝냈으면(거절, 연결 끊기) 바로 끝남 틀(onEnded).
// - 요청은 한 번에 하나(useSingleFlight). 훅(src/api/negotiate.ts)이 성공, 실패 모두 상세를 다시 읽고 끝날 때까지 isPending(잠금).
// - 실패: 409 → 「내용이 바뀌었어요」(다시 불러오기), 503 → 「지금 합의를 마치지 못했어요」(다시 합의), COUNTER_LIMIT_EXCEEDED → 「역제안을 더 보낼 수 없어요」,
//   TERMS_INVALID → 보내기 위 글, 그 밖 → 토스트.
// - 받던 제안이 거둬지면 토스트 「하린님이 제안을 거뒀어요」(피그마 없음, MISSING.md M7).
// - 끝났으면 409, 503 알림창은 거두고 a8 하나만 보인다(알림창 두 개를 겹쳐 띄우지 않음). 판정은 negotiateFlowRules.ts(테스트 있음).
// 화면이 보이지 않으면(다른 화면이 위에 쌓임) 다시 읽기와 주소 옮기기를 멈춘다.

import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { useOfferHistory, useAgreeOffer, useEndNegotiation, useSendOffer, useWithdrawOffer } from '@/api/negotiate';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { Contract, Offer, OfferTerms } from '@/types';
import { toast } from '@/ui/toast';
import { useNow } from '@/ui/useNow';

import { advanceSection, ARRIVAL_MS, arrivalDue } from '../../../connect/shared/arrival';
import { toastConnectError } from '../../../connect/shared/connectErrors';
import { negotiateFailure, TERMS_INVALID_TEXT } from './negotiateErrors';
import { endedNoticeVisible, type NegotiateProblem, type SentSnapshot, sentSnapshotOf, sentSnapshotStale, visibleProblem } from './negotiateFlowRules';
import {
  EMPTY_NEGOTIATE_VIEW,
  followNegotiate,
  negotiateStage,
  type NegotiateView,
  peerWithdrewWhileAnswering,
  shownSectionOf,
} from './negotiateStage';
import { previousOffer } from './termsDiff';

/** 보이는 동안 시계(남은 시간, 띠 막대) 간격, 숨은 동안(사실상 멈춤) */
const TICK_MS = 250;
const HIDDEN_TICK_MS = 60_000;

export type { NegotiateProblem, SentSnapshot };

type Options = {
  contractId: number;
  detail: Contract;
  /** 상대 부름말(「도윤」). 토스트 글 */
  peerCall: string;
  /** 끝남 틀로 바꾼다(내가 끝냄, a8 「끝난 이유 보기」, N2 「끝난 이유 보기」) */
  onEnded: () => void;
  /** 다시 읽기(a6 「다시 불러오기」) */
  refetch: () => Promise<{ data?: Contract }>;
};

export function useNegotiateFlow({ contractId, detail, peerCall, onEnded, refetch }: Options) {
  const router = useRouter();
  const focused = useIsFocused();
  const now = useNow(focused ? TICK_MS : HIDDEN_TICK_MS);
  const once = useSingleFlight();
  const send = useSendOffer();
  const withdraw = useWithdrawOffer();
  const agree = useAgreeOffer();
  const end = useEndNegotiation();

  const stage = negotiateStage(detail);
  const serverSection = shownSectionOf(stage);

  // 보이는 구역과 도착 띠. 서버 구역이 바뀌면 그리는 중에 바로 맞춘다(효과 대신, React 「이전 값으로 상태 고치기」)
  const [view, setView] = useState<NegotiateView>(EMPTY_NEGOTIATE_VIEW);
  // 역제안 쓰는 중(F3a s4, F3b s2). 서버 구역이 바뀌면 닫는다
  const [writingCounter, setWritingCounter] = useState(false);
  // 받던 제안이 거둬진 토스트를 띄울 차례(효과가 한 번 띄우고 지움)
  const [withdrawNotice, setWithdrawNotice] = useState(0);
  if (serverSection && serverSection !== view.seen) {
    if (peerWithdrewWhileAnswering(view.seen, stage)) setWithdrawNotice((count) => count + 1);
    setWritingCounter(false);
    setView(followNegotiate(view, serverSection, now));
  } else if (arrivalDue(view, now)) {
    setView(advanceSection(view));
  }
  const advance = () => setView(advanceSection(view));
  /** 방금 다시 읽은 상세의 구역으로 띠 없이 바로 */
  const jumpTo = (fresh: Contract | undefined) => {
    const next = fresh ? shownSectionOf(negotiateStage(fresh)) : null;
    if (next) setView({ shown: next, arrival: null, seen: next });
  };

  useEffect(() => {
    if (withdrawNotice > 0) toast(`${peerCall}님이 제안을 거뒀어요`, { sub: '다시 보내면 알려 드릴게요' });
  }, [withdrawNotice, peerCall]);

  const latest = detail.latestOffer ?? null;
  // 보낸 제안 구역(sent)에서 상대가 답해 띠가 떠 있는 3초 동안은 서버 마지막 제안이 이미 상대 것이라, 보낸 제안과 그때 기한, 남은 수를 붙잡아 둔다
  const [sentSnapshot, setSentSnapshot] = useState<SentSnapshot | null>(null);
  // 서버가 turnExpiresAt 칸을 빼고 보내도(undefined) 같게 본다(negotiateFlowRules.sentSnapshotStale, 무한 다시 그리기 막기)
  if (serverSection === 'sent' && latest && sentSnapshotStale(sentSnapshot, latest, detail)) {
    setSentSnapshot(sentSnapshotOf(latest, detail));
  }

  // 받은 제안과 보낸 역제안은 직전 제안(API-CTR-17)과 비교한다(MISSING.md M3). 마지막 제안 번호를 쿼리 키에 넣어, 들어갈 때 한 번, 마지막 제안이 바뀔 때 한 번 읽는다
  const needsHistory = latest !== null && latest.round > 1 && (serverSection === 'received' || view.shown === 'sent');
  const history = useOfferHistory(contractId, { enabled: needsHistory && focused, latestOfferId: latest?.offerId });
  const items = history.data?.items;
  const previous: Offer | null = latest && items?.some((item) => item.offerId === latest.offerId) ? previousOffer(items, latest) : null;
  const sentOffer = sentSnapshot?.offer;
  const sentPrevious: Offer | null =
    sentOffer && items?.some((item) => item.offerId === sentOffer.offerId) ? previousOffer(items, sentOffer) : null;

  // 실패 알림창, 끝남 알림, 내가 끝내는 중
  const [problem, setProblem] = useState<NegotiateProblem>(null);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [endingByMe, setEndingByMe] = useState(false);
  const [endedNoticeClosed, setEndedNoticeClosed] = useState(false);

  // 화면이 스스로 떠남(서명으로, 홈으로). 두 번 옮기지 않게
  const leftRef = useRef(false);
  const leave = (go: () => void) => {
    if (leftRef.current) return;
    leftRef.current = true;
    go();
  };
  const goHome = () => leave(() => router.dismissTo('/(tabs)/home'));
  const goSign = () => leave(() => router.replace({ pathname: '/contract/[id]/sign', params: { id: String(contractId) } }));

  // 합의됨: 띠를 지나 「agreed」가 보이면(처음 열었을 때 이미 합의됨 포함) 서명으로
  const shownAgreed = view.shown === 'agreed';
  useEffect(() => {
    if (!focused || !shownAgreed || leftRef.current) return;
    leftRef.current = true;
    router.replace({ pathname: '/contract/[id]/sign', params: { id: String(contractId) } });
  }, [focused, shownAgreed, contractId, router]);

  // 끝남: 내가 끝냈으면 바로 끝남 틀
  const ended = stage.kind === 'ended';
  useEffect(() => {
    if (ended && endingByMe) onEnded();
  }, [ended, endingByMe, onEnded]);
  // 끝났으면 409, 503 알림창은 거두고 a8 하나만(두 알림창을 겹쳐 띄우지 않음, negotiateFlowRules)
  const shownProblem = visibleProblem(problem, ended);
  /** a8 「협상이 끝났어요」: 보는 도중 끝났고 내가 끝낸 것이 아니며, 다른 알림창(5번 넘김 N2 등)이 떠 있지 않을 때 */
  const endedNotice = endedNoticeVisible({ ended, endingByMe, closed: endedNoticeClosed, problem });

  const fail = (error: unknown, retryableAgree = false) => {
    const kind = negotiateFailure(error);
    if (kind === 'conflict') setProblem('conflict');
    else if (kind === 'counterLimit') setProblem('counterLimit');
    else if (kind === 'unavailable' && retryableAgree) setProblem('unavailable');
    else if (kind === 'terms') setTermsError(TERMS_INVALID_TEXT);
    else toastConnectError(error);
  };

  /** a6, a9 「다시 불러오기」: 닫고, 쓰던 역제안을 닫고, 다시 읽은 구역으로 바로 */
  const reload = () => {
    setProblem(null);
    setWritingCounter(false);
    void refetch().then((result) => jumpTo(result.data));
  };

  /** 제안, 역제안 보내기(API-CTR-15). 보낼 말은 앞뒤 빈칸을 자르고 비었으면 뺀다. onDone 은 성공, 실패 모두(확인 알림창 닫기) */
  const sendOffer = (terms: OfferTerms, message: string, onDone?: () => void) =>
    once((done) => {
      setTermsError(null);
      const trimmed = message.trim();
      send.mutate(
        { contractId, body: { version: detail.version, ...terms, ...(trimmed ? { message: trimmed } : {}) } },
        {
          onSuccess: () => {
            setWritingCounter(false);
            onDone?.();
          },
          onError: (error) => {
            onDone?.();
            fail(error);
          },
          onSettled: done,
        },
      );
    });

  /**
   * 보낸 제안 거두기(API-CTR-16). 성공하면 토스트, 차례는 다시 나(쓰기 구역).
   * 거둘 제안은 화면에 그린 보낸 제안(sentSnapshot)이다. 띠가 떠 있는 동안 서버 마지막 제안은 이미 상대 것이라 그 번호로 보내지 않는다(띠 중에는 버튼도 막음)
   */
  const withdrawOffer = (onDone?: () => void) => {
    const target = sentSnapshot?.offer ?? null;
    if (!target || view.arrival) return;
    once((done) =>
      withdraw.mutate(
        { contractId, offerId: target.offerId, version: detail.version },
        {
          onSuccess: () => {
            const what = target.round > 1 ? '역제안' : '제안';
            // 피그마 F3f s3 자리 토스트 「역제안을 거뒀어요 / 하린님은 이 역제안을 볼 수 없어요」
            toast(`${what}을 거뒀어요`, { sub: `${peerCall}님은 이 ${what}을 볼 수 없어요` });
            onDone?.();
          },
          onError: (error) => {
            onDone?.();
            fail(error);
          },
          onSettled: done,
        },
      ),
    );
  };

  /** 합의(API-CTR-18). 성공하면 서명으로, 503 이면 a7/a10(다시 합의) */
  const agreeOffer = (onDone?: () => void) => {
    if (!latest) return;
    once((done) =>
      agree.mutate(
        { contractId, body: { version: detail.version, offerId: latest.offerId } },
        {
          onSuccess: () => {
            onDone?.();
            setProblem(null);
            goSign();
          },
          onError: (error) => {
            onDone?.();
            fail(error, true);
          },
          onSettled: done,
        },
      ),
    );
  };

  /** 협상 끝내기(API-CTR-19): REJECT(거절, version 실음), PEER_DENIED(모르는 사람이에요). 성공하면 끝남 틀 */
  const endBy = (reason: 'REJECT' | 'PEER_DENIED', onDone?: () => void) =>
    once((done) => {
      setEndingByMe(true);
      end.mutate(
        { contractId, body: reason === 'REJECT' ? { reason, version: detail.version } : { reason } },
        {
          onSuccess: () => onDone?.(),
          onError: (error) => {
            setEndingByMe(false);
            onDone?.();
            fail(error);
          },
          onSettled: done,
        },
      );
    });

  const arrival = view.arrival;
  return {
    stage,
    now,
    focused,
    shown: view.shown,
    arrival,
    arrivalProgress: arrival ? 1 - (now - arrival.at) / ARRIVAL_MS : 0,
    advance,
    previous,
    /** 보낸 제안 구역에 그릴 값. 띠 중에도 보낸 제안 그대로 */
    sent: sentSnapshot,
    /** 보낸 제안의 직전 제안(F3b s3 바뀐 칸) */
    sentPrevious,
    writingCounter,
    startCounter: () => setWritingCounter(true),
    stopCounter: () => setWritingCounter(false),
    problem: shownProblem,
    closeProblem: () => setProblem(null),
    reload,
    termsError,
    endedNotice,
    closeEndedNotice: () => setEndedNoticeClosed(true),
    showEnded: () => {
      setEndedNoticeClosed(true);
      setProblem(null);
      onEnded();
    },
    goHome,
    sendOffer,
    withdrawOffer,
    agreeOffer,
    reject: (onDone?: () => void) => endBy('REJECT', onDone),
    denyPeer: (onDone?: () => void) => endBy('PEER_DENIED', onDone),
    sending: send.isPending,
    withdrawing: withdraw.isPending,
    agreeing: agree.isPending,
    ending: end.isPending,
    busy: send.isPending || withdraw.isPending || agree.isPending || end.isPending,
  };
}

export type NegotiateFlow = ReturnType<typeof useNegotiateFlow>;
