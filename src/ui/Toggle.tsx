// 켜기 끄기 스위치, 12.10 F10a 「상환 알림」 1649:75. 주인 진성민
// 줄 글(「상환 알림」)은 쓰는 화면이 옆에 두므로, 읽기 도구가 읽을 이름(accessibilityLabel)은 꼭 받는다.
// 바꾼 값을 서버에 저장하는 동안에는 화면이 disabled 를 준다(두 번 눌러 엇갈린 값이 가지 않게).
// 켜짐 여부는 aria-checked 로 준다. accessibilityState 는 웹(react-native-web)에서 aria-checked 로 그려지지 않는다.
// 크기는 50x30(md) 또는 홈 「완납 포함」 34x20(sm, 12.10 F1f 1649:269)이고, 누르는 범위는 hitSlop 으로 손가락 크기(44)까지 넓힌다.

import { Pressable, View } from 'react-native';

import { styles } from './Toggle.styles';
import { size } from './theme';

type Props = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** 읽기 도구가 읽는 이름. 예: 「상환 알림」 */
  accessibilityLabel: string;
  disabled?: boolean;
  /** md = 50x30(기본, F10a), sm = 34x20(홈 「완납 포함」) */
  size?: 'md' | 'sm';
};

const slopOf = (height: number) => {
  const slop = (size.touch - height) / 2;
  return { top: slop, bottom: slop, left: slop, right: slop };
};
const HIT_SLOP = { md: slopOf(size.toggleHeight), sm: slopOf(size.toggleSmHeight) };

export function Toggle({ value, onValueChange, accessibilityLabel, disabled, size: kind = 'md' }: Props) {
  const off = Boolean(disabled);
  const sm = kind === 'sm';
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      disabled={off}
      hitSlop={HIT_SLOP[kind]}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      aria-checked={value}
      aria-disabled={off}
      style={[
        styles.track,
        sm && styles.trackSm,
        value ? styles.trackOn : sm ? styles.trackOffSm : styles.trackOff,
        off && styles.disabled,
      ]}
    >
      <View style={sm ? styles.knobSm : styles.knob} />
    </Pressable>
  );
}
