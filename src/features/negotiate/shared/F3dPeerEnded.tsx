// F3d 협상 종료, 상대 쪽 화면, 피그마 1208 프론트 F3d 1258:3891 (긴 화면 1258:30331, 12.16 말풍선 2029:748), 주인 진성민
// d1 상대의 안전 멈춤과 서명 전 그만둠(이유 숨김, 둘이 똑같이 보임, 기능명세 F-CTR-15), d2 24시간이 지났는데 답을 기다리던 제안이 없었을 때(누구인지 적지 않음).
// 상대의 거절, 연결 끊음, 24시간 무응답, 5번 넘김은 이유를 보이는 F3fEndedReason.
// 같은 주소 안 끝남 상태. 틀은 parts/EndedFrame, 글은 hooks/endedView.ts 표(F3c 와 같은 틀, 12.17 결정 4). 버튼은 F3c 와 같다.

import type { InboxFrom } from '@/lib/useInboxBack';

import type { EndedView } from './hooks/endedView';
import { EndedFrame } from './parts/EndedFrame';

type Props = { contractId: number; view: EndedView; offersPurgeAt: string | null | undefined; from?: InboxFrom };

export function F3dPeerEnded(props: Props) {
  return <EndedFrame {...props} />;
}
