// 본인인증 창의 겉 틀 모양, 주인 탁유진

import { StyleSheet } from 'react-native';

import { colors } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1 },
  // 안드로이드: 앱 화면 위를 다 덮는 판. 아래 화면이 비치지 않게 불투명하다
  cover: { ...StyleSheet.absoluteFill, backgroundColor: colors.surface },
});
