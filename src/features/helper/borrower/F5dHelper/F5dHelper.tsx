// F5d 상환 일정 도우미(하단 탭), 빌린 사람 이하린, 주인 탁유진(15번, 17번). 피그마 12.22 F5d 2444:71
// s1 약속 고르기 → s2 살펴보는 중 → s3 질문 → s4 요청안 → s5 답 기다림. 예외 알림창 a1~a12, 상태 b1~b8, b11~b13.
// 약속이 두 개 이상인 안은 7j 보내기 → 7k 진행 상황 → 7l 취소됨(같은 주소, 하단 탭 없음).
// 어느 구역인지는 서버의 마지막 실행(API-AI-03)이 정한다(domain helperView). 앱은 단계를 따로 기억하지 않아, 나갔다 오거나 다른 기기에서 해도 같은 화면이다.
// 안드로이드 뒤로 키는 어느 구역에서나 「닫기」와 같다(leave: 들어온 약속 상세, 연체 화면, 알림함, 탭으로 열었으면 홈). 알림창이나 아래에서 올라온 창(다시 부탁, 7j 의 보낼 말과 다른 안)이 떠 있으면 그 창이 받아 닫고, 읽기 실패(a11)를 닫을 때도 들어온 곳으로 간다.
// 도우미는 요청안만 만들고, 보내기는 늘 사람이 누른다. 새 일정은 상대가 수락하고 두 사람이 서명해야 바뀐다.

import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';

import { peerCall } from '@/domain/contractDetail';
import { draftOptionAt, firstPicked, myPicks, otherContractId, otherContractNote, sendResult } from '@/domain/helper';
import { cancelDialog, type MessageEdits } from '@/domain/helperBundle';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { sessionGeneration } from '@/lib/session';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useHelperSeen } from '@/store/helperSeen';
import { toast } from '@/ui/toast';

import { BundleLoading } from '../parts/BundlePage';
import { R7jBundleSend } from '../R7jBundleSend/R7jBundleSend';
import { R7kBundleProgress } from '../R7kBundleProgress/R7kBundleProgress';
import { R7lBundleCanceled } from '../R7lBundleCanceled/R7lBundleCanceled';
import { B1Consent } from './B1Consent';
import { B2Fine } from './B2Fine';
import { B3Empty } from './B3Empty';
import { B8Sign } from './B8Sign';
import { HelperDialogs, type DialogActs } from './F5dHelper.dialogs';
import { useHelperActions } from './hooks/useHelperActions';
import { useHelperData } from './hooks/useHelperData';
import { useHelperEntry, type HelperParams } from './hooks/useHelperEntry';
import { HelperFrame, LOADING_BUBBLE, LoadingPlate } from './parts/HelperFrame';
import { ReviseSheet } from './parts/ReviseSheet';
import { S1Pick } from './S1Pick';
import { S2Running } from './S2Running';
import { S3Question } from './S3Question';
import { S4Draft } from './S4Draft';
import { S5Sent } from './S5Sent';

type Props = HelperParams & {
  /** 하단 탭 판이 가리는 높이 */
  tabSpace: number;
};

/** 알림창이 닫힌 뒤 다시 부탁 창을 연다(iOS 는 창 하나가 닫히는 동안 다른 창을 열지 못한다) */
const DIALOG_CLOSE_MS = 350;

const contractPath = (contractId: number) => ({ pathname: '/contract/[id]' as const, params: { id: String(contractId) } });
const openChange = (contractId: number) => router.push({ pathname: '/contract/[id]/change', params: { id: String(contractId) } });

/** 묶음의 새 차용증 서명(27번) */
const openBatchSign = (batchId: number) => router.push({ pathname: '/change-batch/[batchId]/sign', params: { batchId: String(batchId) } });

/** 이 화면이 가려지고(blur) 다시 보이는(focus) 때를 듣는다. 돌려주는 함수로 그만 듣는다 */
type FocusEvents = { addListener: (type: 'blur' | 'focus', listener: () => void) => () => void };

