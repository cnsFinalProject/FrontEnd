// 약속 상세, 주인 탁유진, F5a(빌려준 사람), F5c(빌린 사람)
// 주소 /contract/42. 약속 번호만 주소에 있고(이름, 금액은 넣지 않음) 화면은 약속(API-CTR-02)의 내 역할로 고른다(ContractDetailRoute).
// 도우미 s3(기억한 답)는 /contract/42?section=memory. 약속 번호가 바뀌면 화면 상태를 새로 시작한다(key).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { ContractDetailRoute } from '@/features/contract/shared/ContractDetailRoute';

export default function ContractDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const contractId = parseContractId(id);
  return <ContractDetailRoute key={contractId ?? 'none'} contractId={contractId} />;
}
