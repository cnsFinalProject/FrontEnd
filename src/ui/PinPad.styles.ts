// PinPad 모양, 12.10 F1d 하단 고정 숫자판 1681:120, F1i 1649:1120, 보내는 중 조각 1649:1288. 주인 진성민
// 판 390 폭 전체, 좌우 24. 키 108x58 r16 흰 입체(가로 사이 9, 세로 사이 10), 숫자 Do Hyeon 30, 「재배열」「지우기」 15 Bold.
// 위 안내와 키 사이 12, 키와 아래 안내 사이 14. 위 18 아래 34 를 20 + 안전 영역으로 맞췄다(F10g 안내 없는 판 위아래 20).
// 잠김: 키 묶음 35% + 가운데 어두운 알약(F1i 보내는 중).

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, opacity, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  panel: {
    paddingTop: spacing.xl,
    paddingHorizontal: layout.screenX,
    backgroundColor: gradients.pinPanel[1],
    backgroundImage: linearGradient(gradients.pinPanel),
    boxShadow: shadow.pinPanel,
  },
  hint: { ...typography.note, color: colors.mutedSoft, textAlign: 'center', marginBottom: spacing.md },
  bottomHint: { marginTop: spacing.base, marginBottom: 0 },
  padArea: { justifyContent: 'center' },
  // 웹에서 빠르게 누를 때 글자가 파랗게 골라지지 않게
  pad: { gap: spacing.m, userSelect: 'none' },
  padLocked: { opacity: opacity.locked },
  row: { flexDirection: 'row', gap: size.pinKeyGap },
  key: {
    flex: 1,
    height: size.pinKey,
    borderRadius: radius.btn,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.pinKey,
  },
  keyPressed: { boxShadow: shadow.pinKeyPressed, transform: [{ translateY: 2 }] },
  digit: { ...typography.pinKey, color: colors.ink },
  keyLabel: { ...typography.toastTitle, color: colors.muted },
  // 알약은 보기만 한다(아래 잠긴 키로 눌림이 가지 않게 막을 필요도 없다)
  lockLayer: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingVertical: spacing.s,
    paddingLeft: spacing.base,
    paddingRight: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.dark,
    boxShadow: shadow.lockPill,
  },
  lockText: { ...typography.bodyStrong, color: colors.surface },
});
