// F1j 새 PIN 설정(PIN 다시 정하기) 주소, 주인 탁유진
// F1i 「PIN을 잊었어요」, 잠김 a2 「새 PIN 설정」, F10g 「PIN을 잊었어요」(from=change)에서 온다. 로그인한 회원만 쓴다(API-USR-16 RESET_PIN).
// 마치면 온 곳으로 돌아간다(F10g 에서 왔으면 내 정보).

import { F1jResetPin } from '@/features/auth/F1jResetPin/F1jResetPin';

export default function ResetPinRoute() {
  return <F1jResetPin />;
}
