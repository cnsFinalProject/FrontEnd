// S2RejectSheet 모양, 12.16 7m s2 1971:555(시트 390x609): 제목 Jua 25(x24, 손잡이 아래 14, 판까지 12), 판 366 안 위 14 아래 16 좌우 12,
// 칸 사이 12, 칸 안 14 16, 안내 Medium 13.5 위 14, 「거절 보내기」 위 18, 「돌아가기」 350x46 r14 위 12.

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  title: { ...typography.sheetTitleLg, color: colors.ink, marginTop: spacing.base, marginBottom: spacing.md, marginHorizontal: layout.screenX },
  plate: {
    marginHorizontal: layout.plateX,
    paddingTop: spacing.base,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[1],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
  },
  tile: { paddingVertical: spacing.base, paddingHorizontal: spacing.lg },
  buttons: { paddingHorizontal: layout.bottomButtonX, paddingTop: 18, gap: spacing.md },
  back: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    backgroundColor: gradients.softButton[1],
    backgroundImage: linearGradient(gradients.softButton),
    boxShadow: shadow.softButton,
  },
  backPressed: { boxShadow: shadow.softButtonPressed, transform: [{ translateY: 2 }] },
  backLabel: { ...typography.buttonAlert, color: colors.action },
});
