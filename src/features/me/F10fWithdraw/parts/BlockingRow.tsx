// F10f s1 「지금은 탈퇴할 수 없어요」 안 약속 한 줄, 피그마 12.10 F10f 1649:1152, 주인 탁유진
// 이름 원 + 이름 Bold 16, 그 아래 방향 알약(「받을 돈」 파랑, 「갚을 돈」 살구) + 상태 글, 오른쪽 금액 Black 22 + 「›」.
// 상태 글은 피그마대로 「상환 중」처럼 짧게(D-N 은 빼고), 연체만 빨간 알약 「연체 12일」.
// 셈은 홈 카드와 같은 것(src/domain/homeCards.ts buildHomeCards)을 써서 홈과 같은 값을 보인다.
// 누르면 그 약속으로 간다(피그마의 F8c 는 지운 흐름이라 약속 상세 F5a 로 읽는다, docs/requirements.md).

import { Pressable, Text, View } from 'react-native';

import type { HomeCardView } from '@/domain/homeCards';
import { moneyText } from '@/domain/money';
import { Avatar } from '@/ui/Avatar';

import { styles } from './BlockingRow.styles';

/** 줄 오른쪽 금액. 상환 중이면 남은 돈, 상환 전이면 정한 돈, 아직 없으면 빈칸 */
function amountOf(view: HomeCardView): string {
  return view.amount.kind === 'remaining' || view.amount.kind === 'planned' ? moneyText(view.amount.won) : '';
}

/** 상태 글. 연체만 「연체 12일」로 붙여 쓰고, 나머지는 앞 글만(「상환 중 D-7」 → 「상환 중」) */
export function blockingStatus(view: HomeCardView): { text: string; overdue: boolean } {
  const overdue = view.pill.tone === 'overdue';
  return { text: overdue && view.pill.back ? `${view.pill.front} ${view.pill.back}` : view.pill.front, overdue };
}

export function BlockingRow({ view, onPress }: { view: HomeCardView; onPress: () => void }) {
  const name = view.peerName ?? '상대 기다리는 중';
  const lender = view.role === 'lender';
  const status = blockingStatus(view);
  const amount = amountOf(view);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={view.label}
      accessibilityHint="이 약속을 열어요"
    >
      <Avatar name={name} size="lg" />
      <View style={styles.middle}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.chips}>
          <View style={[styles.role, lender ? styles.roleLend : styles.roleRepay]}>
            <Text style={[styles.chipText, lender ? styles.roleLendText : styles.roleRepayText]}>{lender ? '받을 돈' : '갚을 돈'}</Text>
          </View>
          {status.overdue ? (
            <View style={styles.overdue}>
              <Text style={[styles.chipText, styles.overdueText]}>{status.text}</Text>
            </View>
          ) : (
            <Text style={[styles.chipText, styles.statusText]}>{status.text}</Text>
          )}
        </View>
      </View>
      {amount ? (
        <Text style={styles.amount} numberOfLines={1}>
          {amount}
        </Text>
      ) : null}
      <Text style={styles.chevron} aria-hidden>
        ›
      </Text>
    </Pressable>
  );
}
