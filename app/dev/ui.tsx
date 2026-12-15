// 공통 부품 갤러리(개발용), 주인 진성민
// 개발 모드(__DEV__)에서만 열린다. 배포 빌드에서 이 주소로 들어오면 홈으로 보낸다(DevStatePanel 과 같은 조건).
// 갤러리 코드는 __DEV__ 일 때만 불러와서 배포 번들에는 들어가지 않는다(Metro 가 __DEV__ 를 false 로 바꾸고 지운다).
// 웹에서 http://localhost:8081/dev/ui

import { Redirect } from 'expo-router';

/* eslint-disable @typescript-eslint/no-require-imports -- 개발 모드에서만 불러오려고 import 대신 require */
const Gallery: (() => React.JSX.Element) | null = __DEV__ ? require('@/dev/UiGallery').UiGallery : null;
/* eslint-enable @typescript-eslint/no-require-imports */

export default function UiGalleryScreen() {
  if (!Gallery) return <Redirect href="/(tabs)/home" />;
  return <Gallery />;
}
