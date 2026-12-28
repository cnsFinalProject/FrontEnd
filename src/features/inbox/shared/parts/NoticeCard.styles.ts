// NoticeCard 모양, 12-28 고른 시안 A(피그마 12.20 F9a 2355:55 의 줄을 카드로): 카드 r20, 위 13, 왼쪽 16, 아래 14.
// 색과 두께는 홈의 받을 돈, 갚을 돈 타일(lendTile, repayTile)과 흰 타일(tileHome). 새 색 없음.
// 첫 줄(오른쪽 18): 점 8, 알약 22(흰 바탕, 테두리 1.5, 좌우 9, Bold 12), 분류 Bold 12, 시각 Medium 12 는 오른쪽 끝. 좁으면 시각이 다음 줄로 내려간다.
// 7 아래: 제목 15(안 읽음 Bold, 읽음 Medium) → 3 → 설명 Regular 13 / 19. 「›」는 오른쪽 40 칸 가운데라 첫 줄과 겹치지 않는다. 서버 글이라 줄이지 않고 줄을 바꾼다.

import { StyleSheet } from 'react-native';

import { keepAll } from '@/ui/textWrap';
import { borderWidth, colors, gradients, linearGradient, radius, shadow, spacing, statusPill, typography } from '@/ui/theme';

/** 피그마 테두리는 안쪽이라 알약 안 여백에서 뺀다 */
const PILL_X = 9 - borderWidth.pill;

export const styles = StyleSheet.create({
  root: { borderRadius: radius.card, paddingTop: 13, paddingLeft: spacing.lg, paddingBottom: spacing.base },
  receive: { backgroundColor: colors.lendBg, backgroundImage: linearGradient(gradients.lend), boxShadow: shadow.lendTile },
  repay: { backgroundColor: colors.repayBg, backgroundImage: linearGradient(gradients.repay), boxShadow: shadow.repayTile },
  account: { backgroundColor: colors.surface, backgroundImage: linearGradient(gradients.tile), boxShadow: shadow.tileHome },
  pressed: { transform: [{ translateY: 2 }] },

  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s, rowGap: spacing.xs, marginRight: 18, marginBottom: 7 },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.action },
  pill: { minHeight: 22, borderRadius: radius.pill, borderWidth: borderWidth.pill, paddingHorizontal: PILL_X, justifyContent: 'center', backgroundColor: colors.surface },
  pillText: { ...typography.label },
  receivePill: { borderColor: statusPill.lender.repaying.line },
  receiveText: { color: statusPill.lender.repaying.frontText },
  repayPill: { borderColor: statusPill.borrower.repaying.line },
  repayText: { color: statusPill.borrower.repaying.frontText },
  accountPill: { borderColor: colors.line },
  accountText: { color: colors.action },
  category: { ...typography.label, color: colors.muted },
  time: { ...typography.noteSm, color: colors.muted, marginLeft: 'auto' },

  row: { flexDirection: 'row', alignItems: 'center' },
  // 좁은 화면이나 큰 글자에서 글이 「›」 밑으로 들어가지 않게(minWidth 0)
  texts: { flex: 1, minWidth: 0 },
  title: { ...typography.ledgerName, ...keepAll, color: colors.ink },
  titleRead: { fontFamily: typography.calendarNote.fontFamily },
  body: { ...typography.noteRegular, ...keepAll, color: colors.muted, marginTop: 3 },
  side: { width: 40, alignItems: 'center' },
  chevron: { ...typography.chevronRow, color: colors.mutedSoft },
});
