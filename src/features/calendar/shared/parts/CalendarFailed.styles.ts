// CalendarFailed 모양, 피그마 F5f e3 2301:505: 제목 129 아래 수달 191x186(아래 44 가 판 위에 겹쳐 판 앞) + 판 366 r28.
// 판 안: 62 → 제목 Jua 24 → 10 → 설명 Medium 15 → 28 → 버튼 342x56 r16 Do Hyeon 21 → 26.

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

const OTTER_OVERLAP = 44;

export const styles = StyleSheet.create({
  root: { marginTop: 129 },
  otter: { alignItems: 'center', marginBottom: -OTTER_OVERLAP, zIndex: 1 },
  plate: {
    marginHorizontal: layout.plateX,
    paddingTop: 62,
    paddingHorizontal: spacing.md,
    paddingBottom: 26,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[1],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.firstPlate,
  },
  title: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  sub: { ...typography.calendarNote, color: colors.muted, textAlign: 'center', marginTop: spacing.m - 2 },
  button: {
    minHeight: 56,
    marginTop: 26,
    borderRadius: radius.btn,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.ctaHome,
  },
  pressed: { transform: [{ translateY: 4 }], boxShadow: shadow.ctaHomePressed },
  /** 「이번 달로 돌아가기」(피그마에 없음). 버튼 그림자 아래로 띄우고, 글자 버튼 위아래 빈 곳만큼 판 아래 여백을 당긴다 */
  back: { marginTop: spacing.md, marginBottom: -spacing.xs },
  label: { ...typography.buttonHome, color: colors.surface },
});
