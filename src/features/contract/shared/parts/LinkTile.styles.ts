// LinkTile 모양, 12.18 F5a 2204:120: 흰 타일, 아이콘 원 40 #F3F4EC → 12 → 제목 Bold 15 + 설명 Medium 13 #5B6150 → 배지.
// 「AI 도우미」 표시 #FFF1C2 r12 Bold 12 #5B6150(12.19 F5c 2243:2210).

import { StyleSheet } from 'react-native';

import { colors, radius, size, spacing, typography } from '@/ui/theme';

import { tileBase } from './tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: size.docIcon,
    height: size.docIcon,
    borderRadius: radius.pill,
    backgroundColor: colors.badgeQuiet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: spacing.xxs },
  // 좁은 화면에서는 표시가 제목 아래 줄로 내려가 제목이 한 줄로 남는다
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.xxs },
  title: { ...typography.ledgerName, color: colors.ink },
  mark: { borderRadius: radius.md, backgroundColor: colors.noticeBg, paddingHorizontal: 9, paddingVertical: spacing.xxs },
  markText: { ...typography.label, color: colors.muted },
  line: { ...typography.note, color: colors.muted },
});

/**
 * 문서 번호를 줄여도 이 크기 아래로는 내리지 않는다: 앱의 가장 작은 본문 글자 11.
 * 근거: 디자인 규칙 원본 2.3 글자 표의 meta(Noto Medium/Bold 11, 「약속 2건」, 시각, 진행 단계 라벨)와
 * theme typography.meta, metaRegular(11, 「보기 ›」, 날짜). 10 인 barDate, barNote 는 막대 눈금 글이라 본문이 아니다
 */
export const CODE_MIN_FONT = typography.metaRegular.fontSize;
