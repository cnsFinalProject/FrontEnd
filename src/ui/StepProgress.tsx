// 진행바: 칸 수와 라벨은 흐름마다 넘겨받는다, 주인 진성민
// F2~F4 「1 연결 2 협상 3 서명 4 송금」, F7a 「1 고치기 2 확인 3 답 기다림 4 새 차용증」, F7b 3칸.
// 끝난 칸 올리브, 지금 칸 노랑, 남은 칸 회색. 칸 상태 계산은 stepStates.ts(테스트 있음).

import { Text, View } from 'react-native';

import { stepProgressLabel, stepProgressValue, stepStates } from './stepStates';
import { styles } from './StepProgress.styles';

type Props = {
  /** 칸 라벨. 번호는 붙여서 보여 준다(「연결」 → 「1 연결」) */
  steps: readonly string[];
  /** 지금 칸 번호, 0부터 */
  current: number;
};

export function StepProgress({ steps, current }: Props) {
  const states = stepStates(steps.length, current);
  return (
    <View
      style={styles.root}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={stepProgressLabel(steps, current)}
      accessibilityValue={stepProgressValue(steps.length, current)}
    >
      {steps.map((label, index) => {
        const state = states[index];
        return (
          <View key={`${index}-${label}`} style={styles.step}>
            <View style={[styles.bar, state === 'done' && styles.barDone, state === 'current' && styles.barCurrent]} />
            <Text style={[styles.label, state === 'current' && styles.labelCurrent]} numberOfLines={1}>
              {`${index + 1} ${label}`}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
