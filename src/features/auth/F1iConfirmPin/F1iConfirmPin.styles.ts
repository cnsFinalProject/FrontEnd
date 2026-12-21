// F1i PIN 확인 모양, 12.10 F1i 1649:1031(390x1155, 아래 고정 숫자판), 주인 탁유진
// 머리 말풍선(수달 「노트북 + 비밀번호」), 판 1 보내기 전 확인(흰 타일: 보내는 돈, 받는 사람, 계좌 칩 둘), 판 2 PIN 6자리.
// 갚기 모양(12.20 F6a s3 2308:311): 큰 제목(x22, 「보내기 전 마지막 확인」 Bold 13 올리브 → 6 → 「PIN을 입력해 주세요」 Jua 24), 판 하나.
// 높이별로 줄이는 기준(900, 790, 712)은 위 제목과 같이 시험하려고 domain/pinCheck.ts CONFIRM_PIN_HEIGHT 에 둔다.

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.md },
  heading: { gap: spacing.sm, paddingHorizontal: spacing.m, marginBottom: spacing.xs },
  headingLead: { ...typography.rowPill, color: colors.action },
  headingTitle: { ...typography.headline, color: colors.ink },
  tile: {
    gap: spacing.md,
    paddingVertical: spacing.base,
    paddingHorizontal: spacing.base,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.s },
  amountLabel: { ...typography.bodyStrong, color: colors.muted },
  amount: { ...typography.amountCard, color: colors.ink, fontVariant: ['tabular-nums'] },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  personName: { ...typography.profileName, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s },
  arrow: { ...typography.bodyStrong, color: colors.muted },
});
