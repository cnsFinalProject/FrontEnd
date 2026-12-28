// 홈 주 버튼 「+ 가족한테 돈 빌리기」 → 상대 연결(F2a). 12.10 F1f 1649:333, F1e 1681:834. 주인 탁유진
// 노란 상자 안 글자만 「가족 → 친구 → 지인」으로 돌아가며 위로 밀려 바뀐다(12.28 결정, docs/frontend.md 「홈(F1e, F1f) 기준」). 박자는 useWordRoll.
// 읽기 도구에는 늘 「가족한테 돈 빌리기」 하나로 읽힌다(단어가 바뀔 때마다 읽지 않게).
// 두 번 눌러 연결 화면이 두 번 열리지 않게 누름은 화면의 useNavigateOnce 로 막는다.

import { Animated, Pressable, Text, View } from 'react-native';

import { size } from '@/ui/theme';

import PlusIcon from '../../../../../assets/icons/icon-plus.svg';
import { styles } from './BorrowButton.styles';
import { useWordRoll } from './useWordRoll';

type Props = { onPress: () => void; reduceMotion: boolean };

export const BORROW_LABEL = '가족한테 돈 빌리기';

/** 돌아가는 단어, 이 순서대로. 상자 폭이 정해져 있어 두 글자만 */
export const BORROW_WORDS = ['가족', '친구', '지인'];

const COUNT = BORROW_WORDS.length;

export function BorrowButton({ onPress, reduceMotion }: Props) {
  const position = useWordRoll(COUNT, reduceMotion);
  const translateY = position.interpolate({ inputRange: [0, COUNT], outputRange: [0, -COUNT * size.familyHeight] });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={BORROW_LABEL}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
    >
      <PlusIcon width={styles.icon.width} height={styles.icon.height} />
      <View style={styles.word} aria-hidden>
        <View style={styles.wordClip}>
          <Animated.View style={{ transform: [{ translateY }] }}>
            {[...BORROW_WORDS, BORROW_WORDS[0]].map((word, index) => (
              <View key={index} style={styles.wordLine}>
                {/* 상자 크기가 정해져 있어 큰 글자 설정에서도 잘리지 않게 글자는 키우지 않는다 */}
                <Text style={styles.wordText} maxFontSizeMultiplier={1} numberOfLines={1}>
                  {word}
                </Text>
              </View>
            ))}
          </Animated.View>
        </View>
      </View>
      <Text style={styles.label}>한테 돈 빌리기</Text>
    </Pressable>
  );
}
