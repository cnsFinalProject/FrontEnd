// OptionTile 모양, 12.20 F8b s2 2342:254: 흰 타일 342 r20(약속 상세 타일 면), 안쪽 왼쪽 18 위 16, 제목 Bold 16 #101B38 → 7 → 설명 Medium 13 / 19 #5B6150,
// 오른쪽 「›」 Bold 24 #4E5738(오른쪽 18). 흐림 0.4(opacity.faded). 「AI 도우미」 배지는 약속 상세 LinkTile 과 같은 모양(#FFF1C2 Bold 12 #5B6150).

import { StyleSheet } from 'react-native';

import { colors, fonts, opacity, radius, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  faded: { opacity: opacity.faded },
  pressed: { transform: [{ translateY: 1 }] },
  texts: { flex: 1, gap: spacing.sm },
  // 좁은 화면에서는 배지가 제목 아래 줄로 내려가 제목이 한 줄로 남는다(LinkTile 과 같게)
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s, rowGap: spacing.xxs },
  title: { ...typography.value, color: colors.ink },
  mark: { borderRadius: radius.md, backgroundColor: colors.noticeBg, paddingHorizontal: 9, paddingVertical: spacing.xxs },
  markText: { ...typography.label, color: colors.muted },
  desc: { ...typography.note, lineHeight: 19, color: colors.muted },
  chevron: { ...typography.amountNext, fontFamily: fonts.bold, color: colors.action },
});
