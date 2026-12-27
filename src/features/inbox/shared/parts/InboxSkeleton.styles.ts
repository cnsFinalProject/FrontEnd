// InboxSkeleton 모양, 피그마 F9a a1 2353:563: 말풍선 205x98 안 회색 줄 84x12, 120x18, 150x18(사이 12, 8), 판 안 220x26 r8, 342x416 r22. 모두 #ECEBE3

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, spacing } from '@/ui/theme';

const empty = { backgroundColor: colors.sunken, borderRadius: radius.sm };

export const styles = StyleSheet.create({
  bubble: { width: 205, gap: spacing.s, paddingTop: spacing.lg },
  lead: { ...empty, width: 84, height: 12, borderRadius: radius.pill, marginBottom: spacing.xs },
  line: { ...empty, width: 120, height: 18, borderRadius: radius.pill },
  lineLong: { width: 150 },
  title: { ...empty, width: 220, maxWidth: '80%', height: 26, marginLeft: spacing.xs, boxShadow: shadow.barInset },
  list: { ...empty, height: 416, borderRadius: radius.cardLg, boxShadow: shadow.barInset },
});
