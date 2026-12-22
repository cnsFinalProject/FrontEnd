// SendSummary 모양, 12.20 F6a s2 보낼 돈 타일 2308:265(342x405 r20 흰 타일), 주인 탁유진
// 위 18 「보낼 돈」 Bold 16 → 19 → 금액 Black 38 가운데 → 「30,000원」 → 12 → 「회차 금액은 한 번에 보내요」 올리브 → 14 → 표 줄 40 넷(줄 사이 점선)
// → 8 → 파인 줄 318x60(타일 안 좌우 12, 「갚은 뒤 남을 돈」 Bold 14 | 「10만원」 Black 22 + 「1번 남음」 Bold 13 #4A4F3E) → 아래 16.
// F6b(2316:190): 이름 아래 2 띄워 「다 갚으면 유나님과 약속이 끝나요」 Bold 13 #4A4F3E(글 상자 y1752, y1774, 줄 높이 21, 18 기준).

import { StyleSheet } from 'react-native';

import { colors, size, spacing, typography } from '@/ui/theme';

import { tileBase, TILE_X, wellBase } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingTop: spacing.lg + spacing.xxs },
  title: { ...typography.value, color: colors.ink },
  amountBox: { marginTop: spacing.base, marginBottom: spacing.base },
  // 파인 줄은 표 줄보다 넓다(타일 안 18 이 아니라 12): 바깥으로 6
  well: { ...wellBase, minHeight: size.wellLg, marginTop: spacing.s, marginHorizontal: spacing.md - TILE_X },
  wellText: { flexShrink: 1, gap: spacing.xxs },
  wellLabel: { ...typography.bodyStrong, color: colors.muted },
  wellSub: { ...typography.rowPill, color: colors.unit },
  after: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  afterAmount: { ...typography.amountMd, letterSpacing: -0.5, color: colors.ink, fontVariant: ['tabular-nums'] },
  afterCount: { ...typography.rowPill, color: colors.unit },
});
