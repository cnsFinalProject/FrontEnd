// 약속 상세(F5a, F5c)가 같이 읽는 값: 회차(API-TR-03), 문서 목록(API-DOC-02), 그리고 그릴 값(domain/contractDetail), 주인 탁유진
// 갚기 결과를 기다리는 동안(pendingRepayment)만 회차를 5초마다 다시 읽는다(실시간 알림 4.1.5 전, src/api/MISSING.md).
// 결과가 나오면(확인 중이 사라지면) 약속 상세, 홈 목록과 요약, 문서 목록을 다시 읽는다(남은 횟수, 할 일, 새 영수증이 바뀐다).
// 방금 낸 회차의 영수증 번호가 아직 비어 있으면 3초마다 10번까지 회차를 더 읽고, 번호가 오면 문서 목록을 다시 읽는다(detailPoll).
// 빌린 사람(F5c)은 들어왔을 때 가장 늦게 낸 회차의 영수증 번호가 비어 있어도 같은 한도로 기다린다(갚기 s4 에서 상세로 온 때, PR #69 진성민).
// 화면이 보이지 않거나 볼 수 없음(404, 403)이면 다시 읽기를 멈춘다. 인터넷이 끊겨도 읽기를 시작해 실패 안내까지 간다(networkMode always).
// 회차 다시 읽기가 볼 수 없음으로 끝나면 예전 data 가 남아 있어도 blocked 로 돌려준다(화면은 a2 를 먼저 그린다).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';

import { contractKeys, useInstallments } from '@/api/contract';
import { documentKeys, useContractDocuments } from '@/api/document';
import { appToday } from '@/api/repay';
import { cannotSeeError } from '@/domain/cannotSee';
import {
  changeQuotaText,
  changeTile,
  confirmingInstallmentId,
  confirmingTile,
  contractDocumentNote,
  currentContractDocument,
  detailCard,
  detailHeadline,
  isPayDayToday,
  ledgerRows,
  nextDue,
  peerCall,
  type StateTileView,
} from '@/domain/contractDetail';
import { installmentBarNotes } from '@/domain/moneyIn';
import type { Contract } from '@/types';

import { detailPollMs, paidReceiptWaitId, receiptMissing, type DetailRead } from './detailPoll';

/** 회차 읽기의 마지막 결과. 읽기가 실패해도 예전 data 는 남으므로 상태(status)를 먼저 본다 */
function readOf(state: { status: string; error: unknown }): DetailRead {
  if (state.status !== 'error') return 'ok';
  return cannotSeeError(state.error) ? 'cannotSee' : 'failed';
}

/** 확인 중이 끝나 영수증 번호를 기다리는 회차와, 그때까지 회차를 읽은 횟수(다시 읽기 한도는 이 뒤로 센다) */
type ReceiptWait = { installmentId: number; readsBefore: number };

export function useDetailData(contract: Contract) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const { contractId } = contract;
  const [wait, setWait] = useState<ReceiptWait | null>(null);
  const installments = useInstallments(contractId, {
    refetchInterval: (query) =>
      detailPollMs({
        focused,
        read: readOf(query.state),
        pending: query.state.data?.pendingRepayment,
        installments: query.state.data?.installments,
        waitingId: wait?.installmentId ?? null,
        tries: wait ? query.state.dataUpdateCount - wait.readsBefore : 0,
      }),
    networkMode: 'always',
  });
  const documents = useContractDocuments(contractId);
  const list = installments.data;
  const role = contract.me;
  const peerName = contract.peer?.name ?? null;
  const today = appToday(undefined, contractId);
  const confirmingId = confirmingInstallmentId(list?.pendingRepayment);
  const confirming = confirmingId !== null;
  const receiptWaiting = wait !== null && receiptMissing(list?.installments, wait.installmentId);

  // 확인 중이 끝나면 함께 바뀌는 값들을 다시 읽고, 방금 낸 회차의 영수증 번호를 기다린다
  const lastConfirming = useRef(confirmingId);
  useEffect(() => {
    const was = lastConfirming.current;
    lastConfirming.current = confirmingId;
    if (was === null || confirmingId !== null) return;
    void queryClient.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
    void queryClient.invalidateQueries({ queryKey: contractKeys.lists });
    void queryClient.invalidateQueries({ queryKey: [...contractKeys.all, 'summary'] });
    void queryClient.invalidateQueries({ queryKey: documentKeys.list(contractId) });
    setWait({ installmentId: was, readsBefore: queryClient.getQueryState(contractKeys.installments(contractId))?.dataUpdateCount ?? 0 });
  }, [confirmingId, contractId, queryClient]);

  // 빌린 사람: 가장 늦게 낸 회차의 영수증 번호가 아직 없으면 같은 한도로 기다린다(한 회차에 한 번)
  const waited = useRef(new Set<number>());
  useEffect(() => {
    if (wait !== null || confirmingId !== null) return;
    const id = paidReceiptWaitId(list?.installments, role, waited.current);
    if (id === null) return;
    waited.current.add(id);
    setWait({ installmentId: id, readsBefore: queryClient.getQueryState(contractKeys.installments(contractId))?.dataUpdateCount ?? 0 });
  }, [list, wait, confirmingId, role, contractId, queryClient]);

  // 기다리던 영수증 번호가 오면 문서 목록을 다시 읽는다(영수증 화면이 목록에서 그 회차 영수증을 찾는다)
  const wasWaiting = useRef(receiptWaiting);
  useEffect(() => {
    if (wasWaiting.current && !receiptWaiting) void queryClient.invalidateQueries({ queryKey: documentKeys.list(contractId) });
    wasWaiting.current = receiptWaiting;
  }, [receiptWaiting, contractId, queryClient]);

  const view = useMemo(() => {
    if (!list) return null;
    const tiles = [confirmingTile(list, role, peerName), changeTile(contract.pendingChange, role, peerName)].filter(
      (tile): tile is StateTileView => tile !== null,
    );
    const document = currentContractDocument(documents.data?.items ?? []);
    return {
      tiles,
      card: detailCard(list, role, today),
      // 빌린 사람 카드는 막대 아래 회차 이름과 금액(12.20 F6a s1 2308:209~212, F6g 2339:1260~1262). 빌려준 사람(F5a)은 막대만
      barNotes: role === 'borrower' ? installmentBarNotes(list.installments) : null,
      headline: detailHeadline(list, role, today),
      payDay: isPayDayToday(list, role, today),
      next: nextDue(list.installments, today),
      rows: ledgerRows(list, role),
      quota: role === 'borrower' ? changeQuotaText(contract.changeLimits) : null,
      documentNote: contractDocumentNote(document),
      documentNo: document?.docNo ?? contract.contractNo,
      late: list.installments.some((item) => item.status === 'OVERDUE'),
    };
  }, [list, role, peerName, today, contract.pendingChange, contract.changeLimits, contract.contractNo, documents.data]);

  return {
    installments,
    /** 볼 수 없음(403, 404) 오류. 있으면 화면은 예전 data 로 그리지 않고 a2 를 먼저 보인다 */
    blocked: installments.isError && cannotSeeError(installments.error) ? installments.error : null,
    view,
    role,
    peerName,
    peer: peerCall(peerName),
    today,
    confirming,
  };
}
