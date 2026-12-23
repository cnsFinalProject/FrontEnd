// SafetyQuestionPlate 모양, 피그마 F4a 1848:1651(질문 번호 Bold 12, 질문 Jua 22, 답 줄 54, 고르기 원 22), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  head: { paddingHorizontal: spacing.xs, marginTop: -spacing.xs },
  number: { ...typography.label, color: colors.action },
  title: { ...typography.display, color: colors.ink },
  hint: { ...typography.note, color: colors.muted, paddingTop: spacing.xs },
  answer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.answerRow, paddingHorizontal: spacing.lg, paddingVertical: spacing.s },
  pressed: { opacity: 0.6 },
  ring: { width: size.answerRing, height: size.answerRing, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  ringOff: { boxShadow: shadow.ringEmpty },
  ringOn: { backgroundColor: colors.action },
  answerText: { ...typography.value, flex: 1, color: colors.ink },
  answerTextOn: { color: colors.action },
});
