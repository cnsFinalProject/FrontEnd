// 역할 색: 보는 사람 기준 빌려줬으면 받을 돈(파랑), 빌렸으면 갚을 돈(살구). docs/structure.md 8-2절, 주인 진성민
// 방향 색은 요약 타일, 상태 알약, 금액 타일, 홈 약속 카드 배경, 상환 캘린더 점과 약속 타일(12.23 결정)에만 쓴다(디자인 규칙 6). 화면 전체를 칠하지 않는다.

import type { Role } from '@/types';

import { colors, gradients, shadow } from './theme';

export const roleColors = {
  /** text = 「받을 돈」 글자, tile = 타일 면 그라데, shadow = 돈 타일 두께, dot = 캘린더 날짜 아래 점. 모양 파일(styles.ts)은 같은 토큰을 직접 쓴다 */
  lender: { text: colors.lend, tile: gradients.lend, shadow: shadow.lendTile, dot: colors.lendDot },
  borrower: { text: colors.repay, tile: gradients.repay, shadow: shadow.repayTile, dot: colors.repayDot },
} satisfies Record<Role, unknown>;
