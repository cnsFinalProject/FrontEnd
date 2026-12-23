// BigDateTile 모양, 12.20 F8b 2342:355: 흰 타일 342 r20, 위 18 제목 Bold 16 → 큰 글 Black 38 가운데(위끝 56) → 표 줄 44 들(위끝 120)

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingTop: 18, paddingBottom: spacing.s },
  title: { ...typography.value, color: colors.ink },
  date: { ...typography.amountSend, color: colors.ink, textAlign: 'center', marginTop: spacing.base, fontVariant: ['tabular-nums'] },
  sentence: { ...typography.headline, color: colors.ink, textAlign: 'center', marginTop: spacing.xl },
  rows: { marginTop: spacing.base },
});
