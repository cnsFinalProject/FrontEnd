// F5d 상환 일정 도우미(하단 탭), 빌린 사람 이하린, 주인 탁유진(15번). 피그마 12.22 F5d 2444:71
// s1 약속 고르기 → s2 살펴보는 중 → s3 질문 → s4 요청안 → s5 답 기다림. 예외 알림창 a1~a12, 상태 b1~b13.
// 어느 구역인지는 서버의 마지막 실행(API-AI-03)이 정한다(domain helperView). 앱은 단계를 따로 기억하지 않아, 나갔다 오거나 다른 기기에서 해도 같은 화면이다.
// 도우미는 요청안만 만들고, 보내기는 늘 사람이 누른다. 새 일정은 상대가 수락하고 두 사람이 서명해야 바뀐다.

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { peerCall } from '@/domain/contractDetail';
import { firstPicked, myPicks, otherContractNote, sendResult } from '@/domain/helper';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { sessionGeneration } from '@/lib/session';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useHelperSeen } from '@/store/helperSeen';
import { toast } from '@/ui/toast';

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

/** 들어온 화면으로 돌아간다. 뒤에 쌓인 화면이 없으면(알림으로 바로 열림) 새로 연다 */
function backTo(contractId: number, overdue: boolean): void {
  const params = { id: String(contractId) };
  const to = overdue ? { pathname: '/contract/[id]/overdue' as const, params } : { pathname: '/contract/[id]' as const, params };
  if (router.canDismiss()) router.dismissTo(to);
  else router.push(to);
}

export function F5dHelper({ tabSpace, ...params }: Props) {
  const { entry, consume } = useHelperEntry(params);
  const actions = useHelperActions();
  const data = useHelperData(entry.contractId !== null && !entry.used, actions);
  const go = useNavigateOnce();
  const seenRunId = useHelperSeen((state) => state.failedRunId);
  const see = useHelperSeen((state) => state.see);
  /** 이번에 들어와서 만들던 약속. 그만두거나 안을 버리고 고르기로 돌아오면 체크를 남긴다 */
  const [kept, setKept] = useState<{ key: number; ids: readonly number[] }>({ key: -1, ids: [] });
  const [revising, setRevising] = useState(false);
  /** 마지막으로 다시 부탁한 말. 만들지 못했을 때(a1) 「다시 만들기」가 같은 말로 다시 부탁한다. 화면 기억에만 둔다 */
  const asked = useRef<{ draftId: string; text: string } | null>(null);

  const { latest, view } = data;
  const run = latest?.run ?? null;
  const draft = latest?.draft ?? null;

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

  // 보냈는지 모르던 요청이 다시 읽기에서 보이면 답 기다림(s5)으로
  const { unsure, settle } = actions;
  const arrived = unsure !== null && sendResult(unsure, latest, unsure.items.map((item) => data.changeOf(item.contractId))) === 'sent';
  useEffect(() => {
    if (arrived) settle();
  }, [arrived, settle]);

  const failedRunId = view?.kind === 'pick' || view?.kind === 'draft' ? view.failedRunId : null;
  const showsFailed = failedRunId !== null && failedRunId !== seenRunId;
  const dialog = actions.dialog?.dialog ?? (data.failed ? 'a11' : showsFailed ? 'a1' : null);
  const target = actions.dialog?.contractId ?? draft?.items[0]?.contractId ?? run?.contractIds[0] ?? null;

  /** 여러 장을 보내다 한 약속이 걸림. 그 이름을 말한다 */
  const named = (draft?.items.length ?? 0) > 1 && Boolean(actions.dialog?.named);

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
  const leave = () =>
    go(() => {
      if (entry.contractId === null) goHome();
      else backTo(entry.contractId, entry.overdue);
    });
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
  const acts: DialogActs = {
    close: () => {
      markSeen();
      actions.close();
      if (data.failed) go(goHome);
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
      if (view?.kind === 'draft') discard(named ? target : null);
      else actions.close();
    },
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
        visible={revising && view?.kind === 'draft' && data.focused}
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
        busy={actions.busy !== null || (data.failed && data.retrying)}
        acts={acts}
      />
    </>
  );

  function renderView() {
    if (!latest || !view) {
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
      return <S2Running data={data} run={run} nameOf={nameOf} tabSpace={tabSpace} locked={locked} onLeave={() => go(goHome)} onStop={() => actions.open('a2')} />;
    }
    if (view.kind === 'question' && run && latest.question) {
      const { question } = latest;
      // 둘째 질문이 말하는 다른 약속: 같이 고른 약속이 있으면 그 약속, 아니면 고르지 않은 약속 하나
      const other = run.contractIds[1] ?? latest.contracts.find((item) => !run.contractIds.includes(item.contractId))?.contractId;
      return (
        <S3Question
          key={question.questionId}
          question={question}
          previousAnswer={question.previousAnswer?.trim() || null}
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
    if ((view.kind === 'sent' || view.kind === 'batch') && data.sentDraft) {
      return (
        <S5Sent data={data} draft={data.sentDraft} nameOf={nameOf} tabSpace={tabSpace} locked={locked} onHome={() => go(goHome)} onCancel={(target) => actions.open('a4', target)} onSign={openSign} />
      );
    }
    if (view.kind === 'sign' && data.sentDraft) return <B8Sign data={data} draft={data.sentDraft} nameOf={nameOf} tabSpace={tabSpace} onHome={() => go(goHome)} onSign={openSign} />;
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

  function openSign(contractId: number) {
    go(() => router.push({ pathname: '/contract/[id]/sign/document', params: { id: String(contractId) } }));
  }
}
