// F1a 시작 화면 모양, 피그마 1208 F1a 새 판 1648:34(390x844, 흰 배경)
// 로고 「바로바로」 Jua 44 #4E5738 가운데(y84), 「BaroBorrow」 Bold 올리브 회색, 악수하는 두 수달 344x280(y188),
// 「타인과 맺은 돈 약속, / 같이 챙겨요」 Jua 22 #101B38(y502, 533), 버튼 둘(y638, 712), 글자 줄(y802).
// 화면 높이가 달라도 버튼과 글자 줄은 아래에 붙고, 로고와 수달은 남는 자리 가운데에 둔다.
// 작은 화면(360x640, 320x568)에서는 수달을 남는 높이에 맞춰 줄인다(문구가 버튼 밑으로 들어가지 않게, PR #36 리뷰).

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

/** 피그마 「악수하는 두 수달 (휴대폰)」 폭 344 */
export const OTTER_WIDTH = 344;
/** 수달이 이보다 작아지면 알아보기 어렵다. 더 좁으면 가운데 영역이 넘치지 않게 잘린다(overflow hidden) */
export const OTTER_MIN_WIDTH = 120;
/** 그림 비율(높이 / 폭), src/ui/Otter.tsx handshake 704x576 */
const OTTER_HEIGHT_PER_WIDTH = 576 / 704;

/**
 * 가운데 영역 높이(heroHeight)와 문구 높이(copyHeight), 화면 폭에 맞는 수달 폭.
 * 아직 재지 못했으면(0) 피그마 폭 344
 */
export function fitOtterWidth(heroHeight: number, copyHeight: number, screenWidth: number): number {
  if (heroHeight <= 0) return OTTER_WIDTH;
  // 수달과 문구 사이 간격 하나, 문구와 버튼 사이 여유 하나
  const byHeight = (heroHeight - copyHeight - spacing.lg * 2) / OTTER_HEIGHT_PER_WIDTH;
  const byWidth = screenWidth - layout.bottomButtonX * 2;
  return Math.max(OTTER_MIN_WIDTH, Math.floor(Math.min(OTTER_WIDTH, byHeight, byWidth)));
}

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  brand: { alignItems: 'center', paddingTop: spacing.section + spacing.md },
  logo: { ...typography.logo, color: colors.action },
  logoSub: { ...typography.logoSub, fontSize: 12, lineHeight: 16, color: colors.muted, marginTop: spacing.xxs },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, overflow: 'hidden' },
  copy: { alignItems: 'center', gap: spacing.xxs },
  copyLine: { ...typography.display, color: colors.ink },
  actions: { paddingHorizontal: layout.bottomButtonX, paddingBottom: spacing.s, gap: spacing.base },
});
