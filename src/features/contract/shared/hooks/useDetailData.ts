// 약속 상세(F5a, F5c)가 같이 읽는 값: 회차(API-TR-03), 문서 목록(API-DOC-02), 그리고 그릴 값(domain/contractDetail), 주인 탁유진
// 갚기 결과를 기다리는 동안(pendingRepayment)만 회차를 5초마다 다시 읽는다(실시간 알림 4.1.5 전, src/api/MISSING.md).
// 결과가 나오면(확인 중이 사라지면) 약속 상세, 홈 요약, 문서 목록을 다시 읽는다(남은 횟수, 할 일, 새 영수증이 바뀐다).
// 화면이 보이지 않거나 없는 약속(404, 403)이면 다시 읽기를 멈춘다. 인터넷이 끊겨도 읽기를 시작해 실패 안내까지 간다(networkMode always).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';

import { contractKeys, useInstallments } from '@/api/contract';
import { documentKeys, useContractDocuments } from '@/api/document';
import { appToday } from '@/api/repay';
import {
  changeQuotaText,
  changeTile,
  confirmingInstallmentId,
  confirmingTile,
  contractDocumentNote,
  currentContractDocument,
  detailCard,
  detailHeadline,
  ledgerRows,
  nextDue,
  peerCall,
  type StateTileView,
} from '@/domain/contractDetail';
import type { Contract } from '@/types';

/** 갚기 확인 중 다시 읽기 간격 */
export const CONFIRMING_POLL_MS = 5_000;

export function useDetailData(contract: Contract) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const { contractId } = contract;
  const installments = useInstallments(contractId, {
    refetchInterval: (query) => (focused && confirmingInstallmentId(query.state.data?.pendingRepayment) !== null ? CONFIRMING_POLL_MS : false),
    networkMode: 'always',
  });
  const documents = useContractDocuments(contractId);
  const list = installments.data;
  const role = contract.me;
  const peerName = contract.peer?.name ?? null;
  const today = appToday();
  const confirming = confirmingInstallmentId(list?.pendingRepayment) !== null;

  // 확인 중이 끝나면 함께 바뀌는 값들을 다시 읽는다
  const wasConfirming = useRef(confirming);
  useEffect(() => {
    if (wasConfirming.current && !confirming) {
      void queryClient.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
      void queryClient.invalidateQueries({ queryKey: [...contractKeys.all, 'summary'] });
      void queryClient.invalidateQueries({ queryKey: documentKeys.list(contractId) });
    }
    wasConfirming.current = confirming;
  }, [confirming, contractId, queryClient]);

  const view = useMemo(() => {
    if (!list) return null;
    const tiles = [confirmingTile(list, role, peerName), changeTile(contract.pendingChange, role, peerName)].filter(
      (tile): tile is StateTileView => tile !== null,
    );
    const document = currentContractDocument(documents.data?.items ?? []);
    return {
      tiles,
      card: detailCard(list, role, today),
      headline: detailHeadline(list, role, today),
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
    view,
    role,
    peerName,
    peer: peerCall(peerName),
    today,
    confirming,
  };
}
