// F1a 시작 화면 모양, 피그마 1208 F1a 새 판 1648:34(390x844, 흰 배경)
// 로고 「바로바로」 Jua 44 #4E5738 가운데(y84), 「BaroBorrow」 Bold 올리브 회색, 악수하는 두 수달 344x280(y188),
// 「타인과 맺은 돈 약속, / 같이 챙겨요」 Jua 22 #101B38(y502, 533), 버튼 둘(y638, 712), 글자 줄(y802).
// 화면 높이가 달라도 버튼과 글자 줄은 아래에 붙고, 로고와 수달은 남는 자리 가운데에 둔다.

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

/** 피그마 「악수하는 두 수달 (휴대폰)」 폭 344 */
export const OTTER_WIDTH = 344;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  brand: { alignItems: 'center', paddingTop: spacing.section + spacing.md },
  logo: { ...typography.logo, color: colors.action },
  logoSub: { ...typography.logoSub, fontSize: 12, lineHeight: 16, color: colors.muted, marginTop: spacing.xxs },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  copy: { alignItems: 'center', gap: spacing.xxs },
  copyLine: { ...typography.display, color: colors.ink },
  actions: { paddingHorizontal: layout.bottomButtonX, paddingBottom: spacing.s, gap: spacing.base },
});
