// ProfileCard 모양, 12.10 F10a 프로필 카드(366 r24, #FFFDF4→#FBF3D8, 테두리 1.5 #E8C65A, 두께 5 #D9BE62),
// 이름 원 62 #4E5738 + Jua 30 흰색(위 20 왼쪽 18), 이름 Jua 26, 아이디 Medium 14 #5B6150, 나눔 줄 위 98,
// 「주계좌」 Bold 13 #6A705A + 계좌 Bold 15.5 오른쪽 맞춤(위 116, 아래 18). 주인 탁유진

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    marginHorizontal: layout.plateX,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.lg + 2,
    paddingBottom: spacing.lg + 2,
    borderRadius: radius.cardLg + 2,
    borderWidth: borderWidth.pill,
    borderColor: colors.dueBadgeLine,
    backgroundColor: colors.dueBg,
    backgroundImage: linearGradient(gradients.face),
    boxShadow: shadow.profileCard,
  },
  center: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: spacing.m },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: {
    width: size.avatarXl,
    height: size.avatarXl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
  },
  initial: { ...typography.avatarXl, color: colors.surface },
  names: { flex: 1, minWidth: 0 },
  name: { ...typography.headlineLg, color: colors.ink },
  loginId: { ...typography.homeSub, color: colors.muted },
  divider: { height: 1, marginTop: spacing.lg, backgroundColor: colors.faceDivider },
  accountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.lg },
  accountLabel: { ...typography.notice, color: colors.stepMeta },
  accountValue: { ...typography.cardTitle, flexShrink: 1, textAlign: 'right', color: colors.ink },
  error: { ...typography.bodyStrong, color: colors.ink },
  retry: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: spacing.lg },
  retryLabel: { ...typography.link, color: colors.action, textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
});
