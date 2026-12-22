// useDetailData 를 node --test 에서 돌려 보는 시험용 부품(테스트 전용, 앱이 불러오지 않음). 주인 탁유진(10번, PR #69 코드래빗)
// 약속 상세(F5a, F5c)처럼 약속(API-CTR-02)을 읽어 그 값으로 훅을 부르고, 회차마다 상태와 영수증 번호(receiptDocumentId), 회차 읽기 실패와 읽는 중을 View 의 값으로 넘긴다(약속 상세 화면처럼 읽을 때마다 다시 그린다).

import type { ComponentType } from 'react';
import { View } from 'react-native';

import { useContract } from '@/api/contract';
import type { Contract } from '@/types';

import { useDetailData } from '../useDetailData';

const Spot = View as unknown as ComponentType<Record<string, unknown>>;

function DetailSpot({ contract }: { contract: Contract }) {
  const data = useDetailData(contract);
  const items = data.installments.data?.installments ?? [];
  const receipts = Object.fromEntries(items.map((item) => [item.installmentId, item.receiptDocumentId]));
  const statuses = Object.fromEntries(items.map((item) => [item.installmentId, item.status]));
  return <Spot probe receipts={receipts} statuses={statuses} failed={data.installments.isError} fetching={data.installments.isFetching} />;
}

export function DetailProbe({ contractId }: { contractId: number }) {
  const contract = useContract(contractId, { networkMode: 'always' });
  return contract.data ? <DetailSpot contract={contract.data} /> : null;
}
