// 회차 막대 한 줄(날짜 + 막대): 낸 회차 초록, 이번 차례 노란 테두리(날짜 #B7791F), 기한 지남 비움(날짜만 빨강), 예정 비움. 디자인 규칙 3.6
// 주인 진성민(src/ui), 4.5.1 약속 상세에서 탁유진이 만듦. 12.18 F5a 2204:60~69(날짜 Noto Bold 12, 막대 8 r4, 칸 사이 4, 날짜와 막대 사이 6).
// 막대 아래 글(notes, 선택): 나눈 회차가 있는 약속의 「2-1회 7만원」(12.20 F6e 2321:334~337, 막대 아래 4, Medium 10, 이번 차례는 #B7791F).
// 넘기지 않으면(F5a, F5c) 예전 모양 그대로다. 4.5.2 들어옴(F5b, F6e)에서 더함.
// 홈 카드 막대(날짜 10)는 홈 안(features/home ContractCard)에 따로 있다. 상태와 날짜, 아래 글은 domain(detailBars, barsOf, moneyIn)이 정한다.
// 읽기 도구에서는 숨긴다(감싼 카드가 회차를 글로 읽는다).

import { Text, View } from 'react-native';

import type { BarState, BarView } from '@/domain/homeCards';

import { styles } from './InstallmentBar.styles';
import { hangulWord, keepAll } from './textWrap';

type Props = {
  bars: readonly BarView[];
  /** 막대 아래 글. 칸 key(BarView.key) → 글. 없는 칸은 비운다 */
  notes?: Readonly<Record<string, string>> | null;
};

const DATE_STYLE = {
  paid: styles.dateDefault,
  future: styles.dateDefault,
  overdue: styles.dateOverdue,
  current: styles.dateCurrent,
} as const satisfies Record<BarState, unknown>;

export function InstallmentBar({ bars, notes }: Props) {
  if (bars.length === 0) return null;
  return (
    <View style={styles.row} aria-hidden>
      {bars.map((bar) => {
        const note = notes?.[bar.key];
        return (
          <View key={bar.key} style={styles.cell}>
            <Text style={[styles.date, DATE_STYLE[bar.state]]} numberOfLines={1}>
              {bar.date ?? ''}
            </Text>
            <View style={styles.under}>
              <View style={[styles.bar, bar.state === 'current' && styles.barCurrent]}>
                {bar.state === 'paid' ? <View style={styles.fill} /> : null}
              </View>
              {note ? (
                // 칸이 좁으면(320 폭, 회차가 많을 때) 낱말 사이에서 줄을 바꾼다(글이 잘리지 않게)
                <Text style={[styles.note, bar.state === 'current' && styles.noteCurrent, keepAll]} {...hangulWord}>
                  {note}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
