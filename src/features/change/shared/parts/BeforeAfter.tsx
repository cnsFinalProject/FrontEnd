// 갚는 중 변경의 회차 칸: 낸 회차, 바꾸는 회차(줄 긋고 새 일정을 줄기로), 그대로인 회차, 그리고 「남은 돈」 줄. 주인 진성민(4.6.1)
// 피그마 1208 프론트 7a s2 1886:1788, s3 1886:1863, 7b s1 1898:3227, 7c s1 1904:5006. 7a, 7b, 7c 가 같이 쓴다.
// 바꾸기 전과 뒤(before, after)는 서버 요청의 값이고 안 끝난 회차만 있어, 낸 회차는 회차 목록(API-TR-03)에서 가져온다. 못 읽었으면 낸 회차 칸만 빠진다.
// rejected 면 지금 일정이 살아 있고 거절된 안을 회색 줄기에 줄 그어 보인다(7c).

import { View } from 'react-native';

import { badgeOf } from '@/domain/changeRequest';
import { installmentName } from '@/domain/contractDetail';
import { longDate } from '@/domain/dates';
import { swapGroups } from '@/domain/helperBundle';
import { moneyText } from '@/domain/money';
import { sumAmount } from '@/domain/schedule';
import type { ChangeRequest, Installment, ScheduleItem } from '@/types';
import { Card } from '@/ui/Card';
import { InstallmentList, type ScheduleItem as Tile } from '@/ui/InstallmentList';
import { SumRow } from '@/ui/SumRow';

import { styles } from './ChangeParts.styles';

type Props = {
  change: Pick<ChangeRequest, 'before' | 'after'>;
  installments: readonly Installment[] | undefined;
  /** 낸 회차 글: 빌린 사람 「냈어요」, 빌려준 사람 「받았어요」 */
  paidWord: string;
  rejected?: boolean;
};

const lineOf = (item: ScheduleItem) => ({ key: `${item.label}-${item.dueDate}`, name: installmentName(item.label), date: longDate(item.dueDate), amount: moneyText(item.amount) });

export function BeforeAfter({ change, installments, paidWord, rejected = false }: Props) {
  const groups = swapGroups(change);
  const paid = (installments ?? []).filter(({ status, label }) => status === 'PAID' && !change.before.some((item) => item.label === label));
  const items: Tile[] = [
    ...paid.map((item) => ({ ...lineOf(item), paid: paidWord })),
    ...change.before.map((item): Tile => {
      const group = groups.find(({ target }) => target === item);
      if (!group) return lineOf(item);
      return {
        ...lineOf(item),
        strike: !rejected,
        badge: rejected ? { label: '거절된 안', tone: 'rejected' } : { label: badgeOf(item, group.rows), tone: 'split' },
        children: group.rows.map(lineOf),
        childTone: rejected ? 'rejected' : 'new',
      };
    }),
  ];
  const before = sumAmount(change.before);
  return (
    <View style={styles.schedule}>
      <InstallmentList items={items} />
      <Card>
        <View style={styles.sum}>
          <SumRow label="남은 돈" amount={moneyText(before)} ok={sumAmount(change.after) === before} okText="그대로예요" badText="달라져요" />
        </View>
      </Card>
    </View>
  );
}
