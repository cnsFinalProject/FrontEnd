// 회차 막대 한 칸의 날짜 줄. 주인 탁유진(4.5.1 리뷰, PR #61). 약속 상세 InstallmentBar 와 홈 카드 막대(features/home ContractCard)가 같이 쓴다.
// 날짜가 없는 칸도 한 줄 높이(style 의 minHeight)를 가지고, 칸보다 긴 날짜는 자르지 않고 칸 오른쪽으로 넘친다.
// 칸 폭을 재어(onLayout) 넘친 날짜가 뒤 칸 날짜와 실제로 겹칠 때만 앞쪽 날짜를 비운다(domain/barDates, 총괄 결정 12-21).
// 날짜 폭은 휴대폰 글자 크기 배율(useWindowDimensions 의 fontScale)을 곱해 어림한다. 웹과 기본 설정은 1 이라 그대로다.
// 막대 색은 그대로이고 날짜 글만 비운다. 날짜 글(Text)은 부르는 쪽이 children 으로 그린다.
// 폭을 재기 전 첫 그림: 촘촘한 줄(회차 7개 이상, 이번 차례와 연체 칸에만 날짜)은 날짜를 투명하게 두어
// 겹칠 날짜가 잠깐 보였다 사라지지 않게 하고(높이는 그대로), 재고 나면 보인다. 6회차 이하는 처음부터 보인다.

import { type ReactNode, useState } from 'react';
import { type LayoutChangeEvent, type StyleProp, useWindowDimensions, View, type ViewStyle } from 'react-native';

import { shownBarDates } from '@/domain/barDates';
import { BAR_DATE_LIMIT, type BarView } from '@/domain/homeCards';

import { styles } from './BarDateRow.styles';

type Props = {
  /** 한 줄의 모든 칸(겹침은 줄 전체로 본다) */
  bars: readonly BarView[];
  bar: BarView;
  /** 날짜 줄 모양(가로 줄, 한 줄 높이) */
  style: StyleProp<ViewStyle>;
  /** 날짜 글자 크기(폭 어림에 씀) */
  fontSize: number;
  /** 칸 사이 */
  gap: number;
  /** 보일 날짜 글(감추면 빈 글)을 받아 그린다 */
  children: (date: string) => ReactNode;
};

export function BarDateRow({ bars, bar, style, fontSize, gap, children }: Props) {
  const [cellWidth, setCellWidth] = useState<number | null>(null);
  const { fontScale } = useWindowDimensions();
  const onLayout = (event: LayoutChangeEvent) => setCellWidth(event.nativeEvent.layout.width);
  const hidden = bar.date !== null && cellWidth !== null && !shownBarDates(bars, cellWidth, gap, fontSize, fontScale).has(bar.key);
  const waiting = bar.date !== null && cellWidth === null && bars.length > BAR_DATE_LIMIT;
  return (
    <View style={[style, waiting && styles.waiting]} onLayout={onLayout}>
      {children(hidden ? '' : (bar.date ?? ''))}
    </View>
  );
}
