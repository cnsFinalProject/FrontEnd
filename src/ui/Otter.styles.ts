// Otter(수달 자리) 모양, 주인 진성민
// 말풍선 없음. 큰 문장 오른쪽(side)은 판 위로 고개를 내밀어 아래가 판 윗선에 걸치고(판 앞 레이어), 끝 화면은 가운데(center).

import { StyleSheet } from 'react-native';

import { borderWidth, colors, radius, spacing } from './theme';

export const styles = StyleSheet.create({
  // 판 윗선에 걸치게 아래로 내림(결과 F4f, F7a: 6~12px). 다음 판보다 앞에 그린다
  side: { alignSelf: 'flex-end', marginBottom: -spacing.m, zIndex: 1 },
  center: { alignSelf: 'center' },
  // 그림이 아직 assets 에 없는 포즈: 같은 크기 빈 자리. 개발 모드에서만 점선으로 보인다
  missing: { borderRadius: radius.lg },
  missingDev: { borderWidth: borderWidth.hairline, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
});
