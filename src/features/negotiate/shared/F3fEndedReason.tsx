// F3f 협상 종료, 이유별, 피그마 1208 프론트 F3f 1258:15300 (s1 1258:46433, 변형 2029:57, 2029:91, 2029:125, 2029:193), 두 사람 모두, 주인 진성민
// s1 상대 차례에 24시간 지남, 상대가 거절, 상대가 연결 끊음, 내가 「모르는 사람이에요」로 끊음, 내가 서명 전에 그만둠.
// s2 「약속이 깨졌어요」(2029:23, 역제안 5번 넘김)는 옛 규칙이라 그리지 않는다(F-CTR-12).
// 변형 「하린님이 그만뒀어요」(2029:159)는 그리지 않는다. 상대의 안전 멈춤과 구분되지 않아야 해서 F3d d1 로 보인다(hooks/endedView.ts).
// 같은 주소 안 끝남 상태. F3c, F3d 와 같은 틀에 이유 타일을 더한 것이고 글은 hooks/endedView.ts 표가 고른다. s3(역제안 거둠)은 끝난 것이 아니라 F3fWithdrawn.tsx.

import type { InboxFrom } from '@/lib/useInboxBack';

import type { EndedView } from './hooks/endedView';
import { EndedFrame } from './parts/EndedFrame';

type Props = { contractId: number; view: EndedView; offersPurgeAt: string | null | undefined; from?: InboxFrom };

export function F3fEndedReason(props: Props) {
  return <EndedFrame {...props} />;
}
