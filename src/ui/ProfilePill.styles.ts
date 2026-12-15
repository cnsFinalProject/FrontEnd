// ProfilePill(사람 알약) 모양, 결 규칙 2절(108x42 흰 + 1.5 #CDD1B8 r21, 이름 원 32 + 이름 17 Bold), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.s },
  group: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.s },
  pill: {
    height: size.profilePill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingLeft: spacing.xs + 1,
    paddingRight: spacing.base,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    boxShadow: shadow.pillLine,
  },
  name: { ...typography.profileName, color: colors.ink },
  after: { ...typography.title, color: colors.ink },
});
