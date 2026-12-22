// 포트원 본인인증 창(휴대폰 앱) 모양, 주인 탁유진
// 앱바(원형 뒤로 + 제목)는 Page 그대로. 아래는 포트원 웹뷰가 화면을 다 쓴다. 테스트 채널 글은 테스트 인증 창의 안내 글과 같은 모양.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1, gap: spacing.s },
  // 테스트 채널 안내(테스트 인증 창 「테스트 인증 창, 실제 본인인증이 아니에요」와 같은 모양)
  testNote: { ...typography.notice, color: colors.dueText, paddingHorizontal: layout.appBarX },
  frame: { flex: 1, borderTopWidth: borderWidth.hairline, borderTopColor: colors.lineSoft, backgroundColor: colors.surface },
  web: { flex: 1, backgroundColor: colors.surface },
  // 창을 여는 동안 웹뷰 위를 덮는 판. 흰 빈 화면 대신 돌아가는 표시와 한 줄 안내
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
  },
  loadingText: { ...typography.note, color: colors.muted },
});
