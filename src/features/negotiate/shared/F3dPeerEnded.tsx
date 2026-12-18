// F3d 협상 종료, 상대 쪽 화면, 피그마 1208 프론트 F3d 1258:3891 (긴 화면 1258:30331, 12.16 말풍선 2029:748), 주인 진성민
// 상대가 거절, 연결 끊음(이유 보임, F3f 변형 글), d1 상대의 안전 멈춤과 서명 전 그만둠(이유 숨김, 둘이 똑같이 보임, 기능명세 F-CTR-15), d2 상대 차례에 24시간 지남, d3 협상 횟수 5번 넘김.
// 같은 주소 안 끝남 상태. 틀은 parts/EndedFrame, 글은 hooks/endedView.ts 표(F3c 와 같은 틀, 12.17 결정 4). 버튼은 F3c 와 같다.

import { useRouter } from 'expo-router';

import type { EndedView } from './hooks/endedView';
import { EndedFrame } from './parts/EndedFrame';

type Props = { contractId: number; view: EndedView; purge: string | null };

export function F3dPeerEnded({ contractId, view, purge }: Props) {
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
