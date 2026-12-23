// F4a 서명 전 안전 확인, 피그마 1208 프론트 F4a 1258:3960 (본문 1848:1650, 12.15), 빌려주는 사람(박도윤) 화면, 주인 진성민
// 화면은 빌리는 사람(F4h s1, s5)과 같은 shared/SafetyCheck 이고, 여기는 빌려주는 사람의 질문과 글만 둔다.
// 「네」를 고르면 a1 → 「멈추기」 → F4b. 모두 「아니요」면 「서명하기」 → 원문 읽고 서명(F4c).

import { callName } from '@/domain/people';
import { LENDER_QUESTIONS } from '@/domain/safetyQuestions';

import type { CancelCopy } from '../shared/parts/SignDialogs';
import { SafetyCheck } from '../shared/SafetyCheck/SafetyCheck';
import type { SignScreenProps } from '../shared/signScreen';

/** a2(1258:30688). F4c 의 서명 전 「약속 취소」도 이 글 */
export const lenderCancelCopy = (peerCall: string): CancelCopy => ({
  title: '약속을 취소할까요?',
  body: `${peerCall}님에게도 협상이 끝났다고 알려요. 다시 하려면 처음부터 해요.`,
  confirm: '약속 취소',
  keep: '그만두기',
});

export function F4aSafetyCheck(props: SignScreenProps) {
  const peerCall = callName(props.detail.peer?.name ?? '상대');
  return (
    <SafetyCheck
      {...props}
      questions={LENDER_QUESTIONS}
      promise="빌려주는 약속"
      rules={['하나라도 「네」를 고르면 서명을 멈춰요']}
      stopBody="경찰 112, 금융감독원 1332를 알려 드려요."
      cancelCopy={lenderCancelCopy(peerCall)}
    />
  );
}