/**
 * 들어온 약속 상세나 연체 화면으로 돌아간다. 뒤에 쌓인 화면이 없으면(카카오톡에서 바로 열림) 새로 연다.
 * 도우미 위에 바로 열면 그 화면의 뒤로가 다시 도우미로 와 두 화면을 맴돌아서, 홈으로 옮긴 뒤 연다(뒤로 → 홈).
 * 홈으로 옮기며 바로 이어 열면(goDone 처럼) 도우미가 하단 탭에 살아 있는 채 blur 를 받지 못한다: 한 번에 처리돼 blur 가 홈으로 간다(expo-router useFocusEvents).
 * 그러면 옮겨 간 화면에서도 도우미가 뒤로 키를 막고, 다시 연 도우미의 「닫기」가 잠겨 있다. 그래서 도우미가 blur 를 받은 뒤에 연다
 */
function backTo(navigation: FocusEvents, contractId: number, overdue: boolean): void {
  const params = { id: String(contractId) };
  const to = overdue ? { pathname: '/contract/[id]/overdue' as const, params } : { pathname: '/contract/[id]' as const, params };
  if (router.canDismiss()) router.dismissTo(to);
  else {
    const stops = [
      navigation.addListener('blur', () => {
        stop();
        router.push(to);
      }),
      // blur 를 못 받고 다시 보이면(그사이 다른 화면이 열림) 버린다. 남겨 두면 다음에 나갈 때 엉뚱하게 이 약속이 열린다
      navigation.addListener('focus', () => stop()),
    ];
    const stop = () => stops.forEach((off) => off());
    goHome();
  }
}

