// F5d 의 요청 모음: 만들기, 답하기, 그만두기, 버리기, 다시 부탁, 보내기, 취소. 주인 탁유진(15번)
// 한 번에 하나만(useSingleFlight) 하고 저절로 다시 보내지 않는다. 오류마다 어떤 알림창인지는 domain helperOutcome 이 정한다.
// 결과를 모를 때(연결 끊김, 시간 초과, 429, 5xx):
//   만들기와 다시 부탁은 요청번호(Idempotency-Key)가 있어, 마지막 실행을 읽어 새 실행이 없으면 a11. 「다시 해 보기」는 같은 번호, 같은 본문.
//   보내기(API-CTR-29, 34)에는 요청번호가 없다(src/api/MISSING.md). 마지막 실행과 약속 상세를 읽어 보낸 것이 확인되면 답 기다림(s5)으로,
//   확인되지 않으면 a11. 「다시 해 보기」나 다시 누른 보내기도 늘 읽기부터 하고, 못 읽으면 보내지 않는다.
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
import { cancelChangeBatch, createChange, createChangeBatch, getChangeBatch, getChangeHistory, withdrawChange } from '@/api/change';
import { isApiError } from '@/api/client';
import { contractKeys, getContract } from '@/api/contract';
import { endedBy, helperOutcome, isUnknownResult, optionKey, sendItems, wasSent, type HelperAction, type HelperDialog } from '@/domain/helper';
import { newRequestKey } from '@/lib/requestKey';
import { sessionGeneration } from '@/lib/session';
import { useAliveRef } from '@/lib/useAliveRef';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { AssistantAnswer, AssistantDraft, AssistantDraftItem, AssistantLatest, ChangeRequest, Contract } from '@/types';
import { toast } from '@/ui/toast';

export type OpenDialog = {
  dialog: HelperDialog;
  /** 알림창 글과 버튼이 가리키는 약속. 모르면 null */
  contractId: number | null;
  /** a11 「다시 해 보기」 */
  retry: (() => void) | null;
};

type Attempt = { body: string; key: string };

/** 서버 오류가 아니라 앱이 읽어서 안 결과로 띄우는 알림창. 기본 a11 = 결과를 모르는데 읽어서도 확인하지 못함 */
class Raised extends Error {
  readonly dialog: HelperDialog;
  /** 알림창이 가리키는 약속. 안 주면 요청한 약속 */
  readonly contractId: number | null;
  constructor(dialog: HelperDialog = 'a11', contractId: number | null = null) {
    super(dialog);
    this.dialog = dialog;
    this.contractId = contractId;
  }
}

