// DateBox, SearchBox 모양: 피그마 F9d 입력칸 2366:82, 2366:186, 2366:283. 흰 칸 51 높이 r14, 테두리 1.33 #CDD1B8,
// 안쪽 그림자(0,2 b3 #4E5738 10%), 글 Bold 16 ink, 자리 글 Regular 16 #8A8F7C, 안쪽 왼쪽 16. 틀리면 테두리 2 #B8382A(2366:283).
// 입력 중은 테두리를 올리브로 바꾼다(피그마에 없는 상태, 인증번호 칸 F1h 와 같은 방식). 주인 탁유진

import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { borderWidth, colors, fonts, radius, shadow, spacing, typography } from '@/ui/theme';

/** 입력칸 높이(피그마 51, 공통 입력칸 Field 46 과 다르다) */
const BOX_HEIGHT = 51;

export const styles = StyleSheet.create({
  box: {
    height: BOX_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    boxShadow: shadow.inputInset,
  },
  withRight: { paddingRight: spacing.s },
  focus: { borderColor: colors.action },
  error: { borderWidth: borderWidth.selected, borderColor: colors.danger },
  input: {
    ...typography.value,
    flex: 1,
    minWidth: 0,
    color: colors.ink,
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
  },
  placeholderFont: { fontFamily: fonts.regular },
  label: { ...typography.notice, color: colors.muted, paddingHorizontal: 4 },
  field: { gap: spacing.s },
});