export function F5dHelper({ tabSpace, ...params }: Props) {
  const { entry, consume } = useHelperEntry(params);
  const actions = useHelperActions();
  const data = useHelperData(entry.contractId !== null && !entry.used, actions);
  const go = useNavigateOnce();
  const navigation = useNavigation();
  const seenRunId = useHelperSeen((state) => state.failedRunId);
  const see = useHelperSeen((state) => state.see);
  const seeEnded = useHelperSeen((state) => state.seeEnded);
  /** 이번에 들어와서 만들던 약속. 그만두거나 안을 버리고 고르기로 돌아오면 체크를 남긴다 */
  const [kept, setKept] = useState<{ key: number; ids: readonly number[] }>({ key: -1, ids: [] });
  const [revising, setRevising] = useState(false);
  /** 7j 에서 고른 안과 고쳐 쓴 말. 보냈다가 취소해 돌아와도 남고, 요청안이 바뀌면 버린다. 화면 기억에만 둔다 */
  const [picked, setPicked] = useState({ draftId: '', index: 0 });
  const [edits, setEdits] = useState<{ draftId: string; texts: MessageEdits }>({ draftId: '', texts: {} });
  /** 7k 에서 보고 있는 열린 묶음 번호. 보는 동안 남은 돈이 바뀌어 끝나면 a4 를 먼저 띄운다 */
  const [watchedBatch, setWatchedBatch] = useState<number | null>(null);
  /** 앞에 보인 화면이 7j, 7k, 7l 이었는지. 다시 읽는 동안에도 같은 틀을 쓴다 */
  const [bundled, setBundled] = useState(false);
  /** 마지막으로 다시 부탁한 말. 만들지 못했을 때(a1) 「다시 만들기」가 같은 말로 다시 부탁한다. 화면 기억에만 둔다 */
  const asked = useRef<{ draftId: string; text: string } | null>(null);

  const { contractId: enteredId, from } = entry;
  /** 「닫기」, 앱바 뒤로, 안드로이드 뒤로 키: 들어온 곳으로. 알림함은 같은 하단 탭 묶음이라 router.back() 이면 홈으로 가므로 주소로 옮긴다 */
  const leave = useCallback(
    () =>
      go(() => {
        if (from === 'inbox') router.dismissTo('/(tabs)/inbox');
        else if (enteredId === null) goHome();
        else backTo(navigation, enteredId, from === 'overdue');
      }),
    [go, navigation, from, enteredId],
  );
  // 그냥 두면 하단 탭의 기본 동작이라 늘 홈으로 간다. 알림창과 창(Modal)이 떠 있는 동안에는 안드로이드가 그 창의 onRequestClose 로만 보내 여기로 오지 않는다
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        leave();
        return true;
      });
      return () => sub.remove();
    }, [leave]),
  );

  const { latest, view } = data;
  const run = latest?.run ?? null;
  const draft = latest?.draft ?? null;

  const inBundle = view?.kind === 'bundle' || view?.kind === 'batch' || view?.kind === 'batchEnded';
  if (view && bundled !== inBundle) setBundled(inBundle);
  const { batch, batchId, refresh } = data;
  // 다녀온 사이 끝난 것은 말없이 7l 로 가므로, 돌아온 뒤 새로 읽은 묶음이 열려 있을 때만 보고 있는 것으로 친다
  const openBatchId = view?.kind === 'batch' && batch?.status === 'OPEN' && data.batchFresh ? batchId : undefined;
  if (openBatchId !== undefined && openBatchId !== watchedBatch) setWatchedBatch(openBatchId);
  if (!data.focused && watchedBatch !== null) setWatchedBatch(null);
  const scheduleChanged = watchedBatch !== null && watchedBatch === batchId && batch?.status === 'CANCELLED' && batch.endReason === 'SCHEDULE_CHANGED';
  // 묶음이 끝난 것을 마지막 실행보다 먼저 봤으면 바로 새로 읽는다: 내가 거뒀으면 다음 화면을 고르고, 7l 이거나 확정됐으면(s1) 약속과 회차를 지금 값으로
  const batchOver = (data.confirmed || view?.kind === 'batch' || (view?.kind === 'batchEnded' && draft?.status === 'SENT')) && batch !== undefined && batch.status !== 'OPEN';
  useEffect(() => {
    if (batchOver) refresh();
  }, [batchOver, refresh]);
  // 한 약속만 보낸 요청이 보는 동안 새 일정으로 바뀜(보냄 → 확정): 고르기 목록의 회차와 홈도 지금 값으로
  const draftStatus = draft?.status;
  const lastStatus = useRef(draftStatus);
  useEffect(() => {
    if (lastStatus.current === 'SENT' && draftStatus === 'DONE') refresh();
    lastStatus.current = draftStatus;
  }, [draftStatus, refresh]);

  const nameOf = (id: number) => latest?.contracts.find((item) => item.contractId === id)?.lenderName ?? data.detailOf(id)?.peer?.name ?? '';

  // 다 살펴봤는데 고른 약속은 모자라지 않음: b2 가 아니라 고르기로 돌아오는 경우(다른 약속이 밀려 있음)에만 한 줄로 알린다.
  // 만드는 중을 본 실행(watched)과 여기서 만든 실행(startedRunId, 만드는 중을 거치지 않고 바로 끝나기도 한다)만, 실행마다 한 번
  const watched = useRef<string | null>(null);
  const told = useRef<string | null>(null);
  const { startedRunId } = actions;
  const runningId = run?.status === 'RUNNING' ? run.runId : null;
  const fineRunId = run?.status === 'SUCCEEDED' && run.noShortfall ? run.runId : null;
  const kind = view?.kind;
  useEffect(() => {
    if (runningId) watched.current = runningId;
    else if (fineRunId && kind && told.current !== fineRunId && (watched.current === fineRunId || startedRunId === fineRunId)) {
      told.current = fineRunId;
      if (kind === 'pick') toast('지금 일정으로 갚을 수 있어요');
    }
  }, [runningId, fineRunId, kind, startedRunId]);

  // 보냈는지 모르던 요청이 다시 읽기에서 보이면 답 기다림(s5, 7k)으로
  const { unsure, settle } = actions;
  const arrived = unsure !== null && sendResult(unsure, latest, unsure.items.map((item) => data.changeOf(item.contractId))) === 'sent';
  const arrivedUntil = arrived ? data.changeOf(unsure.items[0].contractId)?.expiresAt : undefined;
  useEffect(() => {
    if (arrived) settle(arrivedUntil);
  }, [arrived, arrivedUntil, settle]);

  const failedRunId = view?.kind === 'pick' || view?.kind === 'draft' || view?.kind === 'bundle' ? view.failedRunId : null;
  const showsFailed = failedRunId !== null && failedRunId !== seenRunId;
  const target = actions.dialog?.contractId ?? draft?.items[0]?.contractId ?? run?.contractIds[0] ?? null;
  const optionIndex = picked.draftId === draft?.draftId ? picked.index : 0;
  const dialog = openDialog();

  /** 여러 장을 보내다 한 약속이 걸림. 그 이름을 말한다 */
  const named = inBundle && Boolean(actions.dialog?.named);

  const markSeen = () => {
    if (failedRunId) see(failedRunId);
  };
  const start = (contractIds: readonly number[]) => {
    markSeen();
    asked.current = null;
    setKept({ key: entry.key, ids: contractIds });
    actions.start(contractIds, run?.runId ?? null, consume);
  };
  const revise = (text: string) => {
    if (!draft) return;
    markSeen();
    asked.current = { draftId: draft.draftId, text };
    actions.revise(draft.draftId, text, run?.runId ?? null);
  };
  /** 이 안을 버리고 고르기로. 횟수를 다 쓴 약속(without)은 체크에서 뺀다 */
  const discard = (without: number | null = null) => {
    if (!draft || !latest) return;
    setKept({ key: entry.key, ids: myPicks(latest).filter((id) => id !== without) });
    actions.discard(draft.draftId);
  };
  const manual = () => {
    const contractId = run?.contractIds[0];
    if (contractId !== undefined) go(() => openChange(contractId));
  };

  /** a7 「요청 보기」: 상대가 보낸 것은 답하는 화면, 이 요청안을 보낸 것이면 여기(s5), 그 밖에 내가 보낸 것은 일정 바꾸기 */
  const showRequest = async () => {
    actions.close();
    if (target === null) return;
    const generation = sessionGeneration();
    const change = (await actions.readContract(target))?.pendingChange;
    // 읽는 사이 로그아웃하거나 다른 계정으로 바뀌었으면 옮겨 가지 않는다
    if (generation !== sessionGeneration()) return;
    if (change?.requesterRole === 'LENDER') go(() => router.push({ pathname: '/contract/[id]/change/review', params: { id: String(target) } }));
    else {
      // 도우미로 보낸 요청이어도 지금 안이 아직 보내기 전이면 앞에 보낸 다른 안이라 여기서는 볼 수 없다
      const now = change ? await actions.readLatest() : null;
      if (generation !== sessionGeneration()) return;
      if (change && (change.source === 'MANUAL' || now?.draft?.status === 'READY')) go(() => openChange(target));
      else data.refresh();
    }
  };

  const closeAndRefresh = () => {
    actions.close();
    data.refresh();
  };
  const cancelBatch = () => {
    if (batch && batchId !== undefined) actions.open(cancelDialog(batch.items), { contractId: batch.items[0].contractId, batch: true, id: batchId });
  };
  const acts: DialogActs = {
    close: () => {
      markSeen();
      actions.close();
      if (data.failed) leave();
    },
    remake: () => {
      const ask = asked.current;
      if (dialog === 'a1' && ask && draft?.status === 'READY' && ask.draftId === draft.draftId) return revise(ask.text);
      // a1 은 만들지 못한 실행에 고른 약속, a9 는 지금 안에서 내가 고른 약속
      const ids = dialog !== 'a1' && latest && draft?.status === 'READY' ? myPicks(latest) : (run?.contractIds ?? []);
      if (ids.length > 0) start(ids);
    },
    manual: () => {
      markSeen();
      manual();
    },
    stop: () => {
      if (!run) return;
      setKept({ key: entry.key, ids: run.contractIds });
      actions.stop(run.runId);
    },
    watch: closeAndRefresh,
    cancel: () => {
      if (actions.dialog?.cancel) actions.cancel(actions.dialog.cancel);
    },
    result: closeAndRefresh,
    // 요청안은 통째로만 버릴 수 있다(API-AI-06). 묶음에서 한 약속만 걸렸으면 나머지 약속은 체크해 두어 바로 다시 만들 수 있게 한다
    giveUp: () => {
      if (view?.kind === 'draft' || view?.kind === 'bundle') discard(named ? target : null);
      else actions.close();
    },
    discard: () => discard(),
    fix: () => {
      actions.close();
      if (target !== null) go(() => openChange(target));
    },
    ended: () => setWatchedBatch(null),
    showRequest: () => void showRequest(),
    revise: () => {
      actions.close();
      setTimeout(() => setRevising(true), DIALOG_CLOSE_MS);
    },
    retry: () => (actions.dialog?.retry ?? data.retry)(),
  };

  return (
    <>
      {renderView()}
      <ReviseSheet
        visible={revising && (view?.kind === 'draft' || view?.kind === 'bundle') && data.focused}
        onClose={() => setRevising(false)}
        onSend={(text) => {
          setRevising(false);
          revise(text);
        }}
      />
      <HelperDialogs
        dialog={data.focused ? dialog : null}
        call={peerCall(target === null ? null : nameOf(target))}
        named={named}
        targets={draft ? draftOptionAt(draft, optionIndex).items.map((item) => peerCall(nameOf(item.contractId))) : []}
        batch={batch ?? null}
        received={named && target !== null && data.changeOf(target)?.requesterRole === 'LENDER'}
        busy={actions.busy !== null || (data.failed && data.retrying)}
        acts={acts}
      />
    </>
  );

  /** 지금 띄울 알림창. 7k 의 취소 확인은 그사이 답이 와도 글이 맞게 열 때마다 다시 고르고, 그 묶음이 끝났으면 닫는다 */
  function openDialog() {
    const now = actions.dialog;
    if (now?.cancel?.batch) {
      if (batch && now.cancel.id === batchId && (batch.status === 'OPEN' || actions.busy === 'cancel')) return cancelDialog(batch.items);
    } else if (now) return now.dialog;
    if (data.failed) return 'a11';
    if (showsFailed) return 'a1';
    return scheduleChanged ? '7k-a4' : null;
  }

  function renderView() {
    if (!latest || !view) {
      if (bundled) return <BundleLoading onBack={leave} />;
      return (
        <HelperFrame bubble={LOADING_BUBBLE} pose="peek" tabSpace={tabSpace}>
          <LoadingPlate spinning={!data.failed} />
        </HelperFrame>
      );
    }
    const locked = actions.busy !== null;
    if (view.kind === 'consent') return <B1Consent lenderNames={latest.contracts.map((item) => item.lenderName)} tabSpace={tabSpace} onLater={() => go(goHome)} />;
    if (view.kind === 'empty') return <B3Empty tabSpace={tabSpace} onHome={() => go(goHome)} />;
    if (view.kind === 'fine') return <B2Fine data={data} latest={latest} tabSpace={tabSpace} onOpen={(id) => go(() => router.push(contractPath(id)))} />;
    if (view.kind === 'running' && run) {
      return <S2Running data={data} run={run} contracts={latest.contracts} nameOf={nameOf} tabSpace={tabSpace} locked={locked} onLeave={() => go(goHome)} onStop={() => actions.open('a2')} />;
    }
    if (view.kind === 'question' && run && latest.question) {
      const { question } = latest;
      const other = otherContractId(question.topic, run.contractIds, latest.contracts);
      return (
        <S3Question
          key={question.questionId}
          question={question}
          note={other === undefined ? null : otherContractNote(nameOf(other), data.listOf(other)?.installments)}
          tabSpace={tabSpace}
          sending={actions.busy === 'answer'}
          stopping={actions.busy === 'stop'}
          onAnswer={(body) => actions.answer(run.runId, body)}
          onManual={() => actions.stop(run.runId, manual)}
        />
      );
    }
    if (view.kind === 'draft' && draft) {
      return (
        <S4Draft
          key={draft.draftId}
          data={data}
          latest={latest}
          draft={draft}
          nameOf={nameOf}
          invalidKeys={actions.invalidKeys}
          tabSpace={tabSpace}
          busy={actions.busy}
          onSend={(items) => actions.send(draft, items)}
          // TODO(결정필요): 회차 직접 고치기(7o, 진성민)가 생기면 요청안을 들고 그 화면으로. 지금은 일정 바꾸기 주소로만 보낸다
          onEdit={(contractId) => go(() => openChange(contractId))}
          onRevise={() => setRevising(true)}
          onDiscard={() => discard()}
        />
      );
    }
    if (view.kind === 'bundle' && draft) {
      return (
        <R7jBundleSend
          key={draft.draftId}
          data={data}
          latest={latest}
          draft={draft}
          nameOf={nameOf}
          invalidKeys={actions.invalidKeys}
          busy={actions.busy}
          index={optionIndex}
          onPick={(index) => setPicked({ draftId: draft.draftId, index })}
          edits={edits.draftId === draft.draftId ? edits.texts : {}}
          onEditMessage={(key, text) => setEdits((old) => ({ draftId: draft.draftId, texts: { ...(old.draftId === draft.draftId ? old.texts : null), [key]: text } }))}
          onSend={(items) => actions.send(draft, items, true)}
          // TODO(결정필요): 묶음 직접 고치기(7o, 진성민)가 생기면 요청안을 들고 그 화면으로. 지금은 일정 바꾸기 주소로만 보낸다
          onEdit={(contractId) => go(() => openChange(contractId))}
          onRevise={revise}
          onDiscard={() => actions.open('7j-a7')}
          onBack={leave}
        />
      );
    }
    if (view.kind === 'batch') {
      if (!batch || batchId === undefined || batch.status !== 'OPEN') return <BundleLoading onBack={leave} />;
      const ids = batch.items.map((item) => item.contractId);
      return (
        <R7kBundleProgress data={data} batch={batch} busy={actions.busy} onHome={() => go(goHome)} onCancel={cancelBatch} onSign={() => actions.checkSign(batchId, ids, () => go(() => openBatchSign(batchId)))} onBack={leave} />
      );
    }
    if (view.kind === 'batchEnded' && batch && batchId !== undefined) {
      return <R7lBundleCanceled data={data} batch={batch} onRemake={() => seeEnded(batchId)} onHome={() => go(goHome)} onBack={leave} />;
    }
    if (view.kind === 'sent' && data.sentDraft) {
      return <S5Sent data={data} draft={data.sentDraft} nameOf={nameOf} tabSpace={tabSpace} locked={locked} onHome={() => go(goHome)} onCancel={(target) => actions.open('a4', target)} />;
    }
    if (view.kind === 'sign' && data.sentDraft) {
      return (
        <B8Sign
          data={data}
          draft={data.sentDraft}
          nameOf={nameOf}
          tabSpace={tabSpace}
          onHome={() => go(goHome)}
          // 약속 하나의 새 차용증 서명은 일정 바꾸기(7a, 진성민)가 맡는다
          onSign={(id) => go(() => openChange(id))}
        />
      );
    }
    const rejected = view.kind === 'pick' && view.rejected;
    const first = firstPicked(data.sentDraft ? { ...latest, draft: data.sentDraft } : latest, entry.contractId, view);
    const remembered = kept.key === entry.key ? kept.ids : [];
    return (
      <S1Pick
        key={`${entry.key}-${run?.runId ?? 'none'}-${rejected}`}
        data={data}
        latest={latest}
        rejected={rejected}
        first={remembered.length > 0 && !rejected ? remembered : first}
        tabSpace={tabSpace}
        busy={actions.busy === 'start'}
        locked={locked}
        onStart={start}
        onClose={leave}
      />
    );
  }
}
