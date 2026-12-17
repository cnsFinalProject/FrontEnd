// PIN 점 6개 + (선택) 틀린 횟수 막대, 12.10 F1d s1, F1i s2, F10g. 주인 진성민
// 점은 화면 카드 안에, 숫자판(PinPad)은 화면 맨 아래에 따로 있어서 둘을 나눴다. 같은 usePinInput 의 filled 를 받는다.
// 읽기 도구는 진행 막대로 「6자리 중 4자리 눌렀어요」를 읽는다. 값은 aria-value* 로 준다(accessibilityValue 는 웹에서 그려지지 않는다).
// 점과 막대를 담는 노랑 카드나 흰 타일은 쓰는 화면이 준다(F1d 노랑 카드, F10g 한 번 더 흰 타일).

import { Text, View } from 'react-native';

import { styles } from './PinDots.styles';
import { PIN_LENGTH } from './pinInput';

type Props = {
  /** 찬 점 개수(usePinInput 의 filled) */
  filled: number;
  /** 자리 수. 기본 6 */
  length?: number;
  /** 주면 점 아래 나눔 줄 + 틀린 횟수 막대 + 「틀린 횟수 0/5, 5번 틀리면 잠겨요」(F1i, F10g s1). 값은 서버가 준다(Me.pinFailedCount) */
  tries?: { used: number; max: number };
};

export function PinDots({ filled, length = PIN_LENGTH, tries }: Props) {
  const count = Math.min(Math.max(filled, 0), length);
  return (
    <View style={styles.root}>
      <View
        style={styles.dots}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="PIN 입력"
        aria-valuemin={0}
        aria-valuemax={length}
        aria-valuenow={count}
        aria-valuetext={`${length}자리 중 ${count}자리 눌렀어요`}
      >
        {Array.from({ length }, (_, index) => (
          <View key={index} style={[styles.dot, index < count ? styles.dotOn : styles.dotOff]} />
        ))}
      </View>
      {tries ? <Tries used={tries.used} max={tries.max} /> : null}
    </View>
  );
}

function Tries({ used, max }: { used: number; max: number }) {
  const count = Math.min(Math.max(used, 0), max);
  return (
    <>
      <View style={styles.divider} />
      <View style={styles.bar} aria-hidden>
        {Array.from({ length: max }, (_, index) => (
          <View key={index} style={[styles.cell, index < count ? styles.cellOn : styles.cellOff]} />
        ))}
      </View>
      <Text style={[styles.triesText, count > 0 && styles.triesTextWarn]}>
        {`틀린 횟수 ${count}/${max}, ${max}번 틀리면 잠겨요`}
      </Text>
    </>
  );
}
