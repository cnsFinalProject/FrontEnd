// 서명 단계 화면을 보는 도중 내가 아닌 쪽이 협상을 끝냈을 때의 알림창(F4a, F4c, F4e, F4h 가 같이 씀), 주인 진성민
// 피그마에 그림이 없어 협상 F3b a8 의 글을 그대로 쓴다. 상대가 왜 끝냈는지는 적지 않는다(F-CTR-15).

import { Sheet } from '@/ui/Sheet';

export function PeerEnded({ visible, onShow, onHome }: { visible: boolean; onShow: () => void; onHome: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag="협상 종료"
      title="협상이 끝났어요"
      body="약속은 맺지 않았고 오간 돈도 없어요."
      primary={{ label: '끝난 이유 보기', onPress: onShow }}
      secondary={{ label: '홈으로', onPress: onHome }}
      onClose={onShow}
    />
  );
}
