// F3c 협상 종료, 내가 끝냄, 피그마 1208 프론트 F3c 1258:3827 (긴 화면 1258:30273, 12.16 말풍선 2029:747), 끝낸 사람 화면, 주인 진성민
// r1 내가 거절, r2 서명 전 내가 약속 취소(F4 에서 옴), r3 내 차례에 24시간 지남, 그리고 내가 「모르는 사람이에요」로 끊음(F3f 변형 글, 12.17 결정 5).
// 같은 주소(/contract/[id]/negotiate) 안 끝남 상태다. 틀은 parts/EndedFrame, 글은 hooks/endedView.ts 표(F3d 와 같은 틀, 12.17 결정 4).
// 「마지막 조건 보기 ›」 → F3e /contract/[id]/negotiate/history(4.3.11, 지금은 자리 표시), 「홈으로」 → 홈.

import { useRouter } from 'expo-router';

import type { EndedView } from './hooks/endedView';
import { EndedFrame } from './parts/EndedFrame';

type Props = { contractId: number; view: EndedView; purge: string | null };

export function F3cIEnded({ contractId, view, purge }: Props) {
  const router = useRouter();
  return (
    <EndedFrame
      view={view}
      purge={purge}
      onLastTerms={() => router.push({ pathname: '/contract/[id]/negotiate/history', params: { id: String(contractId) } })}
      onHome={() => router.dismissTo('/(tabs)/home')}
    />
  );
}
