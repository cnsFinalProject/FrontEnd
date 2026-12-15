// Avatar 모양, 12.15 결 .av(그라데 #E8EBDA→#D3D8BE, Jua 글자 올리브), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, size, typography } from './theme';

export const styles = StyleSheet.create({
  root: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.avatar),
  },
  sm: { width: size.avatarSm, height: size.avatarSm },
  md: { width: size.avatarMd, height: size.avatarMd },
  lg: { width: size.avatarLg, height: size.avatarLg },
  textSm: { ...typography.avatarSm, color: colors.action },
  textMd: { ...typography.avatarMd, color: colors.action },
  textLg: { ...typography.avatarLg, color: colors.action },
});
