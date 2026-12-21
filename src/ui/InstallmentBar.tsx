// 회차 막대 한 줄(날짜 + 막대): 낸 회차 초록, 이번 차례 노란 테두리(날짜 #B7791F), 기한 지남 비움(날짜만 빨강), 예정 비움. 디자인 규칙 3.6
// 주인 진성민(src/ui), 4.5.1 약속 상세에서 탁유진이 만듦. 12.18 F5a 2204:60~69(날짜 Noto Bold 12, 막대 8 r4, 칸 사이 4, 날짜와 막대 사이 6).
// 막대 아래 글(notes, 선택): 「2-1회 7만원」, 「1회 10만원」(12.20 F6e 2321:334~337, 막대 아래 4, Medium 10, 이번 차례는 #B7791F).
// 4.5.2 들어옴(F5b, F6e)에서 더함. 넘기는 화면(모두 PeerHeader 를 거침, 개발 갤러리 UiGallery 는 바로 넘김): 들어옴 F5b, F6e 는 나눈 회차가 있을 때만(domain/moneyIn splitBarNotes),
// 빌린 사람 약속 상세 F5c 와 갚기 F6a, F6g s4 「남은 돈」 판은 늘(installmentBarNotes). 넘기지 않으면(빌려준 사람 F5a) 예전 모양 그대로다.
// 회차가 7칸 이상이면 아래 글을 빼고, 6칸까지는 줄 폭을 재어 칸에 안 들어가면 회차와 금액 사이에서만 줄을 바꾸고, 그래도 넓으면 글자를 9 까지 줄이거나
// 그 칸 글을 뺀다(domain/barNotes, PR #65 진성민). 재기 전과 390 폭(F6e 4칸)은 원래 크기 한 줄이라 피그마 그대로다.
// 홈 카드 막대(날짜 10)는 홈 안(features/home ContractCard)에 따로 있다. 상태와 날짜, 아래 글은 domain(detailBars, barsOf, moneyIn)이 정한다.
// 읽기 도구에서는 숨긴다(감싼 카드가 회차를 글로 읽는다).
// 날짜 줄은 날짜가 없는 칸(회차가 7개 이상이면 이번 차례와 연체만 날짜를 씀)도 한 줄 높이를 가져 막대가 한 줄로 맞는다.
// 칸이 날짜보다 좁으면(12회차 「11/30」, 칸 약 23) 자르지 않고 칸 오른쪽으로 넘쳐 보인다. 6회차까지는 칸이 넉넉해 그대로다.
// 넘친 날짜가 뒤 칸 날짜와 실제로 겹칠 때만 앞쪽 날짜를 비운다(BarDateRow, domain/barDates). 막대 색은 그대로다.

import { useState } from 'react';
import { Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { barCellWidth, barNotePlan, shownBarNotes } from '@/domain/barNotes';
import type { BarState, BarView } from '@/domain/homeCards';

import { BarDateRow } from './BarDateRow';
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

/** 막대 아래 글 원래 글자 크기(줄이면 이 크기에 배율을 곱함) */
const NOTE_SIZE = styles.note.fontSize;

export function InstallmentBar({ bars, notes }: Props) {
  // 막대 아래 글을 칸 폭에 맞추려고 줄 폭을 잰다(글이 있을 때만). 재기 전에는 원래 크기 한 줄
  const [rowWidth, setRowWidth] = useState<number | null>(null);
  const { fontScale } = useWindowDimensions();
  if (bars.length === 0) return null;
  const shown = shownBarNotes(bars.length, notes);
  const cellWidth = rowWidth === null ? null : barCellWidth(rowWidth, bars.length, styles.row.gap);
  const onRow = shown ? (event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width) : undefined;
  return (
    <View style={styles.row} aria-hidden onLayout={onRow}>
      {bars.map((bar) => {
        const note = shown?.[bar.key];
        const plan = note ? barNotePlan(note, cellWidth, NOTE_SIZE, fontScale) : null;
        const scaled = plan && plan.scale < 1 ? { fontSize: NOTE_SIZE * plan.scale } : null;
        return (
          <View key={bar.key} style={styles.cell}>
            <BarDateRow bars={bars} bar={bar} style={styles.dateRow} fontSize={styles.date.fontSize} gap={styles.row.gap}>
              {(date) => <Text style={[styles.date, DATE_STYLE[bar.state]]}>{date}</Text>}
            </BarDateRow>
            <View style={styles.under}>
              <View style={[styles.bar, bar.state === 'current' && styles.barCurrent]}>
                {bar.state === 'paid' ? <View style={styles.fill} /> : null}
              </View>
              {plan ? (
                // 줄바꿈은 plan 이 회차와 금액 사이에만 넣는다. keepAll, hangulWord 는 어림이 빗나갈 때 낱말 중간에서 끊지 않게 둔다
                <Text style={[styles.note, bar.state === 'current' && styles.noteCurrent, scaled, keepAll]} {...hangulWord}>
                  {plan.text}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
