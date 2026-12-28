// Sheet(알림창) 모양, 12.15 결 .dlg(흰 326 r26, 머리 11 Bold, 제목 Jua 21, 본문 14, 주 버튼 286x50 r15), 주인 진성민
// 고개 내민 수달(otter): 12.20 F6a a3 카드 위끝 357, 수달 255~375(124x120, 가운데), 제목 위끝 399(카드에서 42)

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  dim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout.dialogX,
    // 위아래로 덮개가 조금 보이게 두고, 카드는 그 안에서만 커진다
    paddingVertical: spacing.gutter,
  },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.dim },
  card: {
    width: '100%',
    maxWidth: size.dialog,
    maxHeight: '100%',
    borderRadius: radius.dialog,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  /** 수달이 있으면 수달과 카드가 함께 화면에 들어가게 카드가 줄어든다(내용은 카드 안에서 스크롤) */
  cardOtter: { flexShrink: 1 },
  otter: {
    width: size.otterDialog,
    flexShrink: 0,
    alignItems: 'center',
    marginBottom: -size.otterDialogOverlap,
    zIndex: 1,
  },
  scroll: { flexGrow: 0 },
  content: {
    paddingTop: spacing.gutter + 2,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.s,
    alignItems: 'stretch',
  },
  /** 수달이 카드 윗선에 걸친 만큼 제목을 내린다(카드 위끝에서 제목까지 42 = 36 + 제목 위 6) */
  contentOtter: { paddingTop: spacing.dialog + spacing.xs },
  /** 버튼이 하나일 때 아래 16(12.22 F5d a3 2444:679 등). 글자 버튼이 있으면 그 누르는 높이(44)에 빈 곳이 있어 8 그대로 */
  contentSingle: { paddingBottom: spacing.lg },
  tag: { ...typography.meta, color: colors.dueText, textAlign: 'center' },
  title: { ...typography.bubble, marginTop: spacing.sm, color: colors.ink, textAlign: 'center' },
  body: { ...typography.body, marginTop: spacing.m, color: colors.muted, textAlign: 'center' },
  primary: {
    height: size.buttonDialog,
    marginTop: spacing.lg + 2,
    borderRadius: radius.btnSm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.ctaSm,
  },
  primaryDanger: {
    backgroundColor: colors.danger,
    backgroundImage: linearGradient([colors.danger, colors.danger]),
    boxShadow: shadow.ctaSmDanger,
  },
  primaryPressed: { transform: [{ translateY: 2 }] },
  /** 보조 버튼이 처리 중일 때 주 버튼은 잠기고 흐려진다 */
  primaryOff: { opacity: 0.4 },
  primaryLabel: { ...typography.buttonAlert, color: colors.surface },
  secondary: { minHeight: size.touch, marginTop: spacing.xs, alignItems: 'center', justifyContent: 'center' },
  secondaryPressed: { opacity: 0.6 },
  /** 주 버튼 처리 중에는 보조 버튼도 잠기고 흐려진다 */
  secondaryOff: { opacity: 0.4 },
  secondaryLabel: { ...typography.buttonAlert, color: colors.muted },
  secondaryDanger: { color: colors.danger },
});
