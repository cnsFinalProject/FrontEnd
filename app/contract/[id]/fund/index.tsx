// 대여 송금, 주인 진성민. 빌려주는 사람 F4f(4.4.5), 빌리는 사람 F4i, F4j(4.4.7, 아직 자리 표시)
// 주소 /contract/4021/fund. 계약 번호만 주소에 있고(이름, 금액, 송금 번호, 승인 토큰은 넣지 않음) 화면은 상세(API-CTR-02)로 고른다(FundRoute).
// 목업에서 상태를 바로 여는 번호는 src/api/mock/fixtures/fundStory.ts FUND_SEED_IDS. 계약 번호가 바뀌면 화면 상태를 새로 시작한다(key).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { FundRoute } from '@/features/fund/shared/FundRoute';

export default function FundScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const contractId = parseContractId(id);
  return <FundRoute key={contractId ?? 'none'} contractId={contractId} />;
}
