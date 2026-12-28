// F2c 초대 열기(초대를 받은 사람), 주인 진성민. 화면은 src/features/connect/joiner/F2cOpenInvite/F2cOpenInvite.tsx
// 홈 「연결 대기」 카드 중 받은 초대, 보낸 초대 화면(F2b)이 받은 초대 번호로 열렸을 때 온다. 초대 알림(F9a, 카카오톡)도 이 주소를 연다(아직 없음).
// 로그인하지 않았으면 s1 부터. 같은 화면에서 주소 값만 바뀌어도 새로 시작하게 key 를 둔다.

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F2cOpenInvite } from '@/features/connect/joiner/F2cOpenInvite/F2cOpenInvite';

export default function ConnectOpenScreen() {
  const { contractId } = useLocalSearchParams<{ contractId?: string }>();
  return <F2cOpenInvite key={contractId ?? ''} contractId={parseContractId(contractId)} />;
}
