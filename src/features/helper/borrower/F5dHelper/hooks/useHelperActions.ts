// 도우미 화면(F5d, 7j, 7k)의 요청 모음: 만들기, 답하기, 그만두기, 버리기, 다시 부탁, 보내기, 취소, 서명하러 가기 전 확인. 주인 탁유진(15번)
// 한 번에 하나만(useSingleFlight) 하고 저절로 다시 보내지 않는다. 오류마다 어떤 알림창인지는 domain helperOutcome 이 정한다.
// 결과를 모를 때(연결 끊김, 시간 초과, 429, 5xx):
//   만들기와 다시 부탁은 요청번호(Idempotency-Key)가 있어, 마지막 실행을 읽어 새 실행이 없으면 a11. 「다시 해 보기」는 같은 번호, 같은 본문.
//   보내기(API-CTR-29, 34)에는 요청번호가 없다(src/api/MISSING.md). 마지막 실행과 약속 상세를 읽어 보낸 것이 확인되면(domain sendResult) 답 기다림(s5)으로,
//   확인되지 않으면 a11(보내기 글). 「다시 해 보기」나 다시 누른 보내기도 늘 읽기부터 하고, 못 읽으면 보내지 않는다.
//   모르는 동안(unsure)에는 useHelperData 가 5초마다 다시 읽고, 간 것이 보이면 F5dHelper 가 settle 을 부른다.
// 7j 에서 보낸 것(bundle)은 오류마다 7j 알림창으로 바꾸고(domain bundleSendDialog), 두 분 이상께 가면 토스트로 알린다.
// 취소는 「요청 취소하기」를 누를 때 보던 요청 번호(CancelTarget)로만 한다. 다시 읽은 요청이 그 번호가 아니면 거두지 않고 화면을 새로 맞춘다.
// 로그아웃하거나 다른 계정으로 바뀐 뒤 온 결과는 화면과 캐시를 바꾸지 않는다(sessionGeneration). 답과 부탁 글, 금액은 기록에 남기지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import {
  answerAssistantRun,
  assistantKeys,
  discardAssistantDraft,
  getAssistantLatest,
  reviseAssistantDraft,
  startAssistantRun,
  stopAssistantRun,
} from '@/api/assistant';
import { cancelChangeBatch, changeKeys, createChange, createChangeBatch, getChangeBatch, getChangeHistory, withdrawChange } from '@/api/change';
import { isApiError } from '@/api/client';
import { contractKeys, getContract, getInstallments } from '@/api/contract';
import { batchSignStage, paperTurn } from '@/domain/bundleSign';
import { bundleSendDialog, cancelledToast, sentToast, type BundleDialog } from '@/domain/helperBundle';
import { blockedContractId, endedBy, helperOutcome, isUnknownResult, optionKey, sendItems, sendResult, totalBefore, type HelperAction, type HelperDialog, type SendTry } from '@/domain/helper';
import { newRequestKey } from '@/lib/requestKey';
import { sessionGeneration } from '@/lib/session';
import { useAliveRef } from '@/lib/useAliveRef';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { AssistantAnswer, AssistantDraft, AssistantDraftItem, AssistantLatest, AssistantRunAccepted, ChangeBatch, ChangeRequest, Contract, InstallmentList } from '@/types';
import { toast } from '@/ui/toast';

import { savedPaperOf } from '../../../shared/hooks/savedPaper';

export type OpenDialog = {
  dialog: HelperDialog | BundleDialog;
  /** 알림창 글과 버튼이 가리키는 약속. 모르면 null */
  contractId: number | null;
  /** 서버나 앱이 그 약속이라고 짚어 준 것. 아니면 요청한 첫 약속이라 이름을 말하지 않는다 */
  named: boolean;
  /** a11 「다시 해 보기」 */
  retry: (() => void) | null;
  /** a4 가 거두려는 요청 */
  cancel: CancelTarget | null;
};

/** 거둘 요청 하나. 묶음(batch)이면 id 는 묶음 번호, 아니면 변경 요청 번호 */
export type CancelTarget = { contractId: number; batch: boolean; id: number };

const isTarget = ({ id }: CancelTarget, change: ChangeRequest | null) => change?.changeId === id;

