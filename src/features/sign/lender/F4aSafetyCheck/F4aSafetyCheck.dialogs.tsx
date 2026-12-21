// F4a 알림창 a1, a2, 피그마 1208 프론트 F4a a1 1258:30574, a2 1258:30688, 빌려주는 사람, 주인 진성민. 캐릭터 없음.
// 보는 도중 상대가 끝냈을 때(PeerEnded)는 F4a 에 그림이 없어 협상 F3b a8 의 글을 그대로 쓴다. 상대가 왜 끝냈는지는 적지 않는다.

import { Sheet } from '@/ui/Sheet';

type DialogProps = { visible: boolean; onClose: () => void; busy: boolean };

/** a1 이 답이면 서명을 멈춰요 → API-CTR-20(협상이 끝난다) */
export function A1StopSigning({ visible, onClose, onStop, busy }: DialogProps & { onStop: () => void }) {
  return (
    <Sheet
      visible={visible}
      title="이 답이면 서명을 멈춰요"
      body="경찰 112, 금융감독원 1332를 알려 드려요."
      primary={{ label: '멈추기', onPress: onStop, busy }}
      secondary={{ label: '답 다시 고르기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a2 약속을 취소할까요 → API-CTR-19 QUIT */
export function A2CancelContract({ visible, onClose, onCancel, busy, peerCall }: DialogProps & { onCancel: () => void; peerCall: string }) {
  return (
    <Sheet
      visible={visible}
      title="약속을 취소할까요?"
      body={`${peerCall}님에게도 협상이 끝났다고 알려요. 다시 하려면 처음부터 해요.`}
      primary={{ label: '약속 취소', onPress: onCancel, busy }}
      secondary={{ label: '그만두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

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
