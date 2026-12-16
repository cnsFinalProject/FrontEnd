// F2a s2~s5 QR 띄우기부터 연결됨까지(빌려주는 사람), 주인 진성민
// 주소 /connect/qr?contractId=5001. 계약 번호가 바뀌면(a1 「새 QR 만들기」) 화면 상태를 새로 시작한다(key).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F2aShowQr } from '@/features/connect/starter/F2aShowQr/F2aShowQr';

export default function ConnectQrScreen() {
  const { contractId } = useLocalSearchParams<{ contractId?: string }>();
  const id = parseContractId(contractId);
  return <F2aShowQr key={id ?? 'none'} contractId={id} />;
}
