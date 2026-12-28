// 없는 주소: 안내 화면 없이 첫 진입(/)으로 보낸다, 주인 탁유진 (4.1.3)

import { Redirect } from 'expo-router';

export default function NotFound() {
  return <Redirect href="/" />;
}
