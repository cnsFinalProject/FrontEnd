// 살구 카드 둘(s1 모자란 돈, s4 갚을 약속)과 낼 돈 타일. 주인 탁유진
// 금액, 막대, 회차는 모두 서버 값(domain focusView, draftCard). 연체여도 카드를 빨갛게 하지 않고 날짜만 빨강(디자인 규칙 3.6).

import { Text, View } from 'react-native';

import type { DraftCard as DraftCardView, FocusView } from '@/domain/helper';
import { FitText } from '@/features/contract/shared/parts/FitText';
import { styles as peer } from '@/features/contract/shared/parts/PeerHeader.styles';
import { Avatar } from '@/ui/Avatar';
import { InstallmentBar } from '@/ui/InstallmentBar';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { Tile, WellRow } from './HelperTiles';
import { styles } from './RepayCards.styles';

/** 「2/28(일)에 모자란 돈 2만 8천원」, 연체면 「2/28(일)에 못 낸 돈 10만원」 */
export function LackCard({ card }: { card: NonNullable<FocusView['card']> }) {
  return (
    <View style={[peer.root, peer.repay]} accessible accessibilityLabel={`${card.label}, ${card.amount} ${card.unit}`}>
      <Text style={[peer.total, peer.totalRepay]}>{card.label}</Text>
      <View style={styles.amount}>
        <Text style={peer.big}>{card.amount}</Text>
        <Text style={peer.unit}>{card.unit}</Text>
      </View>
      <View style={peer.bars}>
        <InstallmentBar bars={card.bars} />
      </View>
    </View>
  );
}

/** 바꾼 뒤 일정의 약속 카드 */
export function DraftCard({ card }: { card: DraftCardView }) {
  return (
    <View style={[peer.root, peer.repay]} accessible accessibilityLabel={`${card.name}, ${card.total}, ${card.remaining} 남음, ${card.note}`}>
      <Text style={[peer.total, peer.totalRepay]}>{card.total}</Text>
      <View style={peer.row}>
        <View style={peer.namePill}>
          <Avatar name={card.name} size="md" />
          <Text style={peer.name} numberOfLines={1}>
            {card.name}
          </Text>
        </View>
        <View style={peer.amount}>
          <FitText style={peer.big} boxStyle={peer.bigBox}>
            {card.remaining}
          </FitText>
          <Text style={peer.unit}>남음</Text>
        </View>
      </View>
      <View style={peer.bars}>
        <InstallmentBar bars={card.bars} />
      </View>
      <Text style={[styles.note, keepAll]} {...hangulWord}>
        {card.note}
      </Text>
    </View>
  );
}

/** 「2/28(일)에 낼 돈 / 2회차, 7일 남았어요 / 10만원」 + 「2/28에 있을 돈」이나 「지금 있는 돈」(글은 domain focusView) */
export function DueTile({ tile, balance, late }: { tile: NonNullable<FocusView['tile']>; balance: FocusView['balance']; late: boolean }) {
  // 연체면 날짜만 빨강 「2/28(일)」 + 「이 지났어요」
  const cut = late ? tile.sub.indexOf('이 지났어요') : -1;
  return (
    <Tile>
      <View style={styles.due} accessible accessibilityLabel={`${tile.title}, ${tile.sub}, ${tile.amount}`}>
        <View style={styles.dueTexts}>
          <Text style={[styles.dueTitle, keepAll]} {...hangulWord}>
            {tile.title}
          </Text>
          <Text style={[styles.dueSub, keepAll]} {...hangulWord}>
            {cut > 0 ? <Text style={styles.dueLate}>{tile.sub.slice(0, cut)}</Text> : null}
            {cut > 0 ? tile.sub.slice(cut) : tile.sub}
          </Text>
        </View>
        <Text style={styles.dueAmount}>{tile.amount}</Text>
      </View>
      {balance ? (
        <View style={styles.dueWell}>
          <WellRow label={balance.label} value={balance.amount} />
        </View>
      ) : null}
    </Tile>
  );
}
