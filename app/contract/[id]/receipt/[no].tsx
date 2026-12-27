// 영수증, 주인 탁유진, F5a s2~s4(받은 사람), F6f(갚은 사람). 회차 이름(no)만 바꿔 쓰는 공통 화면
// 주소 /contract/42/receipt/2-1. 약속 번호와 회차 이름만 주소에 있다(이름, 금액, 거래번호는 넣지 않음).
// 끝난 약속(13번 F9c, F9e)에서 열면 ?from=paid 나 ?from=closed, 알림함(16번)에서 열면 ?from=inbox 가 붙어 뒤로가 그 화면으로 간다(그 밖의 값은 버림).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F6fReceipt, type ReceiptFrom } from '@/features/repay/shared/F6fReceipt';

const FROM: readonly ReceiptFrom[] = ['paid', 'closed', 'inbox'];
const fromOf = (value: string | undefined): ReceiptFrom | undefined => FROM.find((from) => from === value);

export default function ReceiptScreen() {
  const { id, no, from } = useLocalSearchParams<{ id?: string; no?: string; from?: string }>();
  const contractId = parseContractId(id);
  return <F6fReceipt key={`${contractId ?? 'none'}-${no ?? ''}`} contractId={contractId} label={no} from={fromOf(from)} />;
}
