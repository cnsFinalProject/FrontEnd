// 홈 주 버튼 「+ 가족한테 돈 빌리기」 → 상대 연결(F2a). 12.10 F1f 1649:333, F1e 1681:834. 주인 탁유진
// 시안은 「가족 / 친구 / 동료」가 돌아가는 단어지만 앱은 「가족」으로 고정한다(docs/frontend.md 「홈(F1e, F1f) 기준」).
// 두 번 눌러 연결 화면이 두 번 열리지 않게 누름은 화면의 useNavigateOnce 로 막는다.

import { Pressable, Text, View } from 'react-native';

import PlusIcon from '../../../../../assets/icons/icon-plus.svg';
import { styles } from './BorrowButton.styles';

type Props = { onPress: () => void };

export const BORROW_LABEL = '가족한테 돈 빌리기';

export function BorrowButton({ onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={BORROW_LABEL}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
    >
      <PlusIcon width={styles.icon.width} height={styles.icon.height} />
      <View style={styles.word}>
        <Text style={styles.wordText}>가족</Text>
      </View>
      <Text style={styles.label}>한테 돈 빌리기</Text>
    </Pressable>
  );
}
