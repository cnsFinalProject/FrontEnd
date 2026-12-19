// F1d PIN 설정 주소, 주인 탁유진
// F1c s4 「PIN 설정」에서 온다. 가입을 마치면 홈(F1e)으로 가고 이 화면은 스택에서 지운다.

import { F1dSetPin } from '@/features/auth/F1dSetPin';

export default function SetPinRoute() {
  return <F1dSetPin />;
}
