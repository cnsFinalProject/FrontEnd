// F1d PIN 판 둘(1 새 PIN, 2 한 번 더), 피그마 1208 F1d 새 판 1681:80, 1681:107, 1681:540, 주인 탁유진
// 지금 차례 판은 금색 카드(큰 줄 + 점 6개), 아직 아닌 판은 흐린 흰 타일, 끝난 판은 머리줄만(초록 체크 + 「새 PIN 정했어요」).
// 새 PIN 판에는 「이런 번호는 쓸 수 없어요」 예시 칩 3개(111, 123, 0412, 빨간 줄)와 「PIN은 송금하고 갚을 때 써요」.
// 나중에 F1j PIN 재설정, F10g PIN 바꾸기도 같은 판을 쓸 수 있다.

import { Text, View } from 'react-native';

import { PIN_BAD_EXAMPLES } from '@/domain/pinRules';
import { PinDots } from '@/ui/PinDots';
import { StepCard } from '@/ui/StepCard';

import { styles } from './SignupFinishParts.styles';

type Props = {
  /** first = 새 PIN 차례, again = 한 번 더 차례 */
  turn: 'first' | 'again';
  /** 지금 차례 판의 찬 점 개수 */
  filled: number;
};

export function NewPinPlate({ turn, filled }: Props) {
  if (turn === 'again') return <StepCard header={{ index: 1, title: '새 PIN 정했어요', done: true }}>{null}</StepCard>;
  return (
    <StepCard header={{ index: 1, title: '새 PIN' }}>
      <View style={styles.pinCard}>
        <Text style={styles.pinLead}>새 PIN 6자리를 정해 주세요</Text>
        <PinDots filled={filled} />
        <Text style={styles.badTitle}>이런 번호는 쓸 수 없어요</Text>
        <View style={styles.examples}>
          {PIN_BAD_EXAMPLES.map(({ sample, label }) => (
            <View key={sample} style={styles.example} accessible accessibilityLabel={`${label}, 예: ${sample.split('').join(' ')}`}>
              <View style={styles.exampleNumberWrap}>
                <Text style={styles.exampleNumber}>{sample}</Text>
                <View style={styles.strike} />
              </View>
              <Text style={styles.exampleLabel}>{label}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.pinHint}>PIN은 송금하고 갚을 때 써요</Text>
      </View>
    </StepCard>
  );
}

export function AgainPinPlate({ turn, filled }: Props) {
  return (
    <StepCard header={{ index: 2, title: '한 번 더' }}>
      {turn === 'again' ? (
        <View style={styles.pinCard}>
          <Text style={styles.pinLead}>한 번 더 눌러 주세요</Text>
          <PinDots filled={filled} />
        </View>
      ) : (
        <View style={styles.pinWait} aria-disabled>
          <Text style={styles.pinWaitText}>한 번 더 눌러 주세요</Text>
          <PinDots filled={0} />
        </View>
      )}
    </StepCard>
  );
}
