// 밑줄 없는 글 버튼(피그마 F9a b2 「전체 보기」 2353:375, Bold 14 올리브), 주인 탁유진(16번). 이어 읽기의 「다시 불러오기」도 같은 모양

import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, size, spacing, typography } from '@/ui/theme';

export function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.root, pressed && styles.pressed]}>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { minHeight: size.touch, paddingHorizontal: spacing.xl, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  label: { ...typography.bodyStrong, color: colors.action },
});
