// F4h 안전 확인부터 서명까지, 피그마 「1208 프론트」 F4h 1258:4892(긴 화면 1258:32736), 빌리는 사람(이하린), 주인 진성민
// 구역은 상세로 SignRoute 가 고른다: safety = s1 질문 3개와 s5(앱이 확인한 것, 알아둘 것), sign = s2 요약, s3 원문과 손서명, s4 본인 확인, waitPeer = s6 상대 서명 기다림.
// 화면은 빌려주는 사람(F4a, F4c)과 같은 shared 의 것이고 여기는 빌리는 사람의 질문과 글만 둔다.
// 셋째 질문 「잘 모르겠어요」 → a4 → API-CTR-21 → 협상 화면(F3a). 멈춤(a1)은 F4m(4.4.9) 자리.
// 도윤님까지 서명하면 대면, 비대면 모두 돈 기다림(F4i s1)으로 SignRoute 가 넘긴다. s6 에서 기다리던 중이면 띠를 먼저 보인다(onArrived).

import { callName } from '@/domain/people';
import { BORROWER_QUESTIONS } from '@/domain/safetyQuestions';

import { counterUsedUp } from '../../../negotiate/shared/hooks/negotiateStage';
import type { LiveSignStage } from '../../shared/hooks/signStage';
import { repayPlanText } from '../../shared/hooks/repayPlanText';
import { cancelAfterSignCopy } from '../../shared/parts/SignDialogs';
import { ReadAndSign } from '../../shared/ReadAndSign/ReadAndSign';
import { SignWait } from '../../shared/ReadAndSign/SignWait';
import { SafetyCheck } from '../../shared/SafetyCheck/SafetyCheck';
import type { SignScreenProps } from '../../shared/signScreen';
import { cancelCopy, stopBody } from './F4hSafetyToSign.copy';

const STOP_RULE = '1, 2번에 「네」면 서명을 멈춰요';
const REOPEN_RULE = '3번 「잘 모르겠어요」면 다시 협상해요';
const [, , CAN_REPAY] = BORROWER_QUESTIONS;

export function F4hSafetyToSign({ stage, onArrived, ...props }: SignScreenProps & { stage: LiveSignStage; onArrived?: () => void }) {
  if (stage === 'waitPeer') return <SignWait {...props} cancelCopy={cancelAfterSignCopy} onArrived={onArrived} />;
  if (stage === 'sign') return <ReadAndSign {...props} cancelCopy={cancelCopy} />;
  const peerCall = callName(props.detail.peer?.name ?? '상대');
  const terms = props.detail.latestOffer?.terms;
  return (
    <SafetyCheck
      {...props}
      questions={BORROWER_QUESTIONS}
      promise="빌리는 약속"
      // 역제안을 다 썼으면 다시 협상할 수 없으므로 그 줄을 뺀다
      rules={counterUsedUp(props.detail.counterRemaining) ? [STOP_RULE] : [STOP_RULE, REOPEN_RULE]}
      hints={terms && { [CAN_REPAY.code]: repayPlanText(terms) }}
      stopBody={stopBody(peerCall)}
      cancelCopy={cancelCopy()}
    />
  );
}
