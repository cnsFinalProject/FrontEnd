// 첫 진입 · 주인: 진성민
// 저장된 로그인으로 첫 화면을 고른다(탁유진 4.1.3): 없으면 F1a, 가입 대기면 F1c, 그 밖은 홈.

import { FirstScreen } from '@/features/auth/parts/FirstScreen';

export default function Index() {
  return <FirstScreen />;
}
