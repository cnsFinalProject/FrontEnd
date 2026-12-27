// 아래에서 올라오는 창: 덮개, 위만 둥근 흰 판, 키보드 위로 올리기, 길면 안에서 스크롤. 주인 탁유진
// 「도우미에게 다시 부탁하기」(F5d), 보낼 말과 다른 안(7j)이 같이 쓴다. 덮개, 안드로이드 뒤로, 웹 Esc 는 모두 onClose.
// 안쪽은 열 때마다 새로 그린다(적던 글과 고르던 것이 남지 않는다).

import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/ui/theme';

import { styles } from './BottomSheet.styles';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** 위 가운데 손잡이(7j s2, s6) */
  grab?: boolean;
  children: ReactNode;
};

export function BottomSheet({ visible, onClose, grab = false, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {visible ? (
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'web' ? undefined : 'padding'} accessibilityViewIsModal>
          <Pressable style={styles.cover} onPress={onClose} accessibilityRole="button" accessibilityLabel="창 닫기" />
          <ScrollView style={styles.sheet} contentContainerStyle={{ paddingBottom: spacing.gutter + insets.bottom }} keyboardShouldPersistTaps="handled" bounces={false}>
            {grab ? <View style={styles.grab} /> : null}
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : null}
    </Modal>
  );
}
