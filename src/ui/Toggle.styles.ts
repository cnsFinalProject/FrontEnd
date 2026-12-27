// Toggle 모양, 12.10 F10a 스위치 켜짐 1649:75(50x30 r15, 올리브 그라데 + 안쪽 그림자, 흰 손잡이 24 안쪽 3).
// 꺼짐은 12.18 F10h s1 스위치 꺼짐 2188:3475(#CBCABC + 안쪽 그림자 2/3), 손잡이는 왼쪽(12.23 전에는 피그마에 없어 sunken 이었다). 꺼진 스위치(disabled)는 35% 흐림. 주인 진성민
// 작은 스위치(sm)는 12.10 F1f 홈 「완납 포함」 1649:269: 34x20 r10, 꺼짐 #CBCABC + 안쪽 그림자, 손잡이 16 안쪽 2. 켜짐은 피그마에 없어 md 와 같은 올리브.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, opacity, radius, shadow, size } from './theme';

const INSET = (size.toggleHeight - size.toggleKnob) / 2;
const INSET_SM = (size.toggleSmHeight - size.toggleSmKnob) / 2;

export const styles = StyleSheet.create({
  /** 누름 칸(크기와 음수 여백은 Toggle.tsx touchArea). 바닥은 가운데 */
  touch: { alignItems: 'center', justifyContent: 'center' },
  track: {
    width: size.toggleWidth,
    height: size.toggleHeight,
    borderRadius: radius.pill,
    padding: INSET,
    justifyContent: 'center',
  },
  trackOn: {
    alignItems: 'flex-end',
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.toggleOn,
  },
  trackOff: { alignItems: 'flex-start', backgroundColor: colors.toggleOffHome, boxShadow: shadow.toggleHome },
  trackSm: { width: size.toggleSmWidth, height: size.toggleSmHeight, padding: INSET_SM },
  trackOffSm: { alignItems: 'flex-start', backgroundColor: colors.toggleOffHome, boxShadow: shadow.toggleHome },
  disabled: { opacity: opacity.locked },
  knob: {
    width: size.toggleKnob,
    height: size.toggleKnob,
    borderRadius: size.toggleKnob / 2,
    backgroundColor: colors.surface,
    boxShadow: shadow.toggleKnob,
  },
  knobSm: {
    width: size.toggleSmKnob,
    height: size.toggleSmKnob,
    borderRadius: size.toggleSmKnob / 2,
    backgroundColor: colors.surface,
    boxShadow: shadow.toggleHomeKnob,
  },
});
