// 캐시에 남은 계약 상세로 들어왔을 때의 잠금(entryRead.ts entryGate)을 useContract 결과에 잇는 훅, F2a, F2b, F2d 가 같이 쓴다. F2c 는 받은 초대(useInvite)에 쓴다. 주인 진성민

import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { contractKeys } from '@/api/contract';

import { entryGate, entryNeedsRead, type EntryGate, type EntrySnapshot } from './entryRead';

type ContractRead = { dataUpdatedAt: number; errorUpdatedAt: number; isError: boolean; isFetching: boolean };

/** contract 는 같은 번호의 useContract 결과(keyOf 를 주면 그 쿼리의 결과). 들어온 순간의 상태는 처음 그릴 때 한 번만 붙잡는다 */
export function useEntryGate(
  contractId: number | undefined,
  contract: ContractRead,
  keyOf: (contractId: number) => QueryKey = contractKeys.detail,
): EntryGate {
  const queryClient = useQueryClient();
  const [entry] = useState<EntrySnapshot>(() => {
    const state = contractId === undefined ? undefined : queryClient.getQueryState(keyOf(contractId));
    return { needsRead: entryNeedsRead(state), updatedAt: state?.dataUpdatedAt ?? 0, errorAt: state?.errorUpdatedAt ?? 0 };
  });
  return entryGate(entry, contract);
}
