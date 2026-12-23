// NoticeChip 모양, 12.20 F8b 2342:162(F8d 2349:222 같음): 흰 타일 342x76 r20(약속 상세 타일 면), 안쪽 왼쪽 16,
// 앱 아이콘 40 r12 올리브 그라데이션 + 「바로」 Jua 15 흰 글 → 12 → 「바로바로」 Bold 12 #5B6150 와 오른쪽 시각 Medium 12 #8A8F7C,
// 아래 6 → 알림 글 Bold 15 #101B38.

import { StyleSheet } from 'react-native';

import { colors, fonts, gradients, linearGradient, radius, size, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  icon: {
    width: size.docIcon,
    height: size.docIcon,
    borderRadius: radius.md,
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: { ...typography.avatarSend, color: colors.surface },
  texts: { flex: 1, gap: spacing.xs },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s },
  app: { ...typography.label, color: colors.muted },
  time: { ...typography.label, fontFamily: fonts.medium, color: colors.mutedSoft },
  text: { ...typography.ledgerName, color: colors.ink },
});
