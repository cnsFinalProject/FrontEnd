// 작은 배지 28 높이: 「영수증 ›」, 「보기 ›」, 「이번 차례」, 「예정」, 칩 「내 주계좌」, 주인 진성민(src/ui). 4.5.1 약속 상세에서 탁유진이 만듦
// 12.18 F5a 2204:93(soft, 누름), 2204:109(due), 2204:117(quiet), 2204:83(white). r14, 좌우 11, 글 Noto Bold 13, 두께 0 2 0.
// onPress 를 주면 누르는 배지(버튼), 없으면 글자만. 누르는 배지는 손가락 크기 44 를 hitSlop 으로 채운다.

import { Pressable, Text, View } from 'react-native';

import { styles } from './Badge.styles';

export type BadgeTone = 'soft' | 'due' | 'quiet' | 'white';

type Props = {
  label: string;
  /** soft 연한 올리브(누르는 배지), due 노랑(이번 차례, 확인 중), quiet 회색(예정, 번호), white 흰 칩. 기본 soft */
  tone?: BadgeTone;
  onPress?: () => void;
  /** 누르는 배지의 읽기 글. 없으면 label */
  accessibilityLabel?: string;
};

const HIT = { top: 8, bottom: 8, left: 4, right: 4 } as const;

export function Badge({ label, tone = 'soft', onPress, accessibilityLabel }: Props) {
  const box = [styles.root, styles[tone]];
  const text = <Text style={[styles.label, tone === 'due' ? styles.labelDue : tone === 'quiet' ? styles.labelQuiet : null]}>{label}</Text>;
  if (!onPress) return <View style={box}>{text}</View>;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={HIT}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [...box, pressed && styles.pressed]}
    >
      {text}
    </Pressable>
  );
}
