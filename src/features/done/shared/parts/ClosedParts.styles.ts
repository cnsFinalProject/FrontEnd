// 끝난 약속 화면 작은 조각 모양, 주인 탁유진(13번)
// 아래 고정 영역: 주 버튼 58 → 10 → 글자 버튼 40(Bold 14 #5B6150, 밑줄 없음, 피그마 F9c 2362:359, F9e 2370:1034, F5c 「다음에 할게요」와 같은 모양).
// PDF 버튼 둘(흰 버튼, 사이 12)과 만드는 중 한 줄(Medium 12.5 #5B6150 가운데, 버튼 아래 14, 피그마 F9c b1 2362:1012, F9e b4 2370:939).
// 기다림 타일(피그마 F9c b2 2362:1013): 흰 타일 가운데 수달 140x135 → 큰 글 Jua 19 → 작은 글 Medium 13 #5B6150. 작은 기다림 타일은 수달 없이 84 높이.
// 아래 안내(F9e 2370:392): Medium 12 lh20 #5B6150 가운데.
// 흰 PDF 버튼(F9c 2362:251): 52 높이 r16, 흰 버튼 면과 그림자, 글 Bold 15 ink. 문서 읽는 중, 읽지 못함 타일은 작은 기다림 타일(84)과 같은 면.

import { StyleSheet } from 'react-native';

import { colors, fonts, gradients, linearGradient, opacity, radius, shadow, size, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../contract/shared/parts/tile.styles';

/** 흰 PDF 버튼 높이(피그마 52, 공통 버튼 58 보다 낮다) */
const PDF_BUTTON_HEIGHT = 52;

export const styles = StyleSheet.create({
  footer: { gap: spacing.m },
  quiet: { minHeight: 40, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  quietPressed: { opacity: 0.6 },
  quietText: { ...typography.bodyStrong, color: colors.muted, textAlign: 'center' },
  quietInline: { alignSelf: 'center', marginTop: spacing.s },
  quietOlive: { color: colors.action },
  pdfButtons: { gap: spacing.md },
  pdfButton: {
    height: PDF_BUTTON_HEIGHT,
    borderRadius: radius.btn,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.whiteButtonLg,
  },
  pdfPressed: { boxShadow: shadow.whiteButton, transform: [{ translateY: 2 }] },
  pdfFaded: { opacity: opacity.faded },
  pdfLabel: { ...typography.buttonAlert, color: colors.ink, textAlign: 'center' },
  docLoading: { ...tileBase, minHeight: 84, alignItems: 'center', justifyContent: 'center' },
  docFailed: { ...tileBase, minHeight: 84, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  making: { ...typography.count, color: colors.muted, textAlign: 'center', marginTop: spacing.xs },
  waiting: { ...tileBase, alignItems: 'center', paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.xs },
  waitingSmall: { ...tileBase, minHeight: 84, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  waitingTitle: { fontFamily: fonts.jua, fontSize: 19, lineHeight: 24.7, color: colors.ink, textAlign: 'center' },
  waitingSub: { ...typography.note, color: colors.muted, textAlign: 'center' },
  empty: { ...tileBase, alignItems: 'center', paddingTop: spacing.section, paddingBottom: spacing.lg, gap: spacing.s },
  emptySub: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.muted, textAlign: 'center' },
  otter: { width: size.otterHand, height: 135, alignItems: 'center', overflow: 'hidden' },
  note: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 20, color: colors.muted, textAlign: 'center' },
  noteBody: { ...typography.note, color: colors.muted, textAlign: 'center' },
});
