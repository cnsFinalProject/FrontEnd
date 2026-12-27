// 나눠 갚는 모양 한 마디(순수 함수), 피그마 F4i s3 「10만 원씩 3번 갚기」, F4j 「10만 원씩 3번」, 주인 진성민(4.4.7)
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { moneyText } from '../../../../domain/money.ts';

/** 「10만 원씩 3번」. 한 번이면 「한 번에」, 금액이 하나라도 다르면 뭉뚱그리지 않고 「3번에 나눠」 */
export function repaySplit(amounts: readonly number[]): string {
  if (amounts.length === 0) return '';
  if (amounts.length === 1) return '한 번에';
  if (amounts.some((amount) => amount !== amounts[0])) return `${amounts.length}번에 나눠`;
  return `${moneyText(amounts[0])}씩 ${amounts.length}번`;
}
