// 로그인·가입 묶음 · 주인: 탁유진 · F1a~F1m (로그인, 가입, PIN 설정, 계정 찾기)
// 로그인 끝나면 /(tabs)/home 으로, 토큰은 세션(src/lib/session.ts)에.
// 본인인증 창의 자리를 여기 하나씩 둔다. 본인인증을 부르는 화면(F1b, F1h, F1j)이 모두 이 묶음 안에 있다.
// - 목업 모드 테스트 인증 창(TestIdentityWindow): 포트원 키가 없을 때.
// - 휴대폰 앱 포트원 창(PortOneIdentityWindow): 포트원 React Native SDK 웹뷰. 웹은 빈 자리(.web.tsx)라 웹 번들에 웹뷰가 들어가지 않는다.

import { Stack } from 'expo-router';

import { PortOneIdentityWindow } from '@/features/auth/parts/PortOneIdentityWindow';
import { TestIdentityWindow } from '@/features/auth/parts/TestIdentityWindow';

export default function AuthLayout() {
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <TestIdentityWindow />
      <PortOneIdentityWindow />
    </>
  );
}
