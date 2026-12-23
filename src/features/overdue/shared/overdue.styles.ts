// 연체 화면(F8b, F8d) 공통 모양, 12.20 F8b 2342:48, F8d 2349:49: 판 좌우 12, 판 사이 16, 아래 고정 영역 버튼 사이 10.
// 머리 글(말풍선 없는 구역) x22: 작은 줄 Bold 13 올리브 → 6 → 큰 제목 Jua 24(2342:213, 2342:214). 판 아래 안내 Medium 13 올리브 가운데.

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: layout.plateX, paddingTop: spacing.base },
  plates: { gap: spacing.lg },
  heading: { gap: spacing.sm, paddingHorizontal: spacing.m, marginBottom: spacing.lg },
  headingLead: { ...typography.rowPill, color: colors.action },
  headingTitle: { ...typography.headline, color: colors.ink },
  plateNote: { ...typography.noteLoose, color: colors.action, textAlign: 'center' },
  reason: { ...typography.rowPill, color: colors.muted, paddingHorizontal: spacing.md },
  footer: { gap: spacing.m },
  footerReason: { ...typography.rowPill, color: colors.muted, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: spacing.m },
  sideButton: { flex: 142 },
  mainButton: { flex: 198 },
  halfButton: { flex: 1 },
  link: { ...typography.bodyStrong, color: colors.action, textAlign: 'center', paddingVertical: spacing.md },
});
