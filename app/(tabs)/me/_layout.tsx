// 내 정보 묶음, 주인 탁유진, F10a~F10h
// anchor: 다른 화면에서 이 묶음의 세부 화면(F9d, F10c 등)을 withAnchor 로 바로 열면 아래에 내 정보(index, F10a)를 깔아 준다.
//   없으면 내 정보 탭을 연 적이 없을 때 스택에 세부 화면만 남아, 탭을 눌러도 내 정보로 갈 수 없다(PR #83 리뷰). 둘 다 있어야 한다.

import { Stack } from 'expo-router';

export const unstable_settings = { anchor: 'index' };

export default function MeLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
