// F1eHomeEmpty 모양, 12.10 F1e 1681:810:
// 수달 191x186 가운데, 아래 44 가 판 위에 겹쳐 판 앞에 그린다. 판 366 r28 화면 좌우 12(그라데 #EEF1E1→#DDE2C9, shadow.firstPlate).
// 판 안: 제목 Jua 24 가운데 위 62, 설명 Noto Medium 14 #4A4F3E 위 10, 버튼 342x54 위 27 좌우 12, 아래 30.
// 수달 + 판 묶음은 머리줄과 하단 탭 사이 가운데(피그마도 가운데).

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

/** 수달 아래가 판 위에 겹치는 높이 (수달 246~432, 판 388) */
const OTTER_OVERLAP = 44;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { flexGrow: 1 },
  middle: { flex: 1, justifyContent: 'center', paddingVertical: spacing.gutter },
  otter: { marginBottom: -OTTER_OVERLAP, zIndex: 1 },
  plate: {
    marginHorizontal: layout.plateX,
    paddingTop: 62,
    paddingHorizontal: spacing.md,
    paddingBottom: 30,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[1],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.firstPlate,
  },
  title: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  sub: { ...typography.homeSub, color: colors.unit, textAlign: 'center', marginTop: spacing.m },
  button: { marginTop: 27 },
});
