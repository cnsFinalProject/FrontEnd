// F4nPdfViewer 모양, 피그마 F4n s4 2027:134(✕ 원, 파일 이름 Bold 16, 둘째 줄 12.5, 회색 바탕, 아래 고정 버튼 350x58), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  bar: {
    minHeight: layout.header,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingHorizontal: layout.appBarX,
    paddingVertical: spacing.sm,
    borderBottomWidth: borderWidth.hairline,
    borderBottomColor: colors.lineChip,
  },
  close: {
    width: size.roundButton,
    height: size.roundButton,
    borderRadius: radius.cardLg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.round),
    boxShadow: shadow.round,
  },
  pressed: { transform: [{ translateY: 2 }] },
  titles: { flex: 1 },
  title: { ...typography.value, color: colors.muted },
  sub: { ...typography.count, color: colors.muted },
  paper: { flex: 1, backgroundColor: colors.soft },
  notice: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: layout.screenX },
  noticeText: { ...typography.calendarNone, color: colors.muted, textAlign: 'center' },
  footer: { gap: spacing.md, paddingTop: spacing.base, paddingHorizontal: layout.bottomButtonX, backgroundColor: colors.surface },
  lock: { ...typography.note, color: colors.muted, textAlign: 'center' },
});
