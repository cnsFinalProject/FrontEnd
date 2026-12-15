// RoundBackButton 모양, 12.15 결 .back, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size } from './theme';

export const styles = StyleSheet.create({
  root: {
    width: size.roundButton,
    height: size.roundButton,
    borderRadius: radius.cardLg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.round),
    boxShadow: shadow.round,
  },
  pressed: { transform: [{ translateY: 2 }] },
});
