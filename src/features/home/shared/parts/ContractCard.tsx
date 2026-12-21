// 홈 약속 카드 한 장. 12.10 F1f 1649:279(받을, 연체), 1649:297(갚을), 1649:308(받을), 1649:323(서명 대기). 주인 탁유진
// 디자인 규칙 3.6: 카드 전체가 눌림 → 약속 상세. 카드 안에 버튼, 역할 글자(빌려줌, 빌림) 없음.
// 왼쪽 이름 알약 ↔ 상태 알약, 오른쪽 큰 금액 하나 + 작은 글(「남음」, 「빌려줄 돈」), 아래 회차 막대.
// 색은 보는 사람 기준(받을 파랑, 갚을 살구). 연체여도 카드를 빨갛게 하지 않고 날짜만 빨강.

import { Pressable, Text, View } from 'react-native';

import { amountNote, type BarView, type HomeCardView } from '@/domain/homeCards';
import { moneyText } from '@/domain/money';
import { BarDateRow } from '@/ui/BarDateRow';

import { styles } from './ContractCard.styles';
import { NameSlot } from './NameSlot';

type Props = {
  view: HomeCardView;
  showStatus: boolean;
  reduceMotion: boolean;
  onPress: (view: HomeCardView) => void;
};

export function ContractCard({ view, showStatus, reduceMotion, onPress }: Props) {
  const lend = view.role === 'lender';
  return (
    <Pressable
      onPress={() => onPress(view)}
      accessibilityRole="button"
      accessibilityLabel={view.label}
      accessibilityHint="약속 자세히 보기"
      style={({ pressed }) => [styles.root, lend ? styles.lend : styles.repay, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        <NameSlot role={view.role} name={view.peerName} pill={view.pill} showStatus={showStatus} reduceMotion={reduceMotion} />
        <Amount view={view} />
      </View>
      {view.bars === 'unsigned' ? <View style={styles.unsigned} /> : <Bars bars={view.bars} />}
    </Pressable>
  );
}

function Amount({ view }: { view: HomeCardView }) {
  const { amount } = view;
  const note = amountNote(amount, view.role);
  if (amount.kind === 'remaining' || amount.kind === 'planned') {
    return (
      <View style={styles.amount}>
        <Text style={amount.kind === 'remaining' ? styles.big : styles.mid} numberOfLines={1} adjustsFontSizeToFit>
          {moneyText(amount.won)}
        </Text>
        <Text style={styles.note}>{note}</Text>
      </View>
    );
  }
  if (amount.kind === 'done') {
    return (
      <View style={styles.doneBox}>
        <Text style={styles.done}>완납</Text>
        <Text style={styles.note}>{note}</Text>
      </View>
    );
  }
  return (
    <View style={styles.amount}>
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

function Bars({ bars }: { bars: BarView[] }) {
  if (bars.length === 0) return null;
  return (
    <View style={styles.bars}>
      {bars.map((bar) => (
        <View key={bar.key} style={styles.barCell}>
          <BarDateRow bars={bars} bar={bar} style={styles.dateRow} fontSize={styles.date.fontSize} gap={styles.bars.gap}>
            {(date) => <Text style={[styles.date, DATE_STYLE[bar.state]]}>{date}</Text>}
          </BarDateRow>
          <View style={[styles.bar, bar.state === 'current' && styles.barCurrent]}>
            {bar.state === 'paid' ? <View style={styles.barFill} /> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const DATE_STYLE = {
  paid: styles.dateDefault,
  future: styles.dateDefault,
  overdue: styles.dateOverdue,
  current: styles.dateCurrent,
} as const;
