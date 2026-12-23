// SignaturePad(손서명칸) 모양, 피그마 F4c s2 1860:2153: 이름 줄 Bold 13 + 「다시 쓰기」 밑줄, 서명칸 높이 112, 안내 15 흐림, 바닥 선 1, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '../theme';

export const styles = StyleSheet.create({
  root: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.base },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: spacing.xl },
  label: { ...typography.notice, color: colors.labelStrong },
  again: { ...typography.notice, color: colors.muted, textDecorationLine: 'underline' },
  pad: { height: 112, marginTop: spacing.xs },
  placeholderBox: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  placeholder: { ...typography.toastTitle, fontFamily: typography.body.fontFamily, color: colors.placeholder, textAlign: 'center' },
  baseline: { height: 1, backgroundColor: colors.line },
});

/** 웹만: 손가락으로 그을 때 브라우저가 화면을 움직이거나 글을 고르지 않게(RN 스타일 타입에 없는 CSS 라 따로 둔다) */
export const webPadStyle = { touchAction: 'none', userSelect: 'none' } as object;
