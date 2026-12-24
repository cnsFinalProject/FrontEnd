// F3c 협상 종료, 내가 끝냄, 피그마 1208 프론트 F3c 1258:3827 (긴 화면 1258:30273, 12.16 말풍선 2029:747), 끝낸 사람 화면, 주인 진성민
// r1 내가 거절, r3 상대 제안에 내가 24시간 답하지 않음. r2 서명 전 그만둠과 「모르는 사람이에요」로 끊음은 F3f 그림이 있어 F3fEndedReason.
// 같은 주소(/contract/[id]/negotiate) 안 끝남 상태다. 틀은 parts/EndedFrame, 글은 hooks/endedView.ts 표(F3d 와 같은 틀, 12.17 결정 4).
// 「마지막 조건 보기 ›」 → F3e /contract/[id]/negotiate/history, 「홈으로」 → 홈.

import type { InboxFrom } from '@/lib/useInboxBack';

import type { EndedView } from './hooks/endedView';
import { EndedFrame } from './parts/EndedFrame';

type Props = { contractId: number; view: EndedView; offersPurgeAt: string | null | undefined; from?: InboxFrom };

export function F3cIEnded(props: Props) {
  return <EndedFrame {...props} />;
}
