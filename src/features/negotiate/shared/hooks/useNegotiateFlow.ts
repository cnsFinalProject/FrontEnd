// 협상 화면 흐름(F3a, F3b 같이 씀): 보이는 구역과 도착 띠, 역제안 쓰는 중, 요청(제안, 거두기, 합의, 거절, 연결 끊기)과 실패 알림창, 주인 진성민
// 서버 구역은 negotiateStage.ts 가 정하고, 이 훅은 그 사이를 사람이 보기 좋게 잇는다:
// - 상대가 한 일로 구역이 앞으로 가면(보냄 → 받음, 보냄 → 합의) 지금 구역을 둔 채 아래 띠를 3초 띄우고 넘긴다(연결 공통 arrival 규칙).
// - 합의됨(SIGNING)이 보이면 /contract/[id]/sign 으로(내가 합의했으면 바로).
// - 보는 도중 끝나면(ENDED) a8 「협상이 끝났어요」, 내가 끝냈으면(거절, 연결 끊기) 바로 끝남 틀(onEnded).
// - 요청은 한 번에 하나(useSingleFlight). 훅(src/api/negotiate.ts)이 성공, 실패 모두 상세를 다시 읽고 끝날 때까지 isPending(잠금).
// - 실패: 409 → 「내용이 바뀌었어요」(다시 불러오기), 503 → 「지금 합의를 마치지 못했어요」(다시 합의), COUNTER_LIMIT_EXCEEDED → 「역제안을 더 보낼 수 없어요」(협상은 그대로, 받은 제안으로),
//   TERMS_INVALID → 보내기 위 글, 그 밖 → 토스트.
// - 받던 제안이 거둬지면 토스트 「하린님이 제안을 거뒀어요」(피그마 없음, MISSING.md M7). 거두고 새로 보낸 것을 한 번에 읽으면 「새 제안을 보냈어요」.
// - 합의는 확인창을 연 제안(target)으로만 보낸다. 「다시 합의」도 처음 합의하려던 제안이 그대로일 때만.
// - 못 읽은 채 나갔다 들어오면 첫 다시 읽기가 끝날 때까지 요청 중처럼 잠근다(held). 앱 뒤로와 「홈에서 기다리기」는 그대로.
// - 요청 뒤 상세를 다시 읽지 못하면(unread) 옛 조건으로 이어서 누르지 못하게 「불러오지 못했어요」(다시 불러오기)를 띄운다.
// - 끝났으면 실패 알림창은 거두고 a8 하나만 보인다(알림창 두 개를 겹쳐 띄우지 않음). 판정은 negotiateFlowRules.ts(테스트 있음).
// - 내가 제안을 거두면 F3f s3 「다시 내 차례예요」(withdrawn)를 보이고, 「다시 쓰기」를 눌러야 쓰기 칸을 연다. 앱 뒤로는 다시 s3.
// 화면이 보이지 않으면(다른 화면이 위에 쌓임) 다시 읽기와 주소 옮기기를 멈춘다.

