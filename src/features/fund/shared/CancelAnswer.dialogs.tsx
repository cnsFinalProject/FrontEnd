// 상대의 송금 전 취소 요청에 답하는 알림창, 피그마 「1208 프론트」 F4f a7, a8 = F4i a3, a4(글이 같음), 주인 진성민. 캐릭터 없음

import { Sheet } from '@/ui/Sheet';

type Props = { visible: boolean; busy: boolean; onClose: () => void };

/** F4f a7, F4i a3 상대가 취소하자고 해요. 거절 → API-CTR-26, 동의 → 다음 알림창 */
export function CancelReceived({ visible, peerCall, busy, onReject, onAgree, onClose }: Props & { peerCall: string; onReject: () => void; onAgree: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title={`${peerCall}이 취소하자고 해요`}
      body="동의하면 약속이 취소되고 돈은 오가지 않아요."
      primary={{ label: '거절하고 그대로 두기', onPress: onReject, busy }}
      secondary={{ label: '취소에 동의하기', onPress: onAgree }}
      onClose={onClose}
    />
  );
}

/** F4f a8, F4i a4 취소에 동의할까요 → API-CTR-25 */
export function AgreeCancel({ visible, busy, onAgree, onClose }: Props & { onAgree: () => void }) {
  return (
    <Sheet
      visible={visible}
      title="취소에 동의할까요?"
      body="동의하면 이 약속은 취소되고 되돌릴 수 없어요."
      primary={{ label: '취소에 동의하기', onPress: onAgree, busy }}
      secondary={{ label: '그만두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
