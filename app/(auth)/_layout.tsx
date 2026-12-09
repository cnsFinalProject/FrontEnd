// 로그인·가입 묶음 · 주인: 탁유진 · F1a~F1m (로그인, 가입, PIN 설정, 계정 찾기)
// 로그인 끝나면 /(tabs)/home 으로, 토큰은 세션(src/lib/session.ts)에.

import { Stack } from 'expo-router';

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
