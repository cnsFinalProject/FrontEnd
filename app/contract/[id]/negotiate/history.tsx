// 협상 기록 F3e, 주인 진성민. 협상 종료(F3c, F3d, F3f) 「마지막 조건 보기 ›」와 차용증 보기(F4n, 4.4.10)에서 연다.
// 주소에는 계약 번호만 있고 나머지는 상세(API-CTR-02)와 협상 기록(API-CTR-17)으로 고른다(F3eHistory).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F3eHistory } from '@/features/negotiate/shared/F3eHistory';

export default function NegotiateHistoryScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const contractId = parseContractId(id);
  return <F3eHistory key={contractId ?? 'none'} contractId={contractId} />;
}