export function useHelperActions(refresh: () => void) {
  const client = useQueryClient();
  const once = useSingleFlight();
  const alive = useAliveRef();
  const [busy, setBusy] = useState<HelperAction | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  /** 서버가 SCHEDULE_INVALID 로 막은 안들(b6 모양으로 보인다). 같은 요청안의 다른 안은 막지 않는다 */
  const [invalidKeys, setInvalidKeys] = useState<readonly string[]>([]);
  const startTry = useRef<Attempt | null>(null);
  const reviseTry = useRef<Attempt | null>(null);
  /** 보냈는지 모르는 요청안 번호 */
  const unsureDraft = useRef<string | null>(null);

  /** 마지막 실행을 새로 읽어 캐시에 넣는다. 못 읽으면 null */
  const readLatest = useCallback(async (): Promise<AssistantLatest | null> => {
    const generation = sessionGeneration();
    try {
      await client.cancelQueries({ queryKey: assistantKeys.latest });
      const latest = await getAssistantLatest();
      if (generation === sessionGeneration()) client.setQueryData(assistantKeys.latest, latest);
      return latest;
    } catch {
      return null;
    }
  }, [client]);

  const readContract = useCallback(
    async (contractId: number): Promise<Contract | null> => {
      const generation = sessionGeneration();
      try {
        const contract = await getContract(contractId);
        if (generation === sessionGeneration()) client.setQueryData(contractKeys.detail(contractId), contract);
        return contract;
      } catch {
        return null;
      }
    },
    [client],
  );

  /**
   * 요청 하나를 돌린다. 잠그고, 오류를 알림창으로 바꾸고, 끝나면 푼다.
   * 알림창 버튼으로 시작했으면 끝날 때까지 그 알림창을 닫지 않고 버튼만 처리 중으로 둔다
   */
  const perform = useCallback(
    (action: HelperAction, contractId: number | null, work: () => Promise<void>, retry: () => void) =>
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
            if (outcome.kind === 'dialog') next = { dialog: outcome.dialog, contractId: outcome.contractId ?? contractId, retry: outcome.dialog === 'a11' ? retry : null };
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

  /** 새 실행을 만드는 두 요청(만들기, 다시 부탁)의 공통 길 */
  const beginRun = useCallback(
    async (tries: { current: Attempt | null }, body: string, before: string | null, send: (key: string) => Promise<unknown>) => {
      const attempt = tries.current?.body === body ? tries.current : { body, key: newRequestKey() };
      tries.current = attempt;
      try {
        await send(attempt.key);
      } catch (error) {
        if (!isApiError(error) || !isUnknownResult(error)) {
          tries.current = null;
          throw error;
        }
        const latest = await readLatest();
        if (latest?.run && latest.run.runId !== before) {
          tries.current = null;
          return;
        }
        throw new Raised();
      }
      tries.current = null;
      if (!(await readLatest())) refresh();
    },
    [readLatest, refresh],
  );

  const start = useCallback(
    function start(contractIds: readonly number[], beforeRunId: string | null, onStarted?: () => void) {
      perform(
        'start',
        contractIds[0] ?? null,
        async () => {
          await beginRun(startTry, contractIds.join(','), beforeRunId, (key) => startAssistantRun(contractIds, key));
          if (alive.current) onStarted?.();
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
        () => beginRun(reviseTry, `${draftId}|${text}`, beforeRunId, (key) => reviseAssistantDraft(draftId, text, key)),
        () => revise(draftId, text, beforeRunId),
      );
    },
    [beginRun, perform],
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

  /** 보낸 것으로 화면을 바꾼다: 요청안 SENT, 약속 상세의 열린 요청. 이어서 새로 읽어 서버 값으로 맞춘다 */
  const markSent = useCallback(
    (draftId: string, changes: { contractId: number; change: ChangeRequest }[]) => {
      unsureDraft.current = null;
      client.setQueryData<AssistantLatest>(assistantKeys.latest, (old) => (old?.draft?.draftId === draftId ? { ...old, draft: { ...old.draft, status: 'SENT' } } : old));
      for (const { contractId, change } of changes) {
        client.setQueryData<Contract>(contractKeys.detail(contractId), (old) => (old ? { ...old, pendingChange: change } : old));
      }
      refresh();
    },
    [client, refresh],
  );

  /** 보냈는지 서버에서 확인한다. sent 면 화면도 바꾼다. 하나라도 못 읽어 확실하지 않으면 unknown */
  const confirmSent = useCallback(
    async (draftId: string, items: readonly AssistantDraftItem[]): Promise<'sent' | 'not' | 'unknown'> => {
      const latest = await readLatest();
      const contracts = await Promise.all(items.map((item) => readContract(item.contractId)));
      if (wasSent(draftId, latest, contracts.map((contract) => contract?.pendingChange))) {
        if (latest?.draft?.status === 'READY') markSent(draftId, []);
        unsureDraft.current = null;
        return 'sent';
      }
      return latest === null || contracts.some((contract) => contract === null) ? 'unknown' : 'not';
    },
    [markSent, readContract, readLatest],
  );

  const send = useCallback(
    function send(draft: Pick<AssistantDraft, 'draftId'>, items: readonly AssistantDraftItem[]) {
      const { draftId } = draft;
      perform(
        'send',
        items[0]?.contractId ?? null,
        async () => {
          const generation = sessionGeneration();
          if (unsureDraft.current === draftId) {
            const before = await confirmSent(draftId, items);
            if (before === 'sent') return;
            if (before === 'unknown' || generation !== sessionGeneration()) throw new Raised();
          }
          const bodies = sendItems(draftId, items);
          let changes: ChangeRequest[];
          try {
            if (bodies.length === 1) {
              const { contractId, ...body } = bodies[0];
              changes = [(await createChange(contractId, body)).change];
            } else {
              const list = bodies.map(({ contractId, type, newSchedule, message }) => ({ contractId, type, newSchedule, message }));
              changes = (await createChangeBatch({ items: list, assistantDraftId: draftId })).changes;
            }
          } catch (error) {
            if (!isApiError(error) || !isUnknownResult(error)) {
              unsureDraft.current = null;
              if (isApiError(error) && error.code === 'SCHEDULE_INVALID' && generation === sessionGeneration()) setInvalidKeys((keys) => [...keys, optionKey(draftId, items)]);
              throw error;
            }
            unsureDraft.current = draftId;
            if (generation !== sessionGeneration()) return;
            if ((await confirmSent(draftId, items)) === 'sent') return;
            throw new Raised();
          }
          if (generation !== sessionGeneration()) return;
          markSent(draftId, changes.map((change, index) => ({ contractId: bodies[index].contractId, change })));
        },
        () => send(draft, items),
      );
    },
    [confirmSent, markSent, perform],
  );

  /**
   * 거두려는 사이 이미 끝난 요청: 상대가 답했으면 a5, 기한이 지났거나 다르게 끝났으면 조용히 새로 읽는다(b7 이 말해 준다).
   * 어떻게 끝났는지 못 읽었으면 a11
   */
  const afterEnded = useCallback(
    async (contractId: number, batchId: number | undefined, changeId: number | undefined) => {
      let answeredId: number | null = null;
      try {
        if (batchId !== undefined) {
          const batch = await getChangeBatch(batchId);
          const answered = batch.items.find((item) => item.status === 'REJECTED') ?? (batch.endReason ? undefined : batch.items.find((item) => endedBy(item.status) === 'answered'));
          answeredId = answered?.contractId ?? null;
        } else {
          const requests = (await getChangeHistory(contractId)).groups.at(-1)?.requests ?? [];
          const mine = requests.find((change) => change.changeId === changeId) ?? requests.at(-1);
          answeredId = endedBy(mine?.status) === 'answered' ? contractId : null;
        }
      } catch {
        throw new Raised();
      }
      if (answeredId !== null) throw new Raised('a5', answeredId);
      await readLatest();
      refresh();
    },
    [readLatest, refresh],
  );

  const cancel = useCallback(
    function cancel(contractId: number, batchId: number | undefined) {
      perform(
        'cancel',
        contractId,
        async () => {
          // 거둘 요청 번호는 늘 새로 읽은 상세에서(그사이 답이 왔을 수 있다)
          const contract = await readContract(contractId);
          if (!contract) throw new Raised();
          const change = contract.pendingChange;
          const batch = change?.batchId ?? batchId;
          if (batch === undefined && !change) return afterEnded(contractId, undefined, undefined);
          try {
            await (batch !== undefined ? cancelChangeBatch(batch) : withdrawChange((change as ChangeRequest).changeId));
          } catch (error) {
            if (isApiError(error) && error.code === 'INVALID_STATE') return afterEnded(contractId, batch, change?.changeId);
            if (!isApiError(error) || !isUnknownResult(error)) throw error;
            const after = await readContract(contractId);
            if (!after || after.pendingChange) throw new Raised();
          }
          await readLatest();
          refresh();
        },
        () => cancel(contractId, batchId),
      );
    },
    [afterEnded, perform, readContract, readLatest, refresh],
  );

  return {
    busy,
    dialog,
    /** 알림창을 연다(a2, a4 처럼 누르기 전에 묻는 것) */
    open: useCallback((name: HelperDialog, contractId: number | null = null) => setDialog({ dialog: name, contractId, retry: null }), []),
    close: useCallback(() => setDialog(null), []),
    invalidKeys,
    readContract,
    readLatest,
    start,
    answer,
    stop,
    discard,
    revise,
    send,
    cancel,
  };
}

export type HelperActions = ReturnType<typeof useHelperActions>;