import { useIsFocused, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { useOfferHistory, useAgreeOffer, useEndNegotiation, useSendOffer, useWithdrawOffer } from '@/api/negotiate';
import { usePreventRemove } from '@/lib/usePreventRemove';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { Contract, Offer, OfferTerms } from '@/types';
import { toast } from '@/ui/toast';
import { useNow } from '@/ui/useNow';

import { advanceSection, ARRIVAL_MS, arrivalDue } from '../../../connect/shared/arrival';
import { toastConnectError } from '../../../connect/shared/connectErrors';
import { negotiateFailure, TERMS_INVALID_TEXT } from './negotiateErrors';
import {
  agreeRetryValid,
  agreeTarget,
  detailUnread,
  type DialogTarget,
  endedNoticeVisible,
  endNegotiationBody,
  holdsBackWhileWriting,
  type NegotiateProblem,
  offerReplacedWhileAnswering,
  reloadNeeded,
  reloadOutcome,
  type SentSnapshot,
  sentSnapshotOf,
  sentSnapshotStale,
  visibleProblem,
} from './negotiateFlowRules';
import {
  EMPTY_NEGOTIATE_VIEW,
  followNegotiate,
  negotiateStage,
  type NegotiateView,
  peerWithdrewWhileAnswering,
  shownSectionOf,
  withdrawnByMe,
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
  /** 끝남 틀로 바꾼다(내가 끝냄, a8 「끝난 이유 보기」) */
  onEnded: () => void;
  /** 다시 읽기(a6 「다시 불러오기」) */
  refetch: RefetchDetail;
  /** detail 을 받은 시각(쿼리 dataUpdatedAt). 요청 뒤 다시 읽었는지 본다 */
  detailUpdatedAt: number;
  /** 캐시에 남은 상세로 들어왔는데 다시 읽기가 실패했는지(connect/shared/entryRead.ts entryReadFailed) */
  entryUnread: boolean;
  /** 캐시 상세로 들어와 첫 다시 읽기를 기다리는 중(connect/shared/entryRead.ts entryHeld). 요청 중(busy)과 같게 잠근다 */
  held: boolean;
};

export type RefetchDetail = () => Promise<{ data?: Contract; isError: boolean }>;

export function useNegotiateFlow({ contractId, detail, peerCall, onEnded, refetch, detailUpdatedAt, entryUnread, held }: Options) {
  const router = useRouter();
  const focused = useIsFocused();
  const now = useNow(focused ? TICK_MS : HIDDEN_TICK_MS);
  const single = useSingleFlight();
  /** 요청은 한 번에 하나. 첫 다시 읽기를 기다리는 동안에는 보내지 않는다(버튼도 busy 로 잠김) */
  const once: typeof single = (run) => {
    if (!held) single(run);
  };
  // 요청 뒤 상세를 다시 읽지 못했으면 그때 남은 상세의 시각. ref 는 실패 토스트가 같은 순간에 보는 값
  const [unreadAt, setUnreadAt] = useState<number | null>(null);
  const unreadRef = useRef(false);
  const onUnread = useCallback((updatedAt: number) => {
    unreadRef.current = true;
    setUnreadAt(updatedAt);
  }, []);
  // 못 읽은 채 나갔다 돌아오면 이 상태가 새로 시작하므로, 들어올 때의 읽기 실패도 같은 안내로 잇는다
  if (entryUnread && unreadAt !== detailUpdatedAt) setUnreadAt(detailUpdatedAt);
  const send = useSendOffer(onUnread);
  const withdraw = useWithdrawOffer(onUnread);
  const agree = useAgreeOffer(onUnread);
  const end = useEndNegotiation(onUnread);

  const stage = negotiateStage(detail);
  const serverSection = shownSectionOf(stage);

  // 보이는 구역과 도착 띠. 서버 구역이 바뀌면 그리는 중에 바로 맞춘다(효과 대신, React 「이전 값으로 상태 고치기」)
  const [view, setView] = useState<NegotiateView>(EMPTY_NEGOTIATE_VIEW);
  const latest = detail.latestOffer ?? null;
  // 역제안 쓰는 중(F3a s4, F3b s2)인 받은 제안 번호. 서버 구역이나 받은 제안이 바뀌면 닫힌다(새 조건을 먼저 보게)
  const [writingFor, setWritingFor] = useState<number | null>(null);
  const writingCounter = writingFor !== null && writingFor === latest?.offerId && latest.status === 'PROPOSED';
  const stopWriting = () => setWritingFor(null);
  // 내가 거둔 제안(F3f s3)과, 그것을 다시 쓰는 중인 제안 번호. 다른 제안이 되면 저절로 닫힌다. 409 뒤 다시 읽어도 거둔 제안이 그대로면 쓰던 조건을 남긴다
  const withdrawnOffer = withdrawnByMe(detail);
  const [rewritingFor, setRewritingFor] = useState<number | null>(null);
  const rewriting = withdrawnOffer !== null && rewritingFor === withdrawnOffer.offerId;
  const stopRewriting = () => setRewritingFor(null);
  // 받던 제안이 거둬진 토스트를 띄울 차례(효과가 한 번 띄우고 지움)
  const [withdrawNotice, setWithdrawNotice] = useState(0);
  if (serverSection && serverSection !== view.seen) {
    if (peerWithdrewWhileAnswering(view.seen, stage)) setWithdrawNotice((count) => count + 1);
    stopWriting();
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
    if (withdrawNotice > 0) toast(`${peerCall}님이 제안을 거뒀어요`, { sub: '다시 보내면 여기서 보여요' });
  }, [withdrawNotice, peerCall]);

  // 답하던 제안이 거둬지고 새 제안이 온 것을 한 번에 읽었을 때(구역은 received 그대로라 조건만 바뀜) 알린다
  const receivedOfferId = serverSection === 'received' ? (latest?.offerId ?? null) : null;
  const [answeringId, setAnsweringId] = useState(receivedOfferId);
  const [replacedNotice, setReplacedNotice] = useState(0);
  if (receivedOfferId !== answeringId) {
    if (offerReplacedWhileAnswering(answeringId, receivedOfferId)) setReplacedNotice((count) => count + 1);
    setAnsweringId(receivedOfferId);
  }
  useEffect(() => {
    if (replacedNotice > 0) toast(`${peerCall}님이 새 제안을 보냈어요`, { sub: '조건을 다시 확인해 주세요' });
  }, [replacedNotice, peerCall]);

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
  const [rawProblem, setProblem] = useState<NegotiateProblem>(null);
  /** 503 으로 못 마친 합의의 제안 번호(「다시 합의」 대상) */
  const [triedOfferId, setTriedOfferId] = useState<number | null>(null);
  const problem = rawProblem === 'unavailable' && !agreeRetryValid(triedOfferId, receivedOfferId) ? null : rawProblem;
  const [reloading, setReloading] = useState(false);
  const [reloadFailed, setReloadFailed] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [endingByMe, setEndingByMe] = useState(false);
  const [endedNoticeClosed, setEndedNoticeClosed] = useState(false);

  // 화면이 스스로 떠남(서명으로, 홈으로). 두 번 옮기지 않게
  const leftRef = useRef(false);
  const [leaving, setLeaving] = useState(false);
  // 역제안 쓰는 중(F3a s4, F3b s2)에 앱의 하드웨어 뒤로, iOS 밀기 = 「고치지 않고 돌아가기」, 거둔 제안을 다시 쓰는 중이면 s3 로. 웹 브라우저 뒤로는 막지 않는다
  const disablePrevention = usePreventRemove(
    holdsBackWhileWriting({ web: Platform.OS === 'web', writing: writingCounter || rewriting, ended: stage.kind === 'ended', leaving }),
    rewriting ? stopRewriting : stopWriting,
  );
  const leave = (go: () => void) => {
    if (leftRef.current) return;
    leftRef.current = true;
    // 쓰는 중에도 「홈으로」가 막히지 않게 가로채기를 먼저 끈다
    setLeaving(true);
    disablePrevention();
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
  // 끝났으면 실패 알림창은 거두고 a8 하나만(두 알림창을 겹쳐 띄우지 않음, negotiateFlowRules)
  const unread = detailUnread(unreadAt, detailUpdatedAt);
  // 409(a6, a9)와 역제안 5번 다 씀은 그 알림창이 다시 읽기를 맡으므로 그대로 두고, 그 밖에는 다시 읽기부터
  const unreadNotice = unread && rawProblem !== 'conflict' && rawProblem !== 'counterLimit';
  const shownProblem = unreadNotice ? null : visibleProblem(problem, ended);
  /** a8 「협상이 끝났어요」: 보는 도중 끝났고 내가 끝낸 것이 아니며, 다른 알림창이 떠 있지 않을 때 */
  const endedNotice = endedNoticeVisible({ ended, endingByMe, closed: endedNoticeClosed, problem });

  const fail = (error: unknown, agreeOfferId?: number) => {
    const kind = negotiateFailure(error);
    setReloadFailed(false);
    if (kind === 'conflict') setProblem('conflict');
    else if (kind === 'counterLimit') setProblem('counterLimit');
    else if (kind === 'unavailable' && agreeOfferId !== undefined) {
      setTriedOfferId(agreeOfferId);
      setProblem('unavailable');
    } else if (kind === 'terms') setTermsError(TERMS_INVALID_TEXT);
    else if (kind === 'unknown') {
      // 서버가 처리했는지 모른다. 다시 읽었으면 화면이 이미 지금 상태이고, 못 읽었으면 unreadNotice 가 알린다
      if (!unreadRef.current) toast('응답을 받지 못했어요', { sub: '지금 상태를 다시 불러왔어요' });
    } else toastConnectError(error);
  };

  /**
   * a6, a9 「다시 불러오기」, 역제안 5번 다 씀 「받은 제안 보기」: 다시 읽은 뒤에 닫고, 쓰던 역제안을 닫고, 읽은 구역으로 바로. 읽지 못하면 알림창과 쓰던 조건을 그대로 두고 다시 누르게 한다.
   * 요청 뒤 못 읽은 상세(unreadNotice)도 이것으로 읽는데, 그때는 쓰던 조건이 틀렸다는 뜻이 아니라 받은 제안이 그대로면 쓰던 것을 남긴다
   */
  const reload = () => {
    if (reloading) return;
    if (!reloadNeeded({ unread, failed: reloadFailed })) {
      setProblem(null);
      stopWriting();
      jumpTo(detail);
      return;
    }
    setReloading(true);
    setReloadFailed(false);
    void refetch()
      .then((result) => {
        const outcome = reloadOutcome({ isError: result.isError, hasData: result.data !== undefined }, rawProblem);
        if (outcome.failed) return setReloadFailed(true);
        if (outcome.closeProblem) setProblem(null);
        if (outcome.closeWriting) stopWriting();
        jumpTo(result.data);
      })
      .catch(() => setReloadFailed(true))
      .finally(() => setReloading(false));
  };

  /** 제안, 역제안 보내기(API-CTR-15). 보낼 말은 앞뒤 빈칸을 자르고 비었으면 뺀다. onDone 은 성공, 실패 모두(확인 알림창 닫기) */
  const sendOffer = (terms: OfferTerms, message: string, onDone?: () => void) =>
    once((done) => {
      setTermsError(null);
      unreadRef.current = false;
      const trimmed = message.trim();
      send.mutate(
        { contractId, body: { version: detail.version, ...terms, ...(trimmed ? { message: trimmed } : {}) } },
        {
          onSuccess: () => {
            stopWriting();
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
    once((done) => {
      unreadRef.current = false;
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
      );
    });
  };

  /** 합의(API-CTR-18). 확인창에서 본 제안 번호와 version 으로 보낸다(그사이 바뀌었으면 서버가 409). 성공하면 서명으로, 503 이면 a7/a10(다시 합의) */
  const agreeWith = (target: ReturnType<typeof agreeTarget>, onDone?: () => void) => {
    if (!target) return;
    const { offerId, version } = target;
    once((done) => {
      unreadRef.current = false;
      agree.mutate(
        { contractId, body: { version, offerId } },
        {
          onSuccess: () => {
            onDone?.();
            setProblem(null);
            goSign();
          },
          onError: (error) => {
            onDone?.();
            fail(error, offerId);
          },
          onSettled: done,
        },
      );
    });
  };

  const current = { receivedOfferId, version: detail.version };

  /** 협상 끝내기(API-CTR-19): REJECTED(거절, version 실음), PEER_DENIED(모르는 사람이에요). 성공하면 끝남 틀 */
  const endBy = (reason: 'REJECTED' | 'PEER_DENIED', onDone?: () => void) =>
    once((done) => {
      setEndingByMe(true);
      unreadRef.current = false;
      end.mutate(
        { contractId, body: endNegotiationBody(reason, detail.version) },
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
    ended,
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
    startCounter: () => setWritingFor(latest?.offerId ?? null),
    stopCounter: stopWriting,
    /** F3f s3 을 그릴 거둔 제안. 다시 쓰는 중이면 null */
    withdrawn: rewriting ? null : withdrawnOffer,
    rewriting,
    startRewrite: () => setRewritingFor(withdrawnOffer?.offerId ?? null),
    stopRewrite: stopRewriting,
    /** 확인 알림창을 묶을 지금 대상(useOfferDialog). 끝났으면 null */
    dialogTarget: (ended ? null : { section: view.shown, offerId: latest?.offerId ?? null, version: detail.version }) as DialogTarget | null,
    problem: shownProblem,
    closeProblem: () => setProblem(null),
    reload,
    reloading,
    reloadFailed,
    unreadNotice,
    /** 실패, 못 읽음, 끝남 알림창이 떠 있다. 확인창과 쓰기 창은 겹치지 않게 물러난다 */
    noticeOpen: shownProblem !== null || unreadNotice || ended,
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
    /** a4, a2 「합의」: 확인창을 연 때 본 제안으로 */
    agreeOffer: (confirmed: DialogTarget, onDone?: () => void) => agreeWith(agreeTarget({ confirmed }, current), onDone),
    /** a7, a10 「다시 합의」: 못 마친 그 제안이 그대로일 때만 */
    retryAgree: () => agreeWith(agreeTarget({ triedOfferId }, current)),
    reject: (onDone?: () => void) => endBy('REJECTED', onDone),
    denyPeer: (onDone?: () => void) => endBy('PEER_DENIED', onDone),
    sending: send.isPending,
    withdrawing: withdraw.isPending,
    agreeing: agree.isPending,
    ending: end.isPending,
    busy: held || send.isPending || withdraw.isPending || agree.isPending || end.isPending,
  };
}

export type NegotiateFlow = ReturnType<typeof useNegotiateFlow>;
