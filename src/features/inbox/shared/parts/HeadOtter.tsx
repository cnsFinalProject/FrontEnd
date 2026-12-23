// 머리 수달(피그마 F9a 2353:75, 2353:229): 안 읽은 알림이 있거나 읽는 중이면 안경, 다 읽었으면 편안한 수달. 주인 탁유진(16번)
// 두 그림 다 피그마 칸은 140x135 인데, 안경 그림은 칸 안에 빈 둘레가 있고 앱 파일은 그 둘레를 잘라 낸 것이라 보이는 폭 125 로 그리고 둘레를 비운다.

import { StyleSheet, View } from 'react-native';

import { Otter } from '@/ui/Otter';
import { size } from '@/ui/theme';

/** 판이 덮는 칸 아래쪽 */
const UNDER_PLATE = 15;

export function HeadOtter({ glasses }: { glasses: boolean }) {
  return (
    <View style={[styles.root, glasses && styles.glasses]}>
      <Otter pose={glasses ? 'glassesRead' : 'peek'} place="center" width={glasses ? size.otterGlasses : size.otterHand} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginBottom: -UNDER_PLATE },
  glasses: { paddingLeft: 9, paddingRight: 6, paddingBottom: 3 },
});
