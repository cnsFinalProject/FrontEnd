// 한 줄 글을 칸 폭에 맞춰 줄여 그림(말줄임 없음), 주인 탁유진
// 약속 카드 큰 금액(PeerHeader 「13만원」), 문서 번호(LinkTile 「R-20270228-0002」)처럼 잘리거나 중간에서 끊기면 안 되는 글에 쓴다.
// 웹은 adjustsFontSizeToFit 이 없어 칸 폭과 글 폭을 onLayout 으로 재서 글자 크기와 자간을 줄인다(앱도 같은 방식, 줄 높이는 그대로).
// minFontSize 를 주면 그 아래로는 줄이지 않고, 그 크기로도 한 줄에 안 들어가면 wrapAfter 글자 바로 뒤에서만 줄을 바꾼다
// (문서 번호: 11 아래로 줄이지 않고 하이픈 뒤에서만 「R-20270228-」 / 「0002」). 주지 않으면 칸에 맞을 때까지 줄인다(큰 금액).
// 칸이 넉넉하면 원래 크기 한 줄 그대로라 390 폭 피그마 모양은 바뀌지 않는다. 배율과 나누기 계산은 ../fitScale.

import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { fitPlan, nextNatural, splitAfter } from '../fitScale';
import { styles } from './FitText.styles';

type Props = {
  children: string;
  style: StyleProp<TextStyle>;
  /** 칸 모양. 예: 오른쪽 맞춤 { flex: 1, justifyContent: 'flex-end' } */
  boxStyle?: StyleProp<ViewStyle>;
  /** 이 글자 크기 아래로는 줄이지 않는다. 없으면 칸에 맞을 때까지 줄인다 */
  minFontSize?: number;
  /** minFontSize 로도 한 줄에 안 들어가면 이 글자들 바로 뒤에서만 줄을 바꾼다. 예: '-' */
  wrapAfter?: string;
};

/** 배율만큼 글자 크기와 자간을 줄인 스타일. 1 이면 null */
function scaledFont(style: TextStyle | null | undefined, scale: number): TextStyle | null {
  if (!style || scale >= 1) return null;
  return {
    ...(style.fontSize != null ? { fontSize: style.fontSize * scale } : null),
    ...(style.letterSpacing != null ? { letterSpacing: style.letterSpacing * scale } : null),
  };
}

export function FitText({ children, style, boxStyle, minFontSize, wrapAfter }: Props) {
  // 칸 폭(room), 원래 크기로 그렸을 때 글 폭(measured, 글이 바뀌면 다시 잰다). 재기 전에는 원래 크기 한 줄로 그린다
  const [room, setRoom] = useState(0);
  const [measured, setMeasured] = useState({ text: '', width: 0 });
  const flat = StyleSheet.flatten(style);
  const natural = measured.text === children ? measured.width : 0;
  const parts = splitAfter(children, wrapAfter ?? '');
  const minScale = minFontSize != null && flat?.fontSize ? Math.min(1, minFontSize / flat.fontSize) : 0;
  const { scale, wrap } = fitPlan(natural, room, minScale, parts.length > 1);
  const textStyle = [style, styles.text, scaledFont(flat, scale)];
  const onBox = (event: LayoutChangeEvent) => setRoom(event.nativeEvent.layout.width);

  if (wrap) {
    // 가장 작은 크기로도 넘친다: 조각마다 줄지 않는 글로 두고 조각 사이에서만 줄을 바꾼다(조각 안, 숫자 중간은 끊지 않음)
    return (
      <View style={[styles.box, styles.wrap, boxStyle]} onLayout={onBox}>
        {parts.map((part, index) => (
          <Text key={`${index}-${part}`} style={textStyle}>
            {part}
          </Text>
        ))}
      </View>
    );
  }
  return (
    <View style={[styles.box, boxStyle]} onLayout={onBox}>
      <Text
        style={textStyle}
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width;
          setMeasured((prev) => {
            const next = nextNatural(prev.text === children ? prev.width : 0, width, scale);
            return prev.text === children && prev.width === next ? prev : { text: children, width: next };
          });
        }}
      >
        {children}
      </Text>
    </View>
  );
}
