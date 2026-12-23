// 끝난 약속 카드: 기간, 이름 알약(+ 아이디), 금액과 「모두 받았어요」, 회차 막대와 막대 아래 회차 금액, 작은 알약과 아래 글. 주인 탁유진(13번)
// 피그마 12.20 F9c 2362:80(빌려준 사람 파랑, 알약 옆 두 사람 이름 원 + 「같은 완납 확인서를 받아요」), 2362:361 쪽 살구 카드,
// F9e s1 2370:81(이름 알약 옆 아이디, 알약 옆 「약속 번호 L-20261119-0042」), b1 2370:582(살구, 한 번에 갚은 약속은 막대 하나),
// s2 2370:404(취소: 회색 카드, 막대 없이 「안 보냄」, 알약 「취소」). 값과 글은 domain/closed 가 정한다. 누르지 않는 카드다.
// 이름 원은 Avatar 처럼 첫 글자 원이다(사진은 쓰지 않음). 읽기 도구는 카드를 한 덩어리로 읽는다.

import { useState } from 'react';
import { Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import type { ClosedCardView, ClosedPill } from '@/domain/closed';
import { callName } from '@/domain/people';
import { Avatar, initialOf } from '@/ui/Avatar';
import { InstallmentBar } from '@/ui/InstallmentBar';
import { size, spacing, typography } from '@/ui/theme';

import { amountFit } from './amountFit';
import { styles } from './ClosedCard.styles';

type Props = {
  /** lend = 빌려준 사람(파랑), repay = 빌린 사람(살구), quiet = 취소(회색) */
  tone: 'lend' | 'repay' | 'quiet';
  /** 위 작은 글. 기간 「2026.11.19 ~ 2027.03.31」, 취소 「2026.10.03(토) 취소」 */
  top: string;
  peerName: string | null;
  /** 이름 알약 옆 아이디(F9e). 없으면 그리지 않는다 */
  peerLoginId?: string | null;
  /** 큰 금액. 빈 글이면(서버가 금액을 주지 않음) 그리지 않는다 */
  amount: string;
  /** 금액 아래 글(「모두 받았어요」, 「다 갚았어요」, 「안 보냄」) */
  under: string;
  /** 회차 막대와 막대 아래 글. 취소 카드는 null */
  bars: Pick<ClosedCardView, 'bars' | 'notes'> | null;
  pill: ClosedPill;
  /** 알약 옆 글. faces 를 주면 겹친 이름 원 둘을 먼저 그린다(F9c) */
  foot: string | null;
  faces?: readonly string[];
};

/** 화면 폭에서 이름 줄 폭을 어림할 때 빼는 값: 화면 좌우 24 + 카드 안쪽 왼쪽 11, 오른쪽 16(390 폭에서 이름 줄 315) */
const ROW_INSET = 24 * 2 + 11 + 16;

export function ClosedCard({ tone, top, peerName, peerLoginId, amount, under, bars, pill, foot, faces }: Props) {
  const label = [top, peerName, peerLoginId, amount, under, pill.text, foot].filter(Boolean).join(', ');
  // 금액은 원래 크기 폭(숨긴 글로 잼)만큼 자리를 잡는다. 단 이름 알약 자리는 남긴다. 아이디는 남은 자리에서 「…」 로 줄고,
  // 그래도 모자라면(좁은 화면에 긴 금액) 잰 폭으로 글자 크기만 줄인다(웹도 같음, 자르지 않음).
  // 재기 전 첫 화면: 알약 옆에 들어갈 것 같으면(짧은 금액) 바로 원래 크기로 그리고, 넘칠 것 같으면(긴 금액) 잴 때까지 감춘다(알약 위에 크게 그렸다 줄어들지 않게)
  const windowWidth = useWindowDimensions().width;
  const [rowWidth, setRowWidth] = useState(0);
  const [natural, setNatural] = useState({ text: '', width: 0 });
  const measured = rowWidth > 0 && natural.text === amount && natural.width > 0;
  const room = (measured ? rowWidth : windowWidth - ROW_INSET) - size.namePillWidth - spacing.s;
  const { scale, hidden: hideUntilMeasured } = amountFit(amount, measured ? natural.width : null, room, typography.amount.fontSize);
  const fitted = scale < 1 ? { fontSize: typography.amount.fontSize * scale, letterSpacing: typography.amount.letterSpacing * scale } : null;
  const onRow = (event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width);
  const onNatural = (event: LayoutChangeEvent) => {
    const width = Math.ceil(event.nativeEvent.layout.width);
    setNatural((prev) => (prev.text === amount && prev.width === width ? prev : { text: amount, width }));
  };
  const bigStyle = [styles.big, tone === 'quiet' && styles.bigQuiet];
  return (
    <View style={[styles.root, styles[tone]]} accessible accessibilityLabel={label}>
      <Text style={[styles.period, tone === 'lend' ? styles.periodLend : tone === 'repay' ? styles.periodRepay : styles.periodQuiet]}>{top}</Text>
      <View style={styles.row} onLayout={onRow}>
        {amount ? (
          <View style={styles.measure} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <View style={styles.measureRoom}>
              <Text style={[bigStyle, styles.measureText]} onLayout={onNatural}>
                {amount}
              </Text>
            </View>
          </View>
        ) : null}
        {/* 폭이 모자라면 아이디가 줄어 「…」 로 비킨다. 금액은 자르지 않는다 */}
        <View style={styles.who}>
          <View style={styles.namePill}>
            {peerName ? <Avatar name={callName(peerName)} size="md" /> : null}
            <Text style={styles.name} numberOfLines={1}>
              {peerName ?? ''}
            </Text>
          </View>
          {peerLoginId ? (
            <Text style={styles.loginId} numberOfLines={1}>
              {peerLoginId}
            </Text>
          ) : null}
        </View>
        <View style={styles.amountBox}>
          {amount ? (
            <Text style={[bigStyle, fitted, hideUntilMeasured && styles.hidden]}>
              {amount}
            </Text>
          ) : null}
          <Text style={[styles.doneText, tone === 'lend' ? styles.doneLend : tone === 'repay' ? styles.doneRepay : styles.doneQuiet]}>{under}</Text>
        </View>
      </View>
      {bars ? (
        <View style={styles.bars}>
          <InstallmentBar bars={bars.bars} notes={bars.notes} />
        </View>
      ) : null}
      <View style={[styles.foot, !bars && styles.footQuiet]}>
        <View style={[styles.pill, pill.tone === 'done' ? styles.pillDone : styles.pillQuiet]}>
          <Text style={[styles.pillText, pill.tone === 'done' ? styles.pillTextDone : styles.pillTextQuiet]}>{pill.text}</Text>
        </View>
        {faces && faces.length > 0 ? (
          <View style={styles.faces}>
            {faces.map((name, index) => (
              <View key={`${name}-${index}`} style={[styles.face, index > 0 && styles.faceNext]}>
                <Text style={styles.faceText}>{initialOf(callName(name))}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {foot ? <Text style={styles.footText}>{foot}</Text> : null}
      </View>
    </View>
  );
}
