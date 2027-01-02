// F10cKakao 모양, 12.10 F10c 1649:411: 판 「지금 상태」 안 흰 타일(342x172 r20)에 칸 두 개(136x136, 위 18)와
// 가운데 고리 원 32(흰 면, 테두리 1.5 #C9CDB4, 두께 2). 칸: 원 44(내 아이디 올리브 그라데 + Jua 21 흰색, 카카오 #FEE500),
// 라벨 Regular 13 #5B6150, 값 Bold 16(비었으면 Bold 14 #8A8F7A). 판 아래 33 에 카카오 노랑 버튼 342x56 r16(Do Hyeon 20 #191600). 주인 탁유진

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  head: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  // 목업 모드 안내(F1h 「테스트 인증」 글과 같은 모양)
  testNote: { ...typography.notice, color: colors.dueText, paddingHorizontal: spacing.sm },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.lg + 2,
    paddingHorizontal: spacing.base,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  cell: { flex: 1, alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  avatar: {
    width: size.avatarLg,
    height: size.avatarLg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    marginBottom: spacing.md,
  },
  initial: { ...typography.title, color: colors.surface },
  kakaoCircle: {
    width: size.avatarLg,
    height: size.avatarLg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.kakao,
    marginBottom: spacing.md,
  },
  cellLabel: { ...typography.rowSub, color: colors.muted },
  cellValue: { ...typography.value, color: colors.ink },
  cellEmpty: { ...typography.bodyStrong, color: colors.mutedSoft },
  link: {
    width: 32,
    height: 32,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: borderWidth.pill,
    borderColor: colors.ringEmpty,
    backgroundColor: colors.surface,
    boxShadow: shadow.key,
  },
  bottom: { paddingHorizontal: layout.screenX, marginTop: spacing.section + 5 },
  kakaoButton: {
    minHeight: size.buttonHome,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
    borderRadius: radius.btn,
    backgroundColor: colors.kakao,
    boxShadow: shadow.kakaoButton,
  },
  kakaoPressed: { opacity: 0.85 },
  kakaoLabel: { ...typography.buttonWhiteLg, color: colors.kakaoText },
  message: { alignItems: 'center', gap: spacing.xs, paddingHorizontal: layout.screenX, paddingVertical: spacing.lg },
  messageText: { ...typography.bodyStrong, color: colors.ink, textAlign: 'center' },
});