/**
 * 보내기 응답으로 안 것. 약속 상세를 아직 못 읽었을 때 s5 가 쓴다(화면 기억에만 둔다).
 * contractIds 와 at(응답이 온 시각)은 서버의 요청안이 아직 보내기 전(READY)일 때 보냄으로 볼지 정하는 데 쓴다(useHelperData)
 */
export type SentAnswer = { draftId: string; contractId: number; change: ChangeRequest | null; batchId: number | undefined; contractIds: readonly number[]; at: number };

type Attempt = { body: string; key: string };

/** 서버 오류가 아니라 앱이 읽어서 안 결과로 띄우는 알림창. 기본 a11 = 결과를 모르는데 읽어서도 확인하지 못함 */
class Raised extends Error {
  readonly dialog: OpenDialog['dialog'];
  /** 알림창이 가리키는 약속. 안 주면 요청한 약속 */
  readonly contractId: number | null;
  constructor(dialog: OpenDialog['dialog'] = 'a11', contractId: number | null = null) {
    super(dialog);
    this.dialog = dialog;
    this.contractId = contractId;
  }
}

export function useHelperActions() {
  const client = useQueryClient();
  /** 도우미와 약속을 모두 새로 읽는다(보내기, 취소처럼 약속이 바뀐 뒤) */
  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: assistantKeys.latest });
    void client.invalidateQueries({ queryKey: contractKeys.all });
  }, [client]);
  const once = useSingleFlight();
  const alive = useAliveRef();
  const [busy, setBusy] = useState<HelperAction | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  /** 서버가 SCHEDULE_INVALID 로 막은 안들(b6 모양으로 보인다). 같은 요청안의 다른 안은 막지 않는다 */
  const [invalidKeys, setInvalidKeys] = useState<readonly string[]>([]);
  const startTry = useRef<Attempt | null>(null);
  const reviseTry = useRef<Attempt | null>(null);
  /** 보냈는지 모르는 안. 다시 누른 보내기가 바로 읽도록 ref 에도 둔다 */
  const [unsure, setUnsure] = useState<SendTry | null>(null);
  const unsureTry = useRef<SendTry | null>(null);
  const markUnsure = useCallback((value: SendTry | null) => {
    unsureTry.current = value;
    setUnsure(value);
  }, []);
  const [sent, setSent] = useState<SentAnswer | null>(null);
  /** 여기서 거둔 마지막 요청. 약속 상세에서 사라져도 상대의 답을 기다리지 않는다(useHelperData) */
  const [withdrawn, setWithdrawn] = useState<CancelTarget | null>(null);
  /** 거뒀는지 모르는 묶음 번호 */
  const unsureCancel = useRef<number | null>(null);
  /** 이 화면에서 만들거나 다시 부탁한 마지막 실행 */
  const [startedRunId, setStartedRunId] = useState<string | null>(null);

  /**
   * 직접 읽어 캐시에 넣고 그 값을 돌려준다. 못 읽으면 null. 읽는 사이 still 이 거짓이 되면 늦은 값이라 캐시에 넣지 않는다.
   * 먼저 하던 읽기는 멈추므로, 읽는 사이 캐시에 들어온 값은 이 읽기보다 새것이다. 그때는 덮지 않고 그 값을 돌려준다.
   * 처음 읽던 것을 멈췄는데 넣을 값이 없으면 화면이 불러오는 중에 머물지 않게 그 읽기를 다시 시작한다
   */
  const readInto = useCallback(
    async <T>(queryKey: readonly unknown[], read: () => Promise<T>, still: () => boolean = () => true): Promise<T | null> => {
      const generation = sessionGeneration();
      const state = client.getQueryState(queryKey);
      const stoppedFirst = state !== undefined && state.data === undefined && state.fetchStatus !== 'idle';
      try {
        await client.cancelQueries({ queryKey, exact: true });
        const before = client.getQueryState(queryKey)?.dataUpdateCount ?? 0;
        const value = await read();
        if (generation !== sessionGeneration() || !still()) return value;
        const now = client.getQueryState<T>(queryKey);
        if (now?.data !== undefined && now.dataUpdateCount > before) return now.data;
        client.setQueryData<unknown>(queryKey, value);
        return value;
      } catch {
        return null;
      } finally {
        if (stoppedFirst && generation === sessionGeneration() && client.getQueryData(queryKey) === undefined) void client.refetchQueries({ queryKey, exact: true });
      }
    },
    [client],
  );

  const readLatest = useCallback((still?: () => boolean): Promise<AssistantLatest | null> => readInto(assistantKeys.latest, getAssistantLatest, still), [readInto]);

  const readContract = useCallback(
    (contractId: number, still?: () => boolean): Promise<Contract | null> => readInto<Contract>(contractKeys.detail(contractId), () => getContract(contractId), still),
    [readInto],
  );

  /**
   * 요청 하나를 돌린다. 잠그고, 오류를 알림창으로 바꾸고, 끝나면 푼다.
   * 알림창 버튼으로 시작했으면 끝날 때까지 그 알림창을 닫지 않고 버튼만 처리 중으로 둔다
   */
  const perform = useCallback(
    (action: HelperAction, contractId: number | null, work: () => Promise<void>, retry: () => void, dialogOf: (dialog: OpenDialog['dialog']) => OpenDialog['dialog'] = (dialog) => dialog) =>
      once((done) => {
        const generation = sessionGeneration();
        let next: OpenDialog | null = null;
        setBusy(action);
        void work()
          .catch((error: unknown) => {
            if (generation !== sessionGeneration() || !alive.current) return;
            const outcome = isApiError(error)
              ? helperOutcome(error, action)
              : ({ kind: 'dialog', dialog: error instanceof Raised ? error.dialog : 'a11', contractId: error instanceof Raised ? error.contractId : null } as const);
            if (outcome.kind === 'dialog') {
              const again = outcome.dialog === 'a11' || outcome.dialog === 'a11-send';
              next = { dialog: dialogOf(outcome.dialog), contractId: outcome.contractId ?? contractId, named: outcome.contractId !== null, retry: again ? retry : null, cancel: null };
            }
            if (outcome.kind === 'reload') {
              refresh();
              if (outcome.toast) toast(outcome.toast);
            }
          })
          .finally(() => {
            if (alive.current) {
              setBusy(null);
              setDialog(next);
            }
            done();
          });
      }),
    [alive, once, refresh],
  );

  /** 새 실행을 만드는 두 요청(만들기, 다시 부탁)의 공통 길. 돌려주는 값은 새 실행 번호 */
  const beginRun = useCallback(
    async (tries: { current: Attempt | null }, body: string, before: string | null, send: (key: string) => Promise<AssistantRunAccepted>): Promise<string> => {
      const attempt = tries.current?.body === body ? tries.current : { body, key: newRequestKey() };
      tries.current = attempt;
      let runId: string;
      try {
        ({ runId } = await send(attempt.key));
      } catch (error) {
        if (!isApiError(error) || !isUnknownResult(error)) {
          tries.current = null;
          throw error;
        }
        const latest = await readLatest();
        if (latest?.run && latest.run.runId !== before) {
          tries.current = null;
          return latest.run.runId;
        }
        throw new Raised();
      }
      tries.current = null;
      if (!(await readLatest())) refresh();
      return runId;
    },
    [readLatest, refresh],
  );

  const start = useCallback(
    function start(contractIds: readonly number[], beforeRunId: string | null, onStarted?: () => void) {
      perform(
        'start',
        contractIds[0] ?? null,
        async () => {
          const runId = await beginRun(startTry, contractIds.join(','), beforeRunId, (key) => startAssistantRun(contractIds, key));
          if (!alive.current) return;
          setStartedRunId(runId);
          onStarted?.();
        },
        () => start(contractIds, beforeRunId, onStarted),
      );
    },
    [alive, beginRun, perform],
  );

  const revise = useCallback(
    function revise(draftId: string, text: string, beforeRunId: string | null) {
      perform(
        'revise',
        null,
        async () => {
          const runId = await beginRun(reviseTry, `${draftId}|${text}`, beforeRunId, (key) => reviseAssistantDraft(draftId, text, key));
          if (alive.current) setStartedRunId(runId);
        },
        () => revise(draftId, text, beforeRunId),
      );
    },
    [alive, beginRun, perform],
  );

  /** 다시 해도 괜찮은 요청: 결과를 모르면 읽어서 이미 됐는지(settled) 보고, 아니면 a11 */
  const runThenRead = useCallback(
    async (send: () => Promise<unknown>, settled: (latest: AssistantLatest) => boolean) => {
      try {
        await send();
      } catch (error) {
        if (!isApiError(error) || !isUnknownResult(error)) throw error;
        const latest = await readLatest();
        if (latest && settled(latest)) return;
        throw new Raised();
      }
      if (!(await readLatest())) refresh();
    },
    [readLatest, refresh],
  );

  const answer = useCallback(
    function answer(runId: string, body: AssistantAnswer) {
      perform(
        'answer',
        null,
        () =>
          runThenRead(
            () => answerAssistantRun(runId, body),
            (latest) => latest.run?.runId !== runId || latest.question?.questionId !== body.questionId,
          ),
        () => answer(runId, body),
      );
    },
    [perform, runThenRead],
  );

  const stop = useCallback(
    function stop(runId: string, then?: () => void) {
      perform(
        'stop',
        null,
        async () => {
          const generation = sessionGeneration();
          await runThenRead(
            () => stopAssistantRun(runId),
            (latest) => latest.run?.runId !== runId || (latest.run.status !== 'RUNNING' && latest.run.status !== 'NEEDS_USER'),
          );
          if (alive.current && generation === sessionGeneration()) then?.();
        },
        () => stop(runId, then),
      );
    },
    [alive, perform, runThenRead],
  );

  const discard = useCallback(
    function discard(draftId: string) {
      perform(
        'discard',
        null,
        () =>
          runThenRead(
            () => discardAssistantDraft(draftId),
            (latest) => latest.draft?.draftId !== draftId || latest.draft.status !== 'READY',
          ),
        () => discard(draftId),
      );
    },
    [perform, runThenRead],
  );

  /** 보낸 것으로 화면을 바꾼다: 요청안 SENT(그사이 답이 와 끝난 상태는 덮지 않는다). 이어서 새로 읽어 서버 값으로 맞춘다. 서버가 아직 READY 를 주면 useHelperData 가 보냄으로 본다 */
  const markSent = useCallback(
    ({ draftId, items }: SendTry, expiresAt: string | null | undefined) => {
      markUnsure(null);
      client.setQueryData<AssistantLatest>(assistantKeys.latest, (old) => (old?.draft?.draftId === draftId && old.draft.status === 'READY' ? { ...old, draft: { ...old.draft, status: 'SENT' } } : old));
      refresh();
      if (items.length > 1) {
        const { message, sub } = sentToast(items.length, expiresAt);
        toast(message, { sub });
      }
    },
    [client, markUnsure, refresh],
  );

  /** 모르던 보내기가 간 것이 다시 읽기에서 보임: s5 로 바꾸고, 결과를 모른다는 알림창은 닫는다 */
  const settle = useCallback(
    (expiresAt: string | undefined) => {
      if (unsureTry.current) markSent(unsureTry.current, expiresAt);
      setDialog((now) => (now?.dialog === 'a11-send' ? null : now));
    },
    [markSent],
  );

  /**
   * 보냈는지 서버에서 확인한다. 갔으면(sent) 화면도 바꾼다. not 확실히 안 감, unknown 하나라도 못 읽어 모름.
   * 다른 요청이 열려 있으면 이 안은 갈 수 없으므로 a7.
   * tried 는 지금의 unsureTry. 확인하는 사이 5초마다 읽기가 먼저 간 것을 봤거나(settle) 로그아웃했으면 늦은 결과는 버리고 sent 다(부른 쪽이 더 하지 않는다)
   */
  const checkSent = useCallback(
    async (tried: SendTry): Promise<'sent' | 'not' | 'unknown'> => {
      const generation = sessionGeneration();
      const still = () => unsureTry.current === tried && generation === sessionGeneration();
      const latest = await readLatest(still);
      const contracts = await Promise.all(tried.items.map((item) => readContract(item.contractId, still)));
      if (!still()) return 'sent';
      const changes = contracts.map((contract) => contract?.pendingChange);
      const result = sendResult(tried, latest, changes);
      if (result === 'sent') {
        markSent(tried, changes[0]?.expiresAt);
        return 'sent';
      }
      if (result === 'other') {
        markUnsure(null);
        throw new Raised('a7', tried.items[changes.findIndex(Boolean)].contractId);
      }
      return result === 'part' || latest === null || contracts.includes(null) ? 'unknown' : 'not';
    },
    [markSent, markUnsure, readContract, readLatest],
  );

  /**
   * 보내기가 SCHEDULE_INVALID 로 막힘: 회차를 다시 읽어 남은 돈이 요청안의 앞 합계와 다르면 a9.
   * 같으면 그 안만 막는다(7j 는 a3 도 띄우고, 서버가 짚은 약속 blockedId 를 고치러 간다. 모르거나 이 안에 없는 약속이면 첫 약속). 못 읽은 약속이 있으면 어느 쪽인지 단정하지 않고 a11(보내지지 않은 것은 확실하다)
   */
  const afterInvalid = useCallback(
    async (tried: SendTry, bundle: boolean, blockedId: number | null) => {
      const generation = sessionGeneration();
      const lists = await Promise.all(tried.items.map((item) => readInto<InstallmentList>(contractKeys.installments(item.contractId), () => getInstallments(item.contractId))));
      if (generation !== sessionGeneration()) return;
      const changed = tried.items.find((item, index) => lists[index] && lists[index].remaining !== totalBefore(item));
      if (changed) throw new Raised('a9', changed.contractId);
      if (lists.includes(null)) throw new Raised();
      setInvalidKeys((keys) => [...keys, optionKey(tried.draftId, tried.items)]);
      if (bundle) throw new Raised('7j-a3', tried.items.some((item) => item.contractId === blockedId) ? blockedId : null);
    },
    [readInto],
  );

  const send = useCallback(
    /** bundle 은 7j 에서 보냄(약속 하나짜리 「다른 안」도) */
    function send(draft: Pick<AssistantDraft, 'draftId'>, items: readonly AssistantDraftItem[], bundle = false) {
      const { draftId } = draft;
      perform(
        'send',
        items[0]?.contractId ?? null,
        async () => {
          const generation = sessionGeneration();
          // 앞에 보낸 안(지금 보는 안과 다를 수 있다)이 갔는지부터 본다
          if (unsureTry.current?.draftId === draftId) {
            const before = await checkSent(unsureTry.current);
            if (before === 'sent') return;
            if (before === 'unknown') throw new Raised('a11-send');
          }
          if (generation !== sessionGeneration()) return;
          setSent(null);
          const bodies = sendItems(draftId, items);
          let answer: Omit<SentAnswer, 'contractIds' | 'at'>;
          let expiresAt: string | undefined;
          try {
            if (bodies.length === 1) {
              const { contractId, ...body } = bodies[0];
              answer = { draftId, contractId, change: (await createChange(contractId, body)).change, batchId: undefined };
            } else {
              const list = bodies.map(({ contractId, type, newSchedule, message }) => ({ contractId, type, newSchedule, message }));
              // 응답 changes 에는 약속 번호가 없어 짝짓지 않는다. 묶음 번호로 상태(API-CTR-37)를 읽으면 약속마다의 일정이 온다
              const { batchId, changes } = await createChangeBatch({ items: list, assistantDraftId: draftId });
              expiresAt = changes[0]?.expiresAt;
              answer = { draftId, contractId: bodies[0].contractId, change: null, batchId };
            }
          } catch (error) {
            if (generation !== sessionGeneration()) return;
            const tried = { draftId, items };
            if (!isApiError(error) || !isUnknownResult(error)) {
              // 이미 보낸 요청안이거나 열린 요청이 바로 이 안이면(결과를 몰랐던 앞 요청이 늦게 닿음) 답 기다림(s5, 7k)으로. 아니면 그 오류대로
              if (isApiError(error) && (error.code === 'INVALID_STATE' || error.code === 'CHANGE_ALREADY_OPEN')) {
                markUnsure(tried);
                if ((await checkSent(tried)) === 'sent') return;
              }
              markUnsure(null);
              if (isApiError(error) && error.code === 'SCHEDULE_INVALID') return afterInvalid(tried, bundle, blockedContractId(error));
              throw error;
            }
            markUnsure(tried);
            if ((await checkSent(tried)) === 'sent') return;
            throw new Raised('a11-send');
          }
          if (generation !== sessionGeneration()) return;
          const { change } = answer;
          setSent({ ...answer, contractIds: items.map((item) => item.contractId), at: Date.now() });
          if (change) client.setQueryData<Contract>(contractKeys.detail(answer.contractId), (old) => (old ? { ...old, pendingChange: change } : old));
          markSent({ draftId, items }, expiresAt);
        },
        () => send(draft, items, bundle),
        bundle ? bundleSendDialog : undefined,
      );
    },
    [afterInvalid, checkSent, client, markSent, markUnsure, perform],
  );

  /**
   * 거둔 요청(묶음이면 그 묶음의 것)을 약속 상세 캐시의 열린 요청에서 지운다. 다시 읽기가 실패하거나 늦어도, 다음에 보낸 요청을 옛 묶음으로 보거나 옛 요청을 보고 갔다고 하지 않게 한다.
   * 거두기 전에 떠난 읽기는 멈춘다(늦게 와 옛 요청을 다시 넣지 않게). 그사이 열린 다른 요청은 그대로 두고, 이어서 refresh 로 새로 읽는다
   */
  const forgetRequest = useCallback(
    async (contractIds: readonly number[], isGone: (change: ChangeRequest) => boolean) => {
      await Promise.all(
        contractIds.map(async (contractId) => {
          const queryKey = contractKeys.detail(contractId);
          await client.cancelQueries({ queryKey, exact: true });
          const state = client.getQueryState<Contract>(queryKey);
          if (!state?.data?.pendingChange || !isGone(state.data.pendingChange)) return;
          client.setQueryData<Contract>(queryKey, { ...state.data, pendingChange: null }, { updatedAt: state.dataUpdatedAt });
        }),
      );
    },
    [client],
  );

  /**
   * 거두려던 요청이 이미 끝났거나 다른 요청으로 바뀜: 그 번호의 요청에 상대가 답했으면 a5, 아니면 조용히 새로 읽는다(기한 지남은 b7 이 말해 준다).
   * 어떻게 끝났는지 못 읽었으면 a11
   */
  const afterEnded = useCallback(
    async (target: CancelTarget) => {
      const { contractId, id } = target;
      let status: ChangeRequest['status'] | undefined;
      try {
        const requests = (await getChangeHistory(contractId)).groups.flatMap((group) => group.requests);
        status = requests.find((change) => change.changeId === id)?.status;
      } catch {
        throw new Raised();
      }
      if (endedBy(status) === 'answered') throw new Raised('a5', contractId);
      await readLatest();
      if (status === 'WITHDRAWN') setWithdrawn(target);
      await forgetRequest([contractId], (change) => change.changeId === id);
      refresh();
    },
    [forgetRequest, readLatest, refresh],
  );

  /**
   * 묶음 거두기(API-CTR-35): 확정 전이면 수락한 뒤에도 된다. 누르기 전에 이미 끝났거나 INVALID_STATE 면 말없이 새로 읽어 그 상태의 화면으로.
   * 결과를 모르면 묶음을 읽어 본다: 거둬졌으면 된 것, 아직 열려 있거나 못 읽으면 a11.
   * 결과를 모른 뒤 다시 눌렀는데 이미 거둬져 있으면 앞의 요청이 된 것이므로 「요청을 취소했어요」를 띄운다
   */
  const cancelBatch = useCallback(
    async (id: number) => {
      const generation = sessionGeneration();
      const gone = () => !alive.current || generation !== sessionGeneration();
      const read = () => getChangeBatch(id).catch(() => null);
      const before = await read();
      if (gone()) return;
      if (!before) throw new Raised();
      let after: ChangeBatch | null = before;
      let cancelled = false;
      if (before.status === 'OPEN') {
        try {
          await cancelChangeBatch(id);
          cancelled = true;
        } catch (error) {
          if (!isApiError(error)) throw error;
          const unknown = isUnknownResult(error);
          if (!unknown && error.code !== 'INVALID_STATE') throw error;
          if (unknown) unsureCancel.current = id;
          after = await read();
          if (unknown && (!after || after.status === 'OPEN')) throw new Raised();
        }
      }
      if (gone()) return;
      if (unsureCancel.current === id && after?.endReason === 'WITHDRAWN') cancelled = true;
      if (cancelled) {
        unsureCancel.current = null;
        setSent(null);
      }
      await readLatest();
      if (gone()) return;
      if (cancelled) setWithdrawn({ contractId: before.items[0].contractId, batch: true, id });
      if (cancelled) await forgetRequest(before.items.map((item) => item.contractId), (change) => change.batchId === id);
      if (gone()) return;
      refresh();
      if (cancelled) {
        const { message, sub } = cancelledToast(before.items.length);
        toast(message, { sub });
      }
    },
    [alive, forgetRequest, readLatest, refresh],
  );

  const cancel = useCallback(
    function cancel(target: CancelTarget) {
      const { contractId, batch, id } = target;
      perform(
        'cancel',
        contractId,
        async () => {
          if (batch) return cancelBatch(id);
          const contract = await readContract(contractId);
          if (!contract) throw new Raised();
          if (!isTarget(target, contract.pendingChange)) return afterEnded(target);
          try {
            await withdrawChange(id);
          } catch (error) {
            if (isApiError(error) && error.code === 'INVALID_STATE') return afterEnded(target);
            if (!isApiError(error) || !isUnknownResult(error)) throw error;
            const after = await readContract(contractId);
            if (!after || isTarget(target, after.pendingChange)) throw new Raised();
            return afterEnded(target);
          }
          setSent(null);
          await readLatest();
          setWithdrawn(target);
          await forgetRequest([contractId], (change) => change.changeId === id);
          refresh();
        },
        () => cancel(target),
      );
    },
    [afterEnded, cancelBatch, forgetRequest, perform, readContract, readLatest, refresh],
  );

  /**
   * 묶음의 새 차용증에 서명하러 가기 전에 한 번 새로 읽는다: 결과를 기다리는 갚기가 있으면 7k a3, 묶음이 끝났거나 내 차례가 아니면 가지 않고 화면을 새로 맞춘다.
   * 다 읽는 동안 5초마다 읽기가 더 새 값을 넣었을 수 있어, 묶음과 내 차례는 캐시에 있는 가장 새 값으로 본다.
   * 하나라도 못 읽었으면 a11(서명은 아직 시작하지 않았다)
   */
  const checkSign = useCallback(
    function checkSign(batchId: number, contractIds: readonly number[], onReady: () => void) {
      perform(
        'sign',
        contractIds[0],
        async () => {
          const generation = sessionGeneration();
          const [batch, contracts, lists] = await Promise.all([
            readInto<ChangeBatch>(changeKeys.batch(batchId), () => getChangeBatch(batchId)),
            Promise.all(contractIds.map((id) => readContract(id))),
            Promise.all(contractIds.map((id) => getInstallments(id).catch(() => null))),
          ]);
          if (!alive.current || generation !== sessionGeneration()) return;
          const newest = client.getQueryData<ChangeBatch>(changeKeys.batch(batchId)) ?? batch;
          if (newest && newest.status !== 'OPEN') return refresh();
          if (!batch || contracts.includes(null) || lists.includes(null)) throw new Raised();
          // 이미 서명한 장은 넘어가고, 남은 장이 하나라도 내 차례면 간다
          const turns = contractIds.map((id) => paperTurn(newest ?? batch, batchId, client.getQueryData<Contract>(contractKeys.detail(id)), null, { saved: savedPaperOf(client, id) }));
          if (batchSignStage(newest ?? batch, turns) !== 'sign') return refresh();
          const confirming = lists.findIndex((list) => list?.pendingRepayment);
          if (confirming >= 0) throw new Raised('7k-a3', contractIds[confirming]);
          onReady();
        },
        () => checkSign(batchId, contractIds, onReady),
      );
    },
    [alive, client, perform, readContract, readInto, refresh],
  );

  return {
    busy,
    dialog,
    /** 알림창을 연다(a2, a4 처럼 누르기 전에 묻는 것) */
    open: useCallback((name: OpenDialog['dialog'], target: CancelTarget | null = null, contractId = target?.contractId ?? null) => setDialog({ dialog: name, contractId, named: false, retry: null, cancel: target }), []),
    close: useCallback(() => setDialog(null), []),
    invalidKeys,
    unsure,
    settle,
    sent,
    withdrawn,
    startedRunId,
    refresh,
    readContract,
    readLatest,
    start,
    answer,
    stop,
    discard,
    revise,
    send,
    cancel,
    checkSign,
  };
}

export type HelperActions = ReturnType<typeof useHelperActions>;
