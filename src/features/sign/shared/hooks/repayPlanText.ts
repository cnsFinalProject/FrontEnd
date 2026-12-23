// 안전 확인 질문 「이 일정대로 갚을 수 있나요?」 아래 갚는 일정 한 줄(순수 함수), 피그마 F4h s1 「1월 31일부터 10만 원씩 3번」, 주인 진성민
// 금액과 날짜는 합의한 제안의 조건 그대로. 고르게 나누지 않았으면 금액을 뭉뚱그리지 않고 「회차마다 달라요」(협상 기록 F3e 와 같은 말).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { longDate } from '../../../../domain/dates.ts';
import { moneyText } from '../../../../domain/money.ts';
import type { OfferTerms } from '../../../../types/index.ts';
import { isEvenSplit } from '../../../negotiate/shared/hooks/termsDiff.ts';

export function repayPlanText(terms: OfferTerms): string {
  const { installments } = terms;
  const first = installments[0];
  if (!first) return '';
  const last = installments[installments.length - 1];
  if (installments.length === 1) return `${longDate(first.dueDate)}에 ${moneyText(first.amount)} 한 번`;
  const from = `${longDate(first.dueDate)}부터`;
  if (!isEvenSplit(terms)) return `${from} ${installments.length}번, 금액은 회차마다 달라요`;
  const each = `${from} ${moneyText(first.amount)}씩 ${installments.length}번`;
  return last.amount === first.amount ? each : `${each}, 마지막은 ${moneyText(last.amount)}`;
}
