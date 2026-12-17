// TabBar 모양, 12.10 F1f 1649:343(1397:629 와 같은 값):
// 흰 판 358x64 r16, 화면 좌우 16. 판 안쪽 좌우 7, 위아래 5, 칸 86x54 r16 4개(사이 없음).
// 칸 안: 선택 알약 54x28(위 2, 가운데) 안에 아이콘 24, 라벨 위 35(Noto Bold 12.6, 비선택 #4C5443, 선택 #4E5738)
// 판 그림자 shadow.tabbar, 선택 알약 그라데 #F0F2E4→#DCE0C8 + 두께 0 2 rgba(182,190,158,.8)

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from './theme';

const PLATE_X = (layout.screen.width - layout.screenXHome * 2 - size.tabCellWidth * 4) / 2;
const PLATE_Y = (size.tabBar - size.tabCell) / 2;

export const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: layout.screenXHome },
  plate: {
    width: '100%',
    maxWidth: layout.screen.width - layout.screenXHome * 2,
    height: size.tabBar,
    borderRadius: radius.btn,
    flexDirection: 'row',
    paddingHorizontal: PLATE_X,
    paddingVertical: PLATE_Y,
    backgroundColor: colors.surface,
    boxShadow: shadow.tabbar,
  },
  cell: { flex: 1, height: size.tabCell, borderRadius: radius.btn, alignItems: 'center', paddingTop: spacing.xxs },
  pill: {
    width: size.tabPillWidth,
    height: size.tabPillHeight,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: gradients.tabActive[1], backgroundImage: linearGradient(gradients.tabActive), boxShadow: shadow.tabActive },
  /** 라벨 위 35 = 알약 아래(2 + 28) + 5 */
  label: { ...typography.tabLabel, color: colors.tabLabel, marginTop: 5 },
  labelOn: { color: colors.action },
});
