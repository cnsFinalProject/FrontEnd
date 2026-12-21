// PinCheckPlate 모양, 12.10 F1i s2(1649:1077), 「보내는 중」 조각(1649:1288), F10g s1 펼친 모습(1681:633), 주인 탁유진
// 금색 카드 안 점 + 틀린 횟수, 카드 아래 가운데 「PIN을 잊었어요」(Bold 15 올리브, 밑줄 없음, F10d 링크와 같음).
// 갚기 s3(12.20 F6a 2308:311): 보내는 돈 카드 → 14 → 점 카드 → 16 → 흰 알약 「PIN을 잊었어요」 133x40(r 999, 흰→#F4F4EE,
// 숫자판 키와 같은 그림자 inset 0 2 #FFFFFF + 0 4 #C9CDB4 + 0 8 14 @0.1, Bold 14 #101B38, 좌우 20).

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  sendingSub: { ...typography.homeSub, color: colors.muted, textAlign: 'center' },
  link: { alignSelf: 'center', minHeight: size.touch, justifyContent: 'center', paddingHorizontal: spacing.s },
  linkPressed: { opacity: 0.6 },
  linkOff: { opacity: 0.4 },
  linkText: { ...typography.cardTitle, color: colors.action, textAlign: 'center' },
  pinCardAfterTop: { marginTop: spacing.base },
  pill: {
    alignSelf: 'center',
    height: size.forgotPill,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.pinKey,
  },
  pillPressed: { transform: [{ translateY: 2 }], boxShadow: shadow.pinKeyPressed },
  pillText: { ...typography.chip, color: colors.ink, textAlign: 'center' },
});
