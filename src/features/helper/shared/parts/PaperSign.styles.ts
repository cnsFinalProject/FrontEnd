// 새 차용증 서명 모양(7m 과 묶음 서명이 같이 씀), 12.16 7m s1 1971:53, 서명함 1971:197, s4 1971:722, s4b 1971:825, s4c 1971:937.
// 글자 버튼은 글자가 주 버튼 아래 16 에 오게 4 를 띄운다(누르는 자리 44 가운데에 글자).
// s4 첫 판은 안 위아래 16, 타일 사이 24. 「바뀐 일정」 Jua 22 는 판 아래 28, 다음 판까지 10. 안내는 Medium 13 줄 18.7, 판 아래 14.
// s4b 는 s4 아래 회색 띠 8 로 이어진다. 띠 아래 제목까지 31, 제목에서 판까지 11, 판 아래 버튼까지 17, 꺼진 버튼 아래 글 12.
// s4c 는 진행바 아래 제목까지 29, 판까지 12, 판 안 16 12, 「지금 할 것」 타일은 테두리 2 #4E5738.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  under: { paddingTop: spacing.xs },

  // s4
  // 수달 자리(117)가 보이는 그림보다 아래로 7 더 길다: 판까지 14 + 7
  paperHead: { marginBottom: 21 },
  signPlate: {
    marginHorizontal: layout.plateX,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.gutter,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[1],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
  },
  tilePlate: { gap: spacing.md },
  heading: { ...typography.display, letterSpacing: -0.2, color: colors.ink, paddingHorizontal: layout.screenX },
  changedHeading: { paddingTop: spacing.section, paddingBottom: spacing.m },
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
  note: { ...typography.note, color: colors.muted, textAlign: 'center', marginTop: spacing.base, paddingHorizontal: spacing.gutter },

  // s4b
  band: { height: spacing.s, marginTop: spacing.gutter, backgroundColor: colors.badgeQuiet },
  readHeading: { paddingTop: 31, paddingBottom: 11 },
  // 묶음 서명: 원문 한 장이 한 화면이라 띠 대신 「원문 1/2, 도윤님」. 진행바 아래 제목까지는 s4c 와 같다
  readLabel: { ...typography.bodyStrong, color: colors.labelStrong, paddingHorizontal: layout.screenX, paddingTop: spacing.dialog },
  pageHeading: { paddingTop: spacing.xs, paddingBottom: 11 },
  readPaper: { paddingHorizontal: layout.plateX },
  readButton: { paddingHorizontal: layout.bottomButtonX, paddingTop: 17, gap: spacing.md },
  caption: { ...typography.note, color: colors.muted, textAlign: 'center' },
  message: { gap: spacing.s, paddingHorizontal: layout.bottomButtonX, paddingVertical: spacing.xl },
  messageTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  messageSub: { ...typography.body, color: colors.muted, textAlign: 'center' },

  // s4c
  verifyHeading: { ...typography.bubble, color: colors.ink, paddingHorizontal: spacing.xl, paddingTop: spacing.dialog, paddingBottom: spacing.md },
  current: {
    borderRadius: radius.card,
    borderWidth: borderWidth.selected,
    borderColor: colors.action,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tileCurrent,
  },
  // 테두리 2 만큼 안쪽이 밀리지 않게
  currentInside: { margin: -borderWidth.selected },
  testNote: { ...typography.note, color: colors.muted, paddingHorizontal: spacing.sm },
});
