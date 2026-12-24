// BottomSheet 모양, 12.16 7j s2, s6: 흰 판 위 모서리 28, 위로 퍼지는 그림자, 덮개 45%, 손잡이 44x5(위 10).

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.sheetDim },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: {
    maxHeight: '90%',
    flexGrow: 0,
    borderTopLeftRadius: radius.plate,
    borderTopRightRadius: radius.plate,
    backgroundColor: colors.surface,
    boxShadow: shadow.sheetUp,
  },
  grab: { alignSelf: 'center', width: 44, height: 5, marginTop: spacing.m, borderRadius: radius.pill, backgroundColor: colors.dotEmpty },
});
