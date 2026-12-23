// 끝난 약속 화면(F9c, F9d, F9e) 몸통 모양, 주인 탁유진(13번)
// 머리 말풍선(위 14) → 판(좌우 12, 판 사이 28, 피그마 F9c 226+577 → 831). 수달 칸 140x135 는 말풍선 오른쪽(편안한, 안경 수달).

import { StyleSheet } from 'react-native';

import { layout, spacing } from '@/ui/theme';

/** 머리 수달 칸: 만세 수달은 150x140 에 폭 155 로(F6a s4 와 같음), 편안한, 안경 수달은 140x135 */
export const HANDS_UP_CROP = { width: 150, height: 140, imageWidth: 155 } as const;
export const OTTER_140_CROP = { width: 140, height: 135, imageWidth: 140 } as const;

export const styles = StyleSheet.create({
  content: { paddingHorizontal: layout.plateX, paddingTop: spacing.base },
  plates: { gap: spacing.section },
  /** 판 안 마지막 안내 글(F9e)은 위 덩어리와 18(판 안 사이 12 + 6, 피그마 1347 → 1365) */
  note: { marginTop: spacing.sm },
  /** 문서 타일과 아래 PDF 버튼 사이 16(피그마 2362:188 끝 1689 → 버튼 1705) */
  block: { gap: spacing.lg },
});
