// F2d s1~s4 QR 찍고 확인(빌리는 사람, 찍는 쪽), 주인 진성민
// F2a s1 「나는 빌려요」 + 대면 카드에서 온다(찍는 쪽이 스스로 스캐너를 연다, 기능명세 미정 F-CTR-05 가안). 화면은 src/features/connect/joiner/F2dScanQr/F2dScanQr.tsx
// 주소 /connect/scan 은 카메라(s1), 찍은 뒤 /connect/scan?contractId=5001 은 서버 상태의 구역. 찍기 직후에는 같은 화면에서 주소 값만 바뀌므로 key 로 새로 시작하지 않는다(띠를 이어 보여 주려고).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F2dScanQr } from '@/features/connect/joiner/F2dScanQr/F2dScanQr';

export default function ConnectScanScreen() {
  const { contractId } = useLocalSearchParams<{ contractId?: string }>();
  return <F2dScanQr contractId={parseContractId(contractId)} />;
}
