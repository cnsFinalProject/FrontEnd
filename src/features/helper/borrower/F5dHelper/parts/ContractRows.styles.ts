// ContractRows 모양, 12.22 F5d s1 2444:114: 줄 72, 체크 원 22(x18) → 프로필 원 36(x50) → 이름 Bold 16, 날짜 Medium 13(x96) → 작은 알약 30 오른쪽.
// 고를 수 없는 줄은 40% 흐리게, 이유 한 줄 Bold 13 은 흐리지 않게 날짜와 같은 왼쪽 자리(b4 2444:1878).

import { StyleSheet } from 'react-native';

import { colors, opacity, size, spacing, typography } from '@/ui/theme';

const CHECK = 22;
const GAP = spacing.m;

export const styles = StyleSheet.create({
  list: { marginTop: spacing.s, marginBottom: -spacing.xs },
  plain: { marginVertical: -spacing.s },
  row: { minHeight: 72, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: GAP, paddingVertical: spacing.s },
  pressed: { opacity: 0.6 },
  off: { opacity: opacity.faded },
  texts: { flexGrow: 1, flexShrink: 1, flexBasis: 78, gap: spacing.xxs },
  name: { ...typography.value, lineHeight: 22, color: colors.ink },
  due: { ...typography.note, color: colors.muted },
  late: { color: colors.danger },
  reason: { ...typography.rowPill, color: colors.muted, paddingLeft: CHECK + size.avatarMd + GAP * 2, marginTop: -spacing.xxs, paddingBottom: spacing.md },
});
