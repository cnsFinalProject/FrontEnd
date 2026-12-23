// CompareTile 모양, 12.20 F8d 2349:260: 흰 타일 342 r20, 머리 줄 30(Bold 12 #5B6150, 「원래」 x120, 「알린 것」 x230),
// 줄 44(이름 Medium 13 #5B6150 x18, 값 Bold 14 #101B38, 화살표 Medium 14 #5B6150 x196), 줄 사이 점선. 원래 날짜만 #B8382A.
// 「그대로」는 Medium 14 #5B6150(값과 다른 글자, 피그마 mixed).

import { StyleSheet } from 'react-native';

import { colors, fonts, spacing, typography } from '@/ui/theme';

import { tileBase, TILE_X } from '../../../contract/shared/parts/tile.styles';

/** 칸 폭(390 화면의 342 타일 안, 왼쪽 18 기준): 이름 102, 원래 76, 화살표 34, 알린 것 94(남는 폭) */
const NAME_W = 102;
const BEFORE_W = 76;
const ARROW_W = 34;
const AFTER_MIN = 94;
/** 좁은 화면(360 폰, 웹 스크롤 막대)에서 이름 칸이 줄어들 수 있는 가장 작은 폭(「날짜」, 「금액」 두 글자) */
const NAME_MIN = 40;

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingTop: spacing.s, paddingBottom: spacing.s, paddingHorizontal: TILE_X },
  head: { minHeight: 30, flexDirection: 'row', alignItems: 'center' },
  headText: { ...typography.label, color: colors.muted },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  // 화면이 좁으면 이름 칸이 먼저 줄어든다(모든 줄이 같은 폭이라 칸이 맞음). 알린 것 칸은 줄지 않아 「10만원 그대로」가 한 줄로 남는다
  name: { ...typography.note, color: colors.muted, flexBasis: NAME_W, flexGrow: 0, flexShrink: 1, minWidth: NAME_MIN },
  before: { width: BEFORE_W, flexShrink: 0 },
  arrowBox: { width: ARROW_W, flexShrink: 0 },
  arrow: { ...typography.bodyStrong, fontFamily: fonts.medium, color: colors.muted, width: ARROW_W, flexShrink: 0 },
  after: { flexGrow: 1, flexShrink: 0, minWidth: AFTER_MIN },
  value: { ...typography.bodyStrong, color: colors.ink },
  late: { color: colors.danger },
  same: { fontFamily: fonts.medium, color: colors.muted },
});
