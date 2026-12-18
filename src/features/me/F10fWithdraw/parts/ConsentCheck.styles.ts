// ConsentCheck 모양, 12.10 F10f 「필수 동의 줄」: 흰 줄 r16 + 테두리 1.5 #D5D8C8, 높이 49, 네모 24(r7 → 8, 테두리 2 #B5BBA0 → ringEmpty),
// 켜지면 올리브 면 + 흰 체크, 글 Bold 14. 주인 탁유진

import { StyleSheet } from 'react-native';

import { borderWidth, colors, radius, spacing, typography } from '@/ui/theme';

const BOX = 24;

export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: radius.btn,
    borderWidth: borderWidth.pill,
    borderColor: colors.lineChip,
    backgroundColor: colors.surface,
  },
  box: {
    width: BOX,
    height: BOX,
    borderRadius: radius.sm,
    borderWidth: borderWidth.selected,
    borderColor: colors.ringEmpty,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.action, borderColor: colors.action },
  text: { ...typography.bodyStrong, flex: 1, color: colors.ink },
});
