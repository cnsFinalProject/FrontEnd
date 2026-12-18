// 카카오 노랑 버튼 「카카오로 로그인」, 주인 탁유진
// 피그마 1208 F1a 새 판 1648:34: 350x56 r16, #FEE500, 말풍선 아이콘과 글 #191600(Do Hyeon 21), 아래 두께 #D8C200.
// 공통 부품 Button 에는 카카오 색이 없어(F10c 도 화면 안에서 그림) auth 조각으로 둔다. F10c 와 합치면 src/ui 로 옮긴다(진성민과 상의).

import { ActivityIndicator, Pressable, Text } from 'react-native';

import { colors } from '@/ui/theme';

import KakaoMark from '../../../../assets/icons/icon-kakao.svg';
import { styles } from './KakaoLoginButton.styles';

type Props = {
  onPress: () => void;
  /** 카카오 창이 열려 있거나 로그인 중 */
  busy?: boolean;
  disabled?: boolean;
};

const LABEL = '카카오로 로그인';

export function KakaoLoginButton({ onPress, busy = false, disabled = false }: Props) {
  const locked = busy || disabled;
  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={LABEL}
      accessibilityState={{ disabled: locked, busy }}
      style={({ pressed }) => [styles.root, pressed && !locked && styles.pressed, disabled && !busy && styles.off]}
    >
      {busy ? (
        <ActivityIndicator color={colors.kakaoText} accessibilityLabel="카카오 로그인 중" />
      ) : (
        <>
          <KakaoMark width={20} height={20} />
          <Text style={styles.label}>{LABEL}</Text>
        </>
      )}
    </Pressable>
  );
}
