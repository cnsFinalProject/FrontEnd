// 알림창: 머리 「확인」/「예외」 + 제목 + 본문 + 주 버튼 + 보조 글자 버튼. 캐릭터 없음(12.10 결정), 주인 진성민
// 화면마다 .dialogs.tsx 에 문구와 버튼만 쓰고 모양은 이 부품 하나로(structure.md 5-3).
// 덮개를 누르거나 안드로이드 뒤로 버튼을 누르면 onClose.

import type { ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';

import { styles } from './Sheet.styles';
import { colors } from './theme';

export type SheetTone = 'confirm' | 'warn' | 'done';

export type SheetAction = { label: string; onPress: () => void };

type Props = {
  visible: boolean;
  title: string;
  body: string | ReactNode;
  /** 머리 글: confirm 「확인」, warn 「예외」, done 은 머리 글 없음. 기본 confirm */
  tone?: SheetTone;
  primary: SheetAction & { danger?: boolean; busy?: boolean };
  secondary?: SheetAction;
  tertiary?: SheetAction;
  onClose: () => void;
};

const TAG: Record<SheetTone, string | undefined> = { confirm: '확인', warn: '예외', done: undefined };

export function Sheet({ visible, title, body, tone = 'confirm', primary, secondary, tertiary, onClose }: Props) {
  const tag = TAG[tone];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.dim}>
        {/* 덮개와 카드를 형제로 두어 카드 안을 눌러도 닫히지 않고, 카드 안 버튼을 읽기 도구가 하나씩 읽는다 */}
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="알림창 닫기" />
        <View style={styles.card} accessibilityViewIsModal accessibilityRole="alert">
          {tag && <Text style={styles.tag}>{tag}</Text>}
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {typeof body === 'string' ? <Text style={styles.body}>{body}</Text> : body}
          <Pressable
            onPress={primary.onPress}
            disabled={primary.busy}
            accessibilityRole="button"
            accessibilityLabel={primary.label}
            accessibilityState={{ disabled: Boolean(primary.busy), busy: Boolean(primary.busy) }}
            style={({ pressed }) => [
              styles.primary,
              primary.danger && styles.primaryDanger,
              pressed && !primary.busy && styles.primaryPressed,
            ]}
          >
            {primary.busy ? (
              <ActivityIndicator color={colors.surface} accessibilityLabel="처리 중" />
            ) : (
              <Text style={styles.primaryLabel}>{primary.label}</Text>
            )}
          </Pressable>
          {[secondary, tertiary].map(
            (action) =>
              action && (
                <Pressable
                  key={action.label}
                  onPress={action.onPress}
                  disabled={primary.busy}
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  style={({ pressed }) => [styles.secondary, pressed && styles.secondaryPressed]}
                >
                  <Text style={styles.secondaryLabel}>{action.label}</Text>
                </Pressable>
              ),
          )}
        </View>
      </View>
    </Modal>
  );
}
