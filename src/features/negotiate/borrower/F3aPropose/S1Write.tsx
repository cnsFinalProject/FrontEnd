// F3a s1 조건 쓰기(첫 제안, 또는 내가 거둔 제안이나 풀린 합의안 다시 쓰기), 피그마 1258:3078 구역 1, 빌리는 사람(이하린), 주인 진성민
// 「초기화」 → 토스트 「10만 원씩 똑같이 나눴어요」, 「+ 도윤님께 한마디」 → 칸 펼침(선택, 100자), 「제안 보내기」 → a2 → API-CTR-15.
// 첫 제안은 빈 칸에서 시작한다(피그마는 30만 원, 4월 30일 예시가 채워진 그림). 머리 큰 문장은 빌릴 돈을 적으면 「30만 원을 / 어떻게 갚을까요?」.
// 역제안을 거둔 뒤(F3f s3 「역제안 다시 쓰기」를 누르면)는 거둔 조건으로 채우고 머리를 「다시 / 내 차례예요」(F3f s3 자리 글)로.

import { moneyText } from '@/domain/money';
import type { OfferTerms } from '@/types';

import type { NegotiateFlow } from '../../shared/hooks/useNegotiateFlow';
import { WriteOffer } from '../../shared/parts/WriteOffer';
import { A1SumMismatch, A2bCounterConfirm, A2SendConfirm } from './F3aPropose.dialogs';

type Props = {
  peerName: string;
  peerCall: string;
  flow: NegotiateFlow;
  /** 내가 거둔 제안이나 풀린 합의안의 조건(다시 쓰기). 첫 제안이면 null */
  initial: OfferTerms | null;
  counter: boolean;
  counterRemaining: number | null | undefined;
  onUsedUp: () => void;
  /** 거둔 뒤 다시 쓰는데 남은 역제안이 0(보내기를 막고 안내) */
  usedUpBlocked: boolean;
};

export function S1Write({ peerName, peerCall, flow, initial, counter, counterRemaining, onUsedUp, usedUpBlocked }: Props) {
  return (
    <WriteOffer
      role="BORROWER"
      peerName={peerName}
      peerCall={peerCall}
      flow={flow}
      initial={initial}
      compareTo={null}
      counter={counter}
      counterRemaining={counterRemaining}
      lead={counter ? '님에게 다시 보내요' : '님에게 먼저 제안해요'}
      title={(form) =>
        counter ? '다시\n내 차례예요' : form.amount !== null ? `${moneyText(form.amount)}을\n어떻게 갚을까요?` : '얼마를 빌려서\n어떻게 갚을까요?'
      }
      otter="card"
      sendLabel={counter ? '역제안 보내기' : '제안 보내기'}
      note="빌린 돈은 내 주계좌로 받아요"
      messagePlaceholder="예: 월급날 맞춰 갚을게요"
      onUsedUp={onUsedUp}
      usedUpBlocked={usedUpBlocked}
      SumDialog={A1SumMismatch}
      ConfirmDialog={counter ? A2bCounterConfirm : A2SendConfirm}
    />
  );
}
