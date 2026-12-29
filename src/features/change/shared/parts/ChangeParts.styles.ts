// 갚는 중 변경(7a, 7b, 7c)이 같이 쓰는 조각의 모양, 주인 진성민(4.6.1). 판, 머리, 버튼 자리는 7m 조각(ReceivedParts, BundleParts)과 같은 값이다.

import { StyleSheet } from 'react-native';

import { colors, fonts, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  schedule: { gap: spacing.s },
  sum: { paddingVertical: 1 },

  // 가운데 수달 머리(7a s3, 7c s1)
  center: { alignItems: 'center', paddingTop: spacing.lg, paddingHorizontal: spacing.gutter, paddingBottom: spacing.gutter },
  centerTitle: { ...typography.headline, color: colors.ink, textAlign: 'center', marginTop: spacing.md },
  centerTitleLg: { ...typography.changedTitle },
  centerSub: { ...typography.body, color: colors.muted, textAlign: 'center', marginTop: spacing.sm },

  bubbleHead: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  tile: { paddingVertical: spacing.base, paddingHorizontal: spacing.lg },

  heading: { ...typography.display, letterSpacing: -0.2, color: colors.ink, paddingHorizontal: layout.screenX, paddingTop: spacing.section, paddingBottom: spacing.m },

  // 말 상자 「보낸 말」, 「도윤님이 남긴 이유」
  message: { paddingVertical: spacing.base, paddingHorizontal: spacing.lg, gap: spacing.s },
  messageHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  messageLabel: { ...typography.fieldLabel, color: colors.labelStrong, flexShrink: 1 },
  messageBox: { paddingVertical: spacing.base, paddingHorizontal: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.field, boxShadow: shadow.field },
  messageText: { ...typography.fieldText, color: colors.ink },
  reasonChip: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.field,
    boxShadow: shadow.field,
  },
  reasonText: { ...typography.fieldLabel, color: colors.labelStrong },

  // 새 차용증 요약(7a s4, 7b s3)
  paperHead: { marginBottom: 21 },
  signPlate: {
    marginHorizontal: layout.plateX,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.lg,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[1],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
  },
  paperRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 1, paddingTop: spacing.m, paddingBottom: spacing.lg, paddingHorizontal: spacing.base },
  chip: {
    width: size.iconChip,
    height: size.iconChip,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.iconChip),
    boxShadow: shadow.iconChip,
  },
  paperText: { flex: 1, minWidth: 0 },
  paperTitle: { ...typography.rowTitle, color: colors.ink },
  paperNo: { ...typography.ledgerName, color: colors.ink },
  paperOld: { ...typography.rowSub, color: colors.muted, marginTop: spacing.xs },
  under: { paddingTop: spacing.xs },
  below: { paddingTop: spacing.md },
  /** 도착 띠 자리 */
  notice: { paddingTop: spacing.md, paddingHorizontal: layout.plateX },
  /** 버튼 글을 한 줄에 맞출 자리(FitText) */
  fitLabel: { alignSelf: 'stretch', alignItems: 'center' },

  // 알림창 본문(7m 알림창과 같은 값)
  dialogBody: { marginTop: spacing.m },
  dialogLine: { ...typography.body, color: colors.muted, textAlign: 'center' },
  dialogStrong: { fontFamily: fonts.medium, color: colors.ink },
});
