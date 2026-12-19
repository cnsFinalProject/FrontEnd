// F2b 모양, 피그마 F2b 1258:25392(판 좌우 12, 파랑 「찾기」, 파랑 테두리 찾은 사람 줄, 도착 띠 종 칩), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, size, spacing, typography } from '@/ui/theme';

/** 찾은 사람 원 오른쪽 아래 작은 체크 원 */
const CHECK_DOT = 18;

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  message: { flex: 1, alignItems: 'stretch', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: layout.bottomButtonX },
  messageTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  messageText: { ...typography.body, color: colors.muted, textAlign: 'center' },

  // s1 칸 오른쪽: 지우기 X + 「찾기」. 누르는 자리는 44
  fieldRight: { flexDirection: 'row', alignItems: 'center', marginRight: -spacing.s },
  clear: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  clearMark: {
    width: size.avatarXs,
    height: size.avatarXs,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dotEmpty,
  },
  find: { minWidth: 60, minHeight: size.touch, alignItems: 'stretch', justifyContent: 'center' },
  findFace: {
    minHeight: size.avatarMd,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lend,
    backgroundImage: linearGradient(gradients.idChip),
  },
  findOff: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  findText: { ...typography.bodyStrong, color: colors.surface },

  // s1 찾은 사람. 큰 글자나 좁은 화면에서는 휴대폰이 아래 줄로 내려간다
  found: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.md,
    rowGap: spacing.s,
    marginBottom: spacing.xs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    borderRadius: radius.btn,
    borderWidth: borderWidth.selected,
    borderColor: colors.lend,
    backgroundColor: colors.surface,
  },
  foundAvatar: {
    width: size.avatarLg,
    height: size.avatarLg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lend,
    backgroundImage: linearGradient(gradients.idChip),
  },
  foundInitial: { ...typography.avatarLg, color: colors.surface },
  foundCheck: {
    position: 'absolute',
    right: -spacing.xs,
    bottom: -spacing.xxs,
    width: CHECK_DOT,
    height: CHECK_DOT,
    borderRadius: radius.pill,
    borderWidth: borderWidth.selected,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lend,
  },
  foundWho: { flexGrow: 1, flexShrink: 1, minWidth: 72 },
  foundName: { ...typography.value, color: colors.ink },
  foundId: { ...typography.caption, color: colors.muted },
  foundPhone: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  foundPhoneText: { ...typography.value, color: colors.lend },

  // s2 버튼 둘, s3 띠 종 칩
  waitActions: { gap: spacing.xs },
  bell: {
    width: size.checkCircle + 2,
    height: size.checkCircle + 2,
    borderRadius: radius.md - 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.nonFaceLine,
  },
});
