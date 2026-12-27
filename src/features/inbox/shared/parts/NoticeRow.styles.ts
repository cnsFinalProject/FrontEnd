// NoticeRow 모양, 피그마 F9a 2355:55(줄 342x99, 설명 두 줄이면 118):
// 점 8 (12, 21), 글은 왼쪽 28 오른쪽 40: 위 14 → 알약 22(좌우 8, Bold 12) + 8 + 시각 Medium 12 → 8 → 제목 Bold 15 → 3 → 설명 Regular 13 / 19 → 15.
// 「›」 Medium 22 는 오른쪽 끝에서 17, 세로 가운데. 제목과 설명은 서버 글이라 줄이지 않고 줄을 바꾼다.

import { StyleSheet } from 'react-native';

import { keepAll } from '@/ui/textWrap';
import { borderWidth, colors, radius, spacing, typography } from '@/ui/theme';

/** 피그마 시각 글자색 #8A8F7C 는 mutedSoft */
export const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', paddingTop: spacing.base, paddingBottom: 15, paddingLeft: 28 },
  pressed: { opacity: 0.7 },
  dot: { position: 'absolute', left: spacing.md, top: 21, width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.action },
  // 좁은 화면이나 큰 글자에서 글이 「›」 밑으로 들어가지 않게(minWidth 0)
  texts: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s, rowGap: spacing.xs, marginBottom: spacing.s },
  pill: { minHeight: 22, borderRadius: radius.pill, paddingHorizontal: spacing.s, justifyContent: 'center' },
  pillText: { ...typography.label },
  receive: { backgroundColor: colors.lendBg },
  receiveText: { color: colors.lend },
  repay: { backgroundColor: colors.repayBg },
  repayText: { color: colors.repay },
  change: { backgroundColor: colors.soft },
  changeText: { color: colors.labelStrong },
  todo: { backgroundColor: colors.badgeQuiet },
  todoText: { color: colors.muted },
  helper: { backgroundColor: colors.surface, borderWidth: borderWidth.pill, borderColor: colors.line, paddingHorizontal: spacing.s - borderWidth.pill },
  helperText: { color: colors.action },
  time: { ...typography.noteSm, color: colors.mutedSoft },
  title: { ...typography.ledgerName, ...keepAll, color: colors.ink },
  body: { ...typography.noteRegular, ...keepAll, color: colors.muted, marginTop: 3 },
  side: { width: 40, alignItems: 'center' },
  chevron: { ...typography.chevronRow, color: colors.mutedSoft },
});
