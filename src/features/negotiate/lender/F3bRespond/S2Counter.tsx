// F3b s2 역제안 쓰기, 피그마 1258:3497 구역 2, 빌려주는 사람, 주인 진성민
// s1, s4 에서 「역제안」을 누르면 여는 화면 안 상태(서버 상태는 그대로). 하린님 제안으로 채우고 바뀐 칸은 노랑 칸 + 「4월 30일에서 바꿈」.
// 합계가 안 맞으면 a7, 「역제안 보내기」 → a4 → API-CTR-15(409 → a9, 503 은 토스트. a10 은 합의만), 「+ 하린님께 한마디」, 「고치지 않고 돌아가기」(앱 뒤로도 같음).
// 내가 보낸 역제안을 거둔 뒤(F3f s3 「역제안 다시 쓰기」를 누르면)도 이 구역을 거둔 조건으로 채워 쓴다. 합의를 푼 뒤(F4c a3)에는 풀린 합의안의 조건이다(돌아갈 받은 제안이 없어 「고치지 않고 돌아가기」는 없음).
// 피그마 버튼 글 「역제안 보내기 2/5」의 「2/5」는 사용자 12.17 결정 1로 빼고, 남은 수는 판 안 협상 횟수 타일과 a4 로 보인다.

import type { OfferTerms } from '@/types';

import type { NegotiateFlow } from '../../shared/hooks/useNegotiateFlow';
import { WriteOffer } from '../../shared/parts/WriteOffer';
import { A4CounterConfirm, A7SumMismatch } from './F3bRespond.dialogs';

type Props = {
  peerName: string;
  peerCall: string;
  flow: NegotiateFlow;
  initial: OfferTerms | null;
  /** 바뀐 칸을 표시할 하린님 제안. 거둔 뒤 다시 쓰기면 null */
  compareTo: OfferTerms | null;
  counterRemaining: number | null | undefined;
  /** 「고치지 않고 돌아가기」. 거둔 뒤 다시 쓰기면 없음 */
  onBack?: () => void;
  onUsedUp: () => void;
  /** 거둔 뒤 다시 쓰는데 남은 역제안이 0(보내기를 막고 안내) */
  usedUpBlocked?: boolean;
};

export function S2Counter({ peerName, peerCall, flow, initial, compareTo, counterRemaining, onBack, onUsedUp, usedUpBlocked }: Props) {
  return (
    <WriteOffer
      role="LENDER"
      peerName={peerName}
      peerCall={peerCall}
      flow={flow}
      initial={initial}
      compareTo={compareTo}
      counter
      counterRemaining={counterRemaining}
      lead={onBack ? '님에게 역제안해요' : '님에게 다시 보내요'}
      title={() => (onBack ? '바꾸고 싶은\n칸만 고쳐요' : '다시\n내 차례예요')}
      otter="card"
      sendLabel="역제안 보내기"
      messagePlaceholder="예: 3월 말까지 받으면 좋겠어요"
      onBack={onBack}
      onUsedUp={onUsedUp}
      usedUpBlocked={usedUpBlocked}
      SumDialog={A7SumMismatch}
      ConfirmDialog={A4CounterConfirm}
    />
  );
}
