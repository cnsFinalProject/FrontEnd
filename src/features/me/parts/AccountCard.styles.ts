// AccountCard 모양, 12.10 F10b 계좌 카드(342x136, 안쪽 위 22 왼쪽 20), 은행 Bold 16, 번호 Black 30(피그마 32),
// 명의 Regular 14 #5B6150. 흰 타일(s1 r20)과 고른 금색 카드(s2 r22, #FFFDF4→#FBF3D8, 테두리 2 #E8B21C, 두께 6 #D9BE62). 주인 탁유진

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { paddingTop: spacing.xl + 2, paddingHorizontal: spacing.xl, paddingBottom: spacing.xl - 1, gap: spacing.s },
  tile: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  picked: {
    borderRadius: radius.cardLg,
    borderWidth: borderWidth.selected,
    borderColor: colors.due,
    backgroundColor: colors.dueBg,
    backgroundImage: linearGradient(gradients.face),
    boxShadow: shadow.pickedAccount,
  },
  pressed: { opacity: 0.8 },
  bank: { ...typography.value, color: colors.ink },
  number: { ...typography.amountCard, color: colors.ink, fontVariant: ['tabular-nums'] },
  holder: { ...typography.body, color: colors.muted },
});
