// 로그인·가입 묶음 · 주인: 탁유진 · F1a~F1m (로그인, 가입, PIN 설정, 계정 찾기)
// 로그인 끝나면 /(tabs)/home 으로, 토큰은 세션(src/lib/session.ts)에.
// 목업 모드 테스트 인증 창(TestIdentityWindow)의 자리를 여기 하나 둔다. 본인인증을 부르는 화면(F1b, F1h, F1j)이 모두 이 묶음 안에 있다.

import { Stack } from 'expo-router';

import { TestIdentityWindow } from '@/features/auth/parts/TestIdentityWindow';

export default function AuthLayout() {
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <TestIdentityWindow />
    </>
  );
}
