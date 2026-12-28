// F5cBorrowerDetail 모양, 12.19 F5c 2243:1558: 머리 말풍선, 판 좌우 12, 판 아래 18 「상환 알림 설정은 내 정보에서 ›」 Bold 14 #5B6150 가운데(2243:2244),
// 도우미 줄 아래 「기억한 답 ›」도 같은 글자 링크(타일 아래 18, 피그마에 없음).
// 아래 고정 영역은 parts/BorrowerFooter. s2 아래 「도우미 켜기」 + 「다음에 할게요」(2243:1665).

import { StyleSheet } from 'react-native';

import { colors, layout, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  content: { paddingHorizontal: layout.plateX, paddingTop: spacing.base },
  link: { alignSelf: 'center', paddingVertical: spacing.md, marginTop: spacing.sm },
  linkText: { ...typography.bodyStrong, color: colors.muted },
  footer: { gap: spacing.xs },
  // 「다음에 할게요」 Bold 14 #5B6150, 밑줄 없음(2243:2310)
  later: { minHeight: size.touch, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  laterPressed: { opacity: 0.6 },
  laterText: { ...typography.bodyStrong, color: colors.muted },
});
