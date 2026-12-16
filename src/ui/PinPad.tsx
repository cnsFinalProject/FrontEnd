// 하단 고정 숫자판(화면에 하나), 12.10 F1d s1, F1i, F10g. 주인 진성민
// 숫자 10개는 처음 그릴 때 섞고(「숫자 자리는 열 때마다 섞여요」), 「재배열」을 누르면 다시 섞는다. 「입력」 버튼은 없다:
// 6자리가 차면 usePinInput 이 바로 onComplete 를 부른다. 그 뒤 clear 전까지(input.done) 키를 잠가 눌려도 반응 없는 키가 없게 한다.
// 점은 PinDots 가 화면 카드 안에 그린다.
// lockedText 를 주면(F1i 보내는 중) 숫자판을 흐리게 잠그고 가운데에 어두운 알약을 띄운다.
// 판은 화면 폭 전체이고 아래 안전 영역(홈 막대)만큼 스스로 여백을 둔다. 누른 숫자는 읽기 도구 말고는 어디에도 남기지 않는다.

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LockMark } from './Marks';
import { styles } from './PinPad.styles';
import { shuffleDigits } from './pinInput';
import { colors, spacing } from './theme';
import type { PinInput } from './usePinInput';

export const PIN_PAD_TOP_HINT = '숫자 자리는 열 때마다 섞여요';

type Props = {
  /** usePinInput 이 돌려준 값 */
  input: Pick<PinInput, 'press' | 'erase' | 'done'>;
  /** 키를 누를 수 없게(흐리게) 한다. 글 없이 잠글 때 */
  disabled?: boolean;
  /** 잠근 까닭을 숫자판 가운데 어두운 알약으로. 예: 「보내는 동안 숫자판은 잠겨요」. 주면 disabled 와 같이 잠근다 */
  lockedText?: string;
  /** 위 회색 한 줄. 기본 「숫자 자리는 열 때마다 섞여요」, null 이면 없음(F10g) */
  topHint?: string | null;
  /** 아래 회색 한 줄. F1d 「6자리가 다 들어가면 바로 넘어가요」, F1i 「6자리를 다 누르면 바로 보내요」 */
  bottomHint?: string;
};

export function PinPad({ input, disabled, lockedText, topHint = PIN_PAD_TOP_HINT, bottomHint }: Props) {
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState(() => shuffleDigits());
  const locked = Boolean(disabled || lockedText || input.done);
  const rows = [order.slice(0, 3), order.slice(3, 6), order.slice(6, 9)];

  return (
    <View style={[styles.panel, { paddingBottom: spacing.xl + insets.bottom }]}>
      {topHint ? <Text style={styles.hint}>{topHint}</Text> : null}
      <View style={styles.padArea}>
        <View style={[styles.pad, locked && styles.padLocked]} aria-hidden={Boolean(lockedText)}>
          {rows.map((row) => (
            <View key={row.join('')} style={styles.row}>
              {row.map((digit) => (
                <DigitKey key={digit} digit={digit} locked={locked} onPress={input.press} />
              ))}
            </View>
          ))}
          <View style={styles.row}>
            <Key label="재배열" hint="숫자 자리를 다시 섞어요" locked={locked} onPress={() => setOrder(shuffleDigits())} />
            <DigitKey digit={order[9]} locked={locked} onPress={input.press} />
            <Key label="지우기" hint="마지막 숫자를 지워요" locked={locked} onPress={input.erase} />
          </View>
        </View>
        {lockedText ? (
          <View style={styles.lockLayer}>
            <View style={styles.lockPill} accessible accessibilityRole="text" accessibilityLabel={lockedText}>
              <LockMark size={spacing.lg} color={colors.lockIcon} />
              <Text style={styles.lockText}>{lockedText}</Text>
            </View>
          </View>
        ) : null}
      </View>
      {bottomHint ? <Text style={[styles.hint, styles.bottomHint]}>{bottomHint}</Text> : null}
    </View>
  );
}

function DigitKey({ digit, locked, onPress }: { digit: string; locked: boolean; onPress: (digit: string) => void }) {
  return (
    <Pressable
      onPress={() => onPress(digit)}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={digit}
      accessibilityState={{ disabled: locked }}
      style={({ pressed }) => [styles.key, pressed && !locked && styles.keyPressed]}
    >
      <Text style={styles.digit}>{digit}</Text>
    </Pressable>
  );
}

function Key({ label, hint, locked, onPress }: { label: string; hint: string; locked: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: locked }}
      style={({ pressed }) => [styles.key, pressed && !locked && styles.keyPressed]}
    >
      <Text style={styles.keyLabel}>{label}</Text>
    </Pressable>
  );
}
