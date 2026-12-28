// 송금 기록 F4o(두 역할), 주인 진성민(4.4.11). F4f s4 「보낸 기록 보기」와 F4n 「송금 기록 ›」이 여는 주소
// 개발 모드 목업에서만 주소 값 devState 로 피그마 상태를 연다: done, confirming, resent, returned, failed, empty(fixtures/transferLog.ts).

import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { parseContractId } from '@/api/contract';
import { setTransferLogDevState } from '@/api/fund';
import { F4oTransferLog } from '@/features/fund/shared/F4oTransferLog';

function Screen({ contractId, devState }: { contractId: number | undefined; devState: string | undefined }) {
  // 첫 읽기 전에 목업 상황을 고른다(실제 빌드와 실제 API 에서는 아무것도 하지 않는다)
  useState(() => setTransferLogDevState(devState));
  return <F4oTransferLog contractId={contractId} />;
}

export default function FundTransfersScreen() {
  const { id, devState } = useLocalSearchParams<{ id?: string; devState?: string }>();
  const contractId = parseContractId(id);
  return <Screen key={`${contractId ?? 'none'}-${devState ?? ''}`} contractId={contractId} devState={devState} />;
}
