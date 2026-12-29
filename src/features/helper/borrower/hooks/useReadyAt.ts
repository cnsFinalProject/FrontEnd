// 묶음에서 상대가 모두 서명한 것을 처음 본 때. 7k 와 묶음 서명이 같이 쓴다. 주인 탁유진(27번)
// 이보다 앞서 읽은 약속 상세의 「기다림」은 내가 서명해서인지 내 차례가 오기 전이어서인지 알 수 없다(domain/bundleSign paperTurn 의 old).
// 그런 상세가 있으면 5초를 기다리지 않고 한 번 바로 다시 읽는다.

import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { changeKeys } from '@/api/change';
import { contractKeys } from '@/api/contract';
import { readyToSign } from '@/domain/bundleSign';
import type { ChangeBatch, Contract } from '@/types';

/** 그 약속 상세를 묶음보다 먼저 읽었는지. readyAt 이 null 이면 견줄 것이 없다. 누른 뒤나 effect 에서만 쓴다: 그리는 중에는 구독한 결과의 dataUpdatedAt 을 견줘야 같은 값이 다시 읽혀도 새로 그려진다 */
export const isReadBefore = (client: QueryClient, contractId: number, readyAt: number | null): boolean => readyAt !== null && (client.getQueryState(contractKeys.detail(contractId))?.dataUpdatedAt ?? 0) <= readyAt;

export function useReadyAt(batchId: number | undefined, batch: ChangeBatch | undefined, updatedAt: number): number | null {
  const client = useQueryClient();
  const ready = readyToSign(batch);
  const [first, setFirst] = useState<{ batchId: number | undefined; at: number } | null>(null);
  if (ready && first?.batchId !== batchId) setFirst({ batchId, at: updatedAt });
  if (!ready && first !== null) setFirst(null);
  const readyAt = ready ? (first?.batchId === batchId ? (first?.at ?? updatedAt) : updatedAt) : null;

  useEffect(() => {
    if (readyAt === null || batchId === undefined) return;
    for (const { contractId } of client.getQueryData<ChangeBatch>(changeKeys.batch(batchId))?.items ?? []) {
      const queryKey = contractKeys.detail(contractId);
      const detail = client.getQueryData<Contract>(queryKey);
      if (detail?.pendingChange && detail.myAction !== 'SIGN_CHANGE' && isReadBefore(client, contractId, readyAt)) void client.refetchQueries({ queryKey, exact: true });
    }
  }, [batchId, client, readyAt]);
  return readyAt;
}
