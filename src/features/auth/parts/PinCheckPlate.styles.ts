// PinCheckPlate 모양, 12.10 F1i s2(1649:1077), 「보내는 중」 조각(1649:1288), F10g s1 펼친 모습(1681:633), 주인 탁유진
// 금색 카드 안 점 + 틀린 횟수, 카드 아래 가운데 「PIN을 잊었어요」(Bold 15 올리브, 밑줄 없음, F10d 링크와 같음).

import { StyleSheet } from 'react-native';

import { colors, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  sendingSub: { ...typography.homeSub, color: colors.muted, textAlign: 'center' },
  link: { alignSelf: 'center', minHeight: size.touch, justifyContent: 'center', paddingHorizontal: spacing.s },
  linkPressed: { opacity: 0.6 },
  linkOff: { opacity: 0.4 },
  linkText: { ...typography.cardTitle, color: colors.action, textAlign: 'center' },
});
