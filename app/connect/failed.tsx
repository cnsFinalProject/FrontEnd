// F2e 연결 안 됨, 주인 진성민. 화면은 src/features/connect/shared/F2eNotConnected/F2eNotConnected.tsx
// 주소 /connect/failed?contractId=5001&reason=CONNECT_REJECTED&by=ME. 들어오는 화면(F2a, F2d)이 끝난 이유와 끝낸 사람을 넘긴다.
// 상대 이름은 주소에 넣지 않는다(공통 규칙 「이름을 URL 에 넣지 않는다」). API 를 부르지 않는다(WBS 4.3.9).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F2eNotConnected } from '@/features/connect/shared/F2eNotConnected/F2eNotConnected';
import { parseNotConnected } from '@/features/connect/shared/F2eNotConnected/hooks/notConnectedView';

export default function ConnectFailedScreen() {
  const params = useLocalSearchParams<{ contractId?: string; reason?: string; by?: string }>();
  const { reason, by } = parseNotConnected(params.reason, params.by);
  return <F2eNotConnected contractId={parseContractId(params.contractId)} reason={reason} by={by} />;
}
