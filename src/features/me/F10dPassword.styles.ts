// F10dPassword 모양, 12.10 F10d 1649:677: 머리 말풍선(수달 「노트북 + 비밀번호」), 판 두 개(F10b 와 같은 MePlate) 사이 16,
// 판 안 칸, 체크 줄, 가운데 「지금 비밀번호가 기억 안 나요」(Bold 15 올리브, 밑줄 없음), 판 아래 작은 안내.
// 머리는 말풍선 왼쪽, 수달 오른쪽(BubbleHeader otterSide). 주인 탁유진

import { StyleSheet } from 'react-native';

import { colors, layout, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  head: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  plates: { gap: spacing.lg },
  block: { gap: spacing.s },
  link: { alignSelf: 'center', minHeight: size.touch, justifyContent: 'center', paddingHorizontal: spacing.s },
  linkPressed: { opacity: 0.6 },
  linkText: { ...typography.cardTitle, color: colors.action, textAlign: 'center' },
  note: { ...typography.notice, color: colors.stepMeta, paddingHorizontal: spacing.xs },
});
