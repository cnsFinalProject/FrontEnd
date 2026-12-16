// F1g 아이디로 로그인 모양, 피그마 1208 F1g 새 판 1649:467
// 판은 화면 좌우 12(layout.plateX, 피그마 272 - 260), 앱바 아래 12 띄우고 수달이 오른쪽에서 판 윗선에 걸친다(피그마 1649:485).
// 아래 고정 영역은 「로그인」 버튼과 글자 줄 글자 사이 20(피그마 926 → 946). 글자 줄은 누르는 높이 44 가운데에 글자(17)가 있어
// 위쪽에 약 13 이 이미 있으므로 간격은 8(spacing.s)만 준다.

import { StyleSheet } from 'react-native';

import { layout, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md },
  // 수달이 판 앞에 그려지도록 판보다 앞(zIndex). 오른쪽 끝은 판 안쪽으로 10(피그마 수달 오른쪽 628, 판 오른쪽 638)
  otterRow: { zIndex: 1, flexDirection: 'row', justifyContent: 'flex-end', paddingRight: spacing.m },
  footer: { gap: spacing.s },
});
