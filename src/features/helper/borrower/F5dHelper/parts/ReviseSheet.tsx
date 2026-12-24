// 「도우미에게 다시 부탁하기」 창: 아래에서 올라와 부탁할 말 한 칸(200자)을 받는다. 피그마에 없어 새로 지음(총괄 결정, 기존 부품만). 주인 탁유진
// 보내면 창을 닫고 새 실행이 시작된다(API-AI-08). 적은 글은 이 창 안에만 있고 저장하지 않는다.

import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HELPER_TEXT_MAX } from '@/domain/helper';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { spacing } from '@/ui/theme';

import { LinkButton } from './HelperTiles';
import { styles } from './ReviseSheet.styles';

type Props = { visible: boolean; onSend: (text: string) => void; onClose: () => void };

export function ReviseSheet({ visible, onSend, onClose }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {visible ? <ReviseForm onSend={onSend} onClose={onClose} /> : null}
    </Modal>
  );
}

/** 열 때마다 빈 칸에서 시작한다 */
function ReviseForm({ onSend, onClose }: Omit<Props, 'visible'>) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const value = text.trim();
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'web' ? undefined : 'padding'} accessibilityViewIsModal>
      <Pressable style={styles.cover} onPress={onClose} accessibilityRole="button" accessibilityLabel="창 닫기" />
      <ScrollView style={styles.sheet} contentContainerStyle={[styles.content, { paddingBottom: spacing.gutter + insets.bottom }]} keyboardShouldPersistTaps="handled" bounces={false}>
        <Text style={styles.title} accessibilityRole="header">
          도우미에게 다시 부탁하기
        </Text>
        <Field label="부탁할 말" value={text} onChangeText={setText} multiline maxLength={HELPER_TEXT_MAX} showCount placeholder="예: 2-1회차를 5만원으로 해 줘" />
        <View>
          <Button label="다시 부탁하기" onPress={() => onSend(value)} faded={value === ''} />
          <LinkButton label="닫기" onPress={onClose} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
