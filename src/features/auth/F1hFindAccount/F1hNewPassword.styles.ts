// F1h 이어서 새 비밀번호 모양, 피그마 1208 F1h 이어서 새 판 1649:819
// 아이디 타일 342x60(아이디, doy****, 오른쪽 「본인인증 완료」 칩), 「똑같아요」 초록 Bold 14,
// 노랑 안내 상자 「바꾸면 다른 기기에서는 로그아웃돼요」(#FFF6D8, 테두리 1.33 #E8C65A, r14, 점 #B98C0E, Bold 13 #6B4E00).

import { StyleSheet } from 'react-native';

import { borderWidth, colors, layout, radius, spacing, typography } from '@/ui/theme';

const DOT = 6;

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.lg },
  otterRow: { alignItems: 'center', marginBottom: -spacing.section },
  idTile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  idValue: { flex: 1 },
  confirmBlock: { gap: spacing.s },
  sameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  sameText: { ...typography.bodyStrong, color: colors.ok },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderColor: colors.dueBadgeLine,
    backgroundColor: colors.dueBadgeBg,
  },
  noticeDot: { width: DOT, height: DOT, borderRadius: radius.pill, backgroundColor: colors.dueDot },
  noticeText: { ...typography.notice, flexShrink: 1, color: colors.dueBadgeText },
});
