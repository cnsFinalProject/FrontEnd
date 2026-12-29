// 갚는 중 변경의 회차 칸: 낸 회차, 바꾸는 회차(줄 긋고 새 일정을 줄기로), 그대로인 회차, 그리고 「남은 돈」 줄. 주인 진성민(4.6.1)
// 피그마 1208 프론트 7a s2 1886:1788, s3 1886:1863, 7b s1 1898:3227, 7c s1 1904:5006. 7a~7h 가 같이 쓴다.
// 바꾸기 전과 뒤(before, after)는 서버 요청의 값이고 안 끝난 회차만 있어, 낸 회차는 회차 목록(API-TR-03)에서 가져온다. 못 읽었으면 낸 회차 칸만 빠진다.
// rejected 면 지금 일정이 살아 있고 거절된 안을 회색 줄기에 줄 그어 보인다(7c).

import type { ReactNode } from 'react';
import { View } from 'react-native';

import { badgeOf, doneBadgeOf } from '@/domain/changeRequest';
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
  installments: readonly Pick<Installment, 'label' | 'dueDate' | 'amount' | 'status'>[] | undefined;
  /** 낸 회차 글: 빌린 사람 「냈어요」, 빌려준 사람 「받았어요」 */
  paidWord: string;
  rejected?: boolean;
  /** 이미 바뀐 뒤(7d): 배지가 「둘로 나눴어요」 */
  done?: boolean;
  /** 빌려준 사람이 낸 안(7f, 7h): 미루기는 「미뤄 줘요」이고 그 회차 칸에서 옛 날짜에 줄을 긋는다 */
  giving?: boolean;
  /** 지난 안의 새 회차(7e). 날짜가 달라진 새 회차는 지난 날짜에 줄을 긋는다 */
  past?: readonly ScheduleItem[];
  /** 회차 칸과 「남은 돈」 사이에 넣을 칸(견준 곳) */
  children?: ReactNode;
};

const lineOf = (item: ScheduleItem) => ({ key: `${item.label}-${item.dueDate}`, name: installmentName(item.label), date: longDate(item.dueDate), amount: moneyText(item.amount) });

export function BeforeAfter({ change, installments, paidWord, rejected = false, done = false, giving = false, past, children }: Props) {
  const groups = swapGroups(change);
  const settled = (installments ?? []).filter(({ status }) => status === 'PAID');
  const paid = settled.filter(({ label }) => ![...change.before, ...change.after].some((item) => item.label === label));
  /** 바뀐 뒤에 낸 회차(7d 를 나중에 다시 열었을 때) */
  const since = (item: ScheduleItem) => done && settled.some(({ label }) => label === item.label);
  const mark = (item: ScheduleItem) => (since(item) ? { paid: paidWord } : {});
  const items: Tile[] = [
    ...paid.map((item) => ({ ...lineOf(item), paid: paidWord })),
    ...change.before.map((item): Tile => {
      const group = groups.find(({ target }) => target === item);
      if (!group) return { ...lineOf(item), ...mark(item) };
      const [only] = group.rows;
      if (giving && !rejected && group.rows.length === 1 && only.amount === item.amount) {
        return { ...lineOf(item), ...mark(only), oldDate: longDate(item.dueDate), date: longDate(only.dueDate), badge: { label: done ? '미뤄 줬어요' : '미뤄 줘요', tone: 'split' } };
      }
      return {
        ...lineOf(item),
        strike: !rejected,
        badge: rejected ? { label: '거절된 안', tone: 'rejected' } : { label: (done ? doneBadgeOf : badgeOf)(item, group.rows), tone: 'split' },
        children: group.rows.map((row) => {
          const old = past?.find(({ label }) => label === row.label);
          return old && old.dueDate !== row.dueDate ? { ...lineOf(row), oldDate: longDate(old.dueDate) } : { ...lineOf(row), ...mark(row) };
        }),
        childTone: rejected ? 'rejected' : 'new',
      };
    }),
  ];
  const before = sumAmount(change.before);
  return (
    <View style={styles.schedule}>
      <InstallmentList items={items} />
      {children}
      {/* 바뀐 뒤에 낸 회차가 있거나 있는지 모르면(회차를 새로 읽지 못함) 이 금액을 남은 돈이라고 하지 않는다 */}
      {(done && !installments) || change.after.some(since) ? null : (
        <Card>
          <View style={styles.sum}>
            <SumRow label="남은 돈" amount={moneyText(before)} ok={sumAmount(change.after) === before} okText="그대로예요" badText="달라져요" />
          </View>
        </Card>
      )}
    </View>
  );
}
