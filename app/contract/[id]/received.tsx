// 갚은 돈이 들어옴, 주인 탁유진, F5b, F6e(빌려준 사람)
// 주소 /contract/1042/received. 약속 번호만 주소에 있고(이름, 금액은 넣지 않음) 이번에 받은 회차는 회차 목록(API-TR-03)의 받은 시각으로 고른다.
// 「영수증 보기 ›」 → /contract/[id]/receipt/[no](F6f 와 같은 영수증 화면), 「약속 보기」 → /contract/[id](F5a s1), 「홈으로」 → /(tabs)/home.
// 약속 번호가 바뀌면 화면 상태를 새로 시작한다(key).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F5bMoneyIn } from '@/features/repay/lender/F5bMoneyIn';

export default function ReceivedScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const contractId = parseContractId(id);
  return <F5bMoneyIn key={contractId ?? 'none'} contractId={contractId} />;
}
