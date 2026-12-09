// 첫 진입 · 주인: 진성민
// 세션(유진 담당)이 생기면 로그인 여부로 (auth) 또는 홈으로 보낸다. 지금은 홈으로.

import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/(tabs)/home" />;
}
