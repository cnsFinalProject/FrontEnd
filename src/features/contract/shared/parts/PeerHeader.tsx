// 약속 카드(상대 머리줄): 총 금액, 이름 알약(연체면 「연체 | 1일」 알약), 남은 돈, 회차 막대, 작은 상태 알약, 낸 돈. 주인 탁유진
// 피그마 12.18 F5a 2204:50(받을, 파랑), 12.19 F5c 2243:1583(갚을, 살구), 연체 F5a b1 2204:474, 오늘 갚는 날 F5c b1 2243:2636.
// 디자인 규칙 3.6: 연체여도 카드를 빨갛게 하지 않고 날짜만 빨강. 값과 글은 domain(detailCard)이 정한다. 누르지 않는 카드다.

import { Text, View } from 'react-native';

import type { DetailCardView } from '@/domain/contractDetail';
import { callName } from '@/domain/people';
import type { Role } from '@/types';
import { Avatar } from '@/ui/Avatar';
import { InstallmentBar } from '@/ui/InstallmentBar';
import { StatusPill } from '@/ui/StatusPill';

import { FitText } from './FitText';
import { styles } from './PeerHeader.styles';

type Props = { role: Role; peerName: string | null; card: DetailCardView };

export function PeerHeader({ role, peerName, card }: Props) {
  const lend = role === 'lender';
  const small = card.smallPill;
  const smallText = small.kind === 'today' ? small.text : [small.pill.front, small.pill.back].filter(Boolean).join(' ');
  const who = card.overduePill ? `${card.overduePill.front} ${card.overduePill.back ?? ''}`.trim() : (peerName ?? '');
  const label = [card.total, who, `${card.remaining} 남음`, smallText, card.paidNote].filter(Boolean).join(', ');
  return (
    <View style={[styles.root, lend ? styles.lend : styles.repay]} accessible accessibilityLabel={label}>
      <Text style={[styles.total, lend ? styles.totalLend : styles.totalRepay]}>{card.total}</Text>
      <View style={styles.row}>
        {card.overduePill ? (
          <StatusPill role={role} tone={card.overduePill.tone} front={card.overduePill.front} back={card.overduePill.back} />
        ) : (
          <View style={styles.namePill}>
            {peerName ? <Avatar name={callName(peerName)} size="md" /> : null}
            <Text style={styles.name} numberOfLines={1}>
              {peerName ?? ''}
            </Text>
          </View>
        )}
        <View style={styles.amount}>
          <FitText style={styles.big} boxStyle={styles.bigBox}>
            {card.remaining}
          </FitText>
          <Text style={styles.unit}>남음</Text>
        </View>
      </View>
      <View style={styles.bars}>
        <InstallmentBar bars={card.bars} />
      </View>
      <View style={styles.foot}>
        {small.kind === 'today' ? (
          <View style={[styles.pill, styles.pillToday]}>
            <View style={styles.cell}>
              <Text style={[styles.pillText, styles.pillTextToday]}>{small.text}</Text>
            </View>
          </View>
        ) : (
          <View style={[styles.pill, lend ? styles.pillLend : styles.pillRepay]}>
            <View style={[styles.cell, lend ? styles.frontLend : styles.frontRepay]}>
              <Text style={[styles.pillText, lend ? styles.textLend : styles.textRepay]}>{small.pill.front}</Text>
            </View>
            {small.pill.back ? (
              <View style={[styles.cell, lend ? styles.backLend : styles.backRepay]}>
                <Text style={[styles.pillText, lend ? styles.textLend : styles.textRepay]}>{small.pill.back}</Text>
              </View>
            ) : null}
          </View>
        )}
        <Text style={styles.paid}>{card.paidNote}</Text>
      </View>
    </View>
  );
}
