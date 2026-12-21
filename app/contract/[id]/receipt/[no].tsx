// 영수증, 주인 탁유진, F5a s2~s4(받은 사람), F6f(갚은 사람). 회차 이름(no)만 바꿔 쓰는 공통 화면
// 주소 /contract/42/receipt/2-1. 약속 번호와 회차 이름만 주소에 있다(이름, 금액, 거래번호는 넣지 않음).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F6fReceipt } from '@/features/repay/shared/F6fReceipt';

export default function ReceiptScreen() {
  const { id, no } = useLocalSearchParams<{ id?: string; no?: string }>();
  const contractId = parseContractId(id);
  return <F6fReceipt key={`${contractId ?? 'none'}-${no ?? ''}`} contractId={contractId} label={no} />;
}
