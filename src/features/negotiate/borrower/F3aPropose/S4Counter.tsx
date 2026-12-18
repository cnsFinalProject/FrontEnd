// F3a s4 고쳐서 다시 보내기(역제안 쓰기), 피그마 1258:3078 구역 4, 빌리는 사람, 주인 진성민
// s3 에서 「역제안」을 누르면 여는 화면 안 상태(서버 상태는 s3 그대로). 도윤님 제안으로 채우고 바뀐 칸은 노랑 칸 + 「3월 31일에서 바꿈」.
// 「역제안 보내기」 → a2b → API-CTR-15, 「고치지 않고 돌아가기」(앱 뒤로도 같음) → s3.
// 피그마 버튼 글 「역제안 보내기 3/5」의 「3/5」는 사용자 12.17 결정 1로 빼고, 남은 수는 판 안 협상 횟수 타일과 a2b 로 보인다.

import type { OfferTerms } from '@/types';

import type { NegotiateFlow } from '../../shared/hooks/useNegotiateFlow';
import { WriteOffer } from '../../shared/parts/WriteOffer';
import { A1SumMismatch, A2bCounterConfirm } from './F3aPropose.dialogs';

type Props = {
  peerName: string;
  peerCall: string;
  flow: NegotiateFlow;
  /** 받은 도윤님 제안 */
  base: OfferTerms;
  counterRemaining: number | null | undefined;
  onUsedUp: () => void;
};

export function S4Counter({ peerName, peerCall, flow, base, counterRemaining, onUsedUp }: Props) {
  return (
    <WriteOffer
      role="BORROWER"
      peerName={peerName}
      peerCall={peerCall}
      flow={flow}
      initial={base}
      compareTo={base}
      counter
      counterRemaining={counterRemaining}
      lead="님에게 다시 보내요"
      title={() => '바꾸고 싶은\n칸만 고쳐요'}
      otter="card"
      sendLabel="역제안 보내기"
      messagePlaceholder="예: 월급날 맞춰 갚을게요"
      onBack={flow.stopCounter}
      onUsedUp={onUsedUp}
      SumDialog={A1SumMismatch}
      ConfirmDialog={A2bCounterConfirm}
    />
  );
}
