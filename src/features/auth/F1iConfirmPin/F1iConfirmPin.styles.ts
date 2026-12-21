// F1i PIN 확인 모양, 12.10 F1i 1649:1031(390x1155, 아래 고정 숫자판), 주인 탁유진
// 머리 말풍선(수달 「노트북 + 비밀번호」), 판 1 보내기 전 확인(흰 타일: 보내는 돈, 받는 사람, 계좌 칩 둘), 판 2 PIN 6자리.
// 갚기 모양(12.20 F6a s3 2308:311): 큰 제목(x22, 「보내기 전 마지막 확인」 Bold 13 올리브 → 6 → 「PIN을 입력해 주세요」 Jua 24), 판 하나.

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

/**
 * 안전 영역을 뺀 높이가 이보다 낮으면 머리 말풍선을 빼서 PIN 점이 숫자판 위에 보이게 한다(F1d 와 같은 방법).
 * 웹 목업에서 잰 값: 다 펼친 모양의 점 아래 끝 + 여유 2 + 숫자판 높이 366(아래 안전 영역 제외).
 * 갚기 모양(stepPlate)은 큰 제목을 두고 보내는 돈 카드를 뺀다(12.20 F6a 844 판 a1~a4)
 */
export const COMPACT_HEIGHT = 900;
/**
 * 이보다도 낮으면 보내기 전 확인 판도 줄인다(「하린님께」와 금액 한 줄만).
 * 갚기 모양은 큰 제목도 빼고, 받는 사람과 금액을 위 제목에 올린다(「도윤님께 3만원」, pinCheck.ts confirmPinTitle)
 */
export const TIGHT_HEIGHT = 790;
/**
 * 이보다도 낮으면(360x640, 320x568 등) 보내기 전 확인 판을 빼고 받는 사람과 금액을 위 제목에 올리며, 숫자판 위아래 회색 글도 뺀다.
 * 점, 틀린 횟수, 「은행에 보내는 중이에요」가 숫자판에 가리지 않게 한다(PR #52 리뷰, 웹 목업에서 잰 값)
 */
export const SMALL_HEIGHT = 712;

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
