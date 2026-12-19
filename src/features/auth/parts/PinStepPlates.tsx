// 새 PIN 판 둘(새 PIN, 한 번 더), 피그마 1208 F1d 새 판 1681:80, 1681:107, 1681:540, 주인 탁유진
// 지금 차례 판은 금색 카드(큰 줄 + 점 6개), 아직 아닌 판은 흐린 흰 타일, 끝난 판은 머리줄만(초록 체크 + 「새 PIN 정했어요」).
// 새 PIN 판에는 「이런 번호는 쓸 수 없어요」 예시 칩 3개(111, 123, 0412, 빨간 줄)와 아래 한 줄(hint).
// F1d(1 새 PIN, 2 한 번 더), F1j 새 PIN 설정(2, 3, 12.10 1681:184), F10g PIN 바꾸기(2, 3, 12.10 1681:438)가 같이 쓴다.
//   F1j, F10g 는 앞에 판(본인인증, 지금 PIN)이 하나 더 있어 번호가 2 부터다(first). 그 앞 판이 끝나기 전에는 둘 다 흐린 타일(wait).

import { Text, View } from 'react-native';

import { PIN_BAD_EXAMPLES } from '@/domain/pinRules';
import { PinDots } from '@/ui/PinDots';
import { StepCard } from '@/ui/StepCard';

import { styles } from './SignupFinishParts.styles';

/** F1d 새 PIN 판 아래 한 줄 */
export const PIN_USE_HINT = 'PIN은 송금하고 갚을 때 써요';

type Props = {
  /** wait = 앞 판이 아직(둘 다 흐림), first = 새 PIN 차례, again = 한 번 더 차례 */
  turn: 'wait' | 'first' | 'again';
  /** 지금 차례 판의 찬 점 개수 */
  filled: number;
  /** 새 PIN 판 번호. 기본 1(F1d), F1j 와 F10g 는 2. 한 번 더 판은 그다음 번호 */
  first?: number;
};

export function NewPinPlate({ turn, filled, first = 1, hint = PIN_USE_HINT }: Props & { hint?: string | null }) {
  if (turn === 'again') return <StepCard header={{ index: first, title: '새 PIN 정했어요', done: true }}>{null}</StepCard>;
  if (turn === 'wait') {
    return (
      <StepCard header={{ index: first, title: '새 PIN' }}>
        <View style={styles.pinWait} aria-disabled>
          <Text style={styles.pinWaitText}>새 PIN 6자리를 정해 주세요</Text>
          <PinDots filled={0} />
        </View>
      </StepCard>
    );
  }
  return (
    <StepCard header={{ index: first, title: '새 PIN' }}>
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
        {hint ? <Text style={styles.pinHint}>{hint}</Text> : null}
      </View>
    </StepCard>
  );
}

export function AgainPinPlate({ turn, filled, first = 1 }: Props) {
  return (
    <StepCard header={{ index: first + 1, title: '한 번 더' }}>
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
