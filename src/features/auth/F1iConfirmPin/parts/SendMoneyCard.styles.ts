// SendMoneyCard 모양, 12.20 F6a s3 보내는 돈 카드 2308:334(342x157 r22, 흰→#FAFAF5, 두께 4 #CDD1B8), 주인 탁유진
// 피그마 실측(카드 @24,2346): 안쪽 위 18, 아래 18, 좌우 18(금액 x42, 나눔 줄 42~348, 알약 오른쪽 끝 348).
//   「2-2회차 갚기」 Bold 14 #6A705A(x44 라 금액보다 2 안쪽) → 3 → 「3만원」 Black 38 줄 46 왼쪽, 같은 줄 오른쪽 받는 사람 알약(금액과 가운데 맞춤)
//   → 12 → 나눔 줄 1 #EADFB8 → 13 → 칩 「내 주계좌」 → 금색 화살표 #B98C0E → 짙은 칩 「도윤님 주계좌」 가운데(사이 10).
// 받는 사람 알약(2308:337 101x41): 흰 + 테두리 1.5 #D9D2B0, r 999, 안쪽 위아래 5 왼쪽 6 오른쪽 14, 사이 8,
// 원 28 #E3E7D2 + Jua 15 #3F4730, 이름 Bold 15 #101B38.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  card: {
    paddingTop: spacing.lg + spacing.xxs,
    paddingBottom: spacing.lg + spacing.xxs,
    paddingHorizontal: spacing.lg + spacing.xxs,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tileHome,
  },
  label: { ...typography.chip, marginLeft: spacing.xxs, color: colors.stepMeta },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, marginTop: spacing.xxs + 1 },
  // 금액 칸은 받는 사람 알약 앞 남은 폭을 다 쓰고 금액을 왼쪽에 붙인다. 모자라면 FitText 가 글자만 줄인다(줄 바꿈, 말줄임 없음)
  amountBox: { flex: 1 },
  amount: { ...typography.amountSend, color: colors.ink, fontVariant: ['tabular-nums'] },
  // 알약은 이름 폭만큼 먼저 차지한다(이름이 아주 길 때만 말줄임)
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: spacing.s,
    paddingVertical: spacing.xs + 1,
    paddingLeft: spacing.sm,
    paddingRight: spacing.base,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: colors.sendPillLine,
    backgroundColor: colors.surface,
  },
  avatar: {
    width: size.avatarSend,
    height: size.avatarSend,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.chipOlive,
  },
  initial: { ...typography.avatarSend, color: colors.labelStrong },
  // Bold 15 / 18(회차 원장 이름과 같은 값)
  name: { ...typography.ledgerName, color: colors.ink, flexShrink: 1 },
  divider: { height: 1, marginTop: spacing.md, backgroundColor: colors.sendDivider },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: spacing.m, marginTop: spacing.md + 1 },
  arrow: { ...typography.bodyStrong, color: colors.dueDot },
});
