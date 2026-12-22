// 로그인·가입 묶음 · 주인: 탁유진 · F1a~F1m (로그인, 가입, PIN 설정, 계정 찾기)
// 로그인 끝나면 /(tabs)/home 으로, 토큰은 세션(src/lib/session.ts)에.
// 본인인증 창의 자리(TestIdentityWindow, PortOneIdentityWindow)는 앱 뿌리 app/_layout.tsx 로 옮겼다(4.4.3(2/2)).
// 서명(F4c s5, /contract/[id]/sign)도 포트원 인증을 불러 이 묶음 밖에서도 창이 열려야 하고, 자리가 둘이면 같은 창이 두 번 그려지기 때문이다.

import { Stack } from 'expo-router';

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
