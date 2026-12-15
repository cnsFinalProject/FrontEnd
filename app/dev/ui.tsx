// 공통 부품 갤러리(개발용), 주인 진성민
// 개발 모드(__DEV__)에서만 열린다. 배포 빌드에서 이 주소로 들어오면 홈으로 보낸다(DevStatePanel 과 같은 조건).
// 웹에서 http://localhost:8081/dev/ui

import { Redirect } from 'expo-router';

import { UiGallery } from '@/dev/UiGallery';

export default function UiGalleryScreen() {
  if (!__DEV__) return <Redirect href="/(tabs)/home" />;
  return <UiGallery />;
}
