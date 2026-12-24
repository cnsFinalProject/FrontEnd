// F9Inbox 모양, 피그마 F9a s1 2355:10(390 폭, 상태바 44 아래 기준):
// 머리줄 56(뒤로 원 44 왼쪽 16, 제목 Jua 21, 오른쪽 「모두 읽음」 Bold 13 끝에서 16) 고정, 그 아래 스크롤.
// 말풍선 228x98(왼쪽 12, 위 14, 모서리 18/18/6/18, 첫 줄 Bold 13 올리브, 5 아래 큰 글 Jua 21 / 27.3)과 수달 칸 140x135(오른쪽 18, 말풍선과 8 겹침, parts/HeadOtter).
// 수달 칸 아래 15 는 판이 덮는다. 판(좌우 12, 위 226) 안: 칸 전환 48 → 14 → 칩 34 → 22 → 묶음 제목 Bold 13(타일보다 6 안쪽) → 10 → 타일 r20 → 22 → 다음 묶음.
// 흰 가림판은 하단 탭 판 위 60 부터(피그마 706).

import { StyleSheet } from 'react-native';

import { keepAll } from '@/ui/textWrap';
import { bubbleCorners, colors, fadeToWhite, gradients, layout, linearGradient, opacity, radius, shadow, size, spacing, typography } from '@/ui/theme';

/** 판 안쪽 12 에서 묶음 제목(왼쪽 18)까지 */
const TEXT_INSET = 6;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  appBar: { minHeight: layout.header, flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingHorizontal: layout.appBarX },
  title: { ...typography.title, flex: 1, color: colors.ink, marginLeft: spacing.xxs },
  readAll: { minHeight: size.touch, justifyContent: 'center' },
  readAllOff: { opacity: opacity.faded },
  readAllText: { ...typography.notice, color: colors.action },
  pressed: { opacity: 0.6 },
  scroll: { flex: 1 },

  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingLeft: layout.plateX, paddingRight: 18, paddingTop: spacing.sm },
  bubble: {
    width: 228,
    flexShrink: 1,
    minHeight: 98,
    marginTop: spacing.s,
    marginRight: -spacing.s,
    marginBottom: spacing.base,
    paddingTop: 13,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    gap: 5,
    ...bubbleCorners,
    borderBottomLeftRadius: bubbleCorners.borderBottomRightRadius,
    borderBottomRightRadius: bubbleCorners.borderBottomLeftRadius,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
  },
  lead: { ...typography.notice, ...keepAll, color: colors.action },
  line: { ...typography.bubble, ...keepAll, color: colors.ink },
  plate: { marginHorizontal: layout.plateX, zIndex: 1 },

  chips: { marginTop: spacing.base },
  none: { ...typography.homeSub, color: colors.ink, marginTop: 18, marginLeft: TEXT_INSET },
  section: { marginTop: 21 },
  // 칩이 없는 칸(받을 약속)은 칸 전환에서 18 아래(피그마 F9b 2357:629)
  sectionNoChips: { marginTop: 17 },
  sectionTitle: { ...typography.notice, color: colors.muted, marginLeft: TEXT_INSET, marginBottom: 9 },
  tile: { borderRadius: radius.card, backgroundColor: colors.surface, backgroundImage: linearGradient(gradients.tile), boxShadow: shadow.tileHome },
  divider: { marginHorizontal: 18 },
  empty: { marginTop: 22 },
  emptyNoChips: { marginTop: spacing.base },
  wait: { minHeight: 100, marginTop: 22, alignItems: 'center', justifyContent: 'center' },
  waitText: { ...typography.homeSub, color: colors.muted, textAlign: 'center' },
  more: { minHeight: size.touch, marginTop: spacing.md, alignItems: 'center', justifyContent: 'center' },
  cover: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundImage: fadeToWhite },
});
