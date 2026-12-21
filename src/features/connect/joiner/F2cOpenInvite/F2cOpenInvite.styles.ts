// F2c 모양, 피그마 F2c 1258:26035(판 좌우 12, 연파랑 카드, 파랑 원 52, 로그인 면 r20), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

/** 피그마 s1 보낸 사람 원 52 */
const SENDER_MARK = 52;

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  footer: { gap: spacing.xs },
  message: { flex: 1, alignItems: 'stretch', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: layout.bottomButtonX },
  messageTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  messageText: { ...typography.body, color: colors.muted, textAlign: 'center' },

  // s1 초대 카드
  invite: {
    gap: spacing.gutter,
    marginBottom: spacing.s,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.cardLg,
    backgroundColor: colors.lendBg,
    backgroundImage: linearGradient(gradients.nonFace),
    boxShadow: shadow.nonFaceCard,
  },
  inviteTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  inviteMark: {
    width: SENDER_MARK,
    height: SENDER_MARK,
    borderRadius: radius.pill,
    borderWidth: borderWidth.selected,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lend,
    backgroundImage: linearGradient(gradients.idChip),
    boxShadow: shadow.idChip,
  },
  inviteTitle: { ...typography.headline, flex: 1, color: colors.ink },
  inviteLock: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  inviteLockText: { ...typography.bodyStrong, flex: 1, color: colors.lend },

  // s1b 로그인
  loginLead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s },
  loginLeadText: { ...typography.bodyStrong, color: colors.lend },
  login: {
    gap: spacing.md,
    paddingTop: spacing.base,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.lendTop,
    backgroundImage: linearGradient(gradients.lend),
  },

  // s2 제목 줄. 큰 글자나 좁은 화면에서는 남은 시간이 아래 줄로 내려간다
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.s, rowGap: spacing.xs, paddingHorizontal: spacing.sm },
  title: { ...typography.display, flexGrow: 1, color: colors.ink },
  time: { ...typography.bodyStrong, color: colors.lend },
  timeValue: { ...typography.section, color: colors.ink, fontVariant: ['tabular-nums'] },

  // s3 띠 종 칩(F2b s3 과 같음)
  bell: {
    width: size.checkCircle + 2,
    height: size.checkCircle + 2,
    borderRadius: radius.md - 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.nonFaceLine,
  },
});
