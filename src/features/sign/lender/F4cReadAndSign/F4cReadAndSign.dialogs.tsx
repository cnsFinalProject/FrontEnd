// F4c 알림창 a3, 피그마 「1208 프론트」 F4c a3 1258:31543(12.08 글), 빌려주는 사람, 주인 진성민. 캐릭터 없음.
// a2(약속 취소)는 F4a 와 같은 F4aSafetyCheck.dialogs 의 A2CancelContract 를 쓴다. a1(본인 확인이 안 됐어요)은 뒤 PR(포트원 인증).

import { Sheet } from '@/ui/Sheet';

type Props = {
  visible: boolean;
  busy: boolean;
  /** 합의한 제안의 차수. 모르면 「합의안이 풀리고」 */
  round: number | undefined;
  peerCall: string;
  onReopen: () => void;
  onClose: () => void;
};

/** a3 합의를 풀고 다시 협상해요 → API-CTR-21 */
export function A3Renegotiate({ visible, busy, round, peerCall, onReopen, onClose }: Props) {
  const agreed = round ? `${round}차 합의안이` : '합의안이';
  return (
    <Sheet
      visible={visible}
      title="합의를 풀고 다시 협상해요"
      body={`${agreed} 풀리고, 고친 조건을 ${peerCall}님께 다시 보내요. 서명은 새로 합의한 뒤에 해요.`}
      primary={{ label: '고쳐서 다시 보내기', onPress: onReopen, busy }}
      secondary={{ label: '그대로 두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
