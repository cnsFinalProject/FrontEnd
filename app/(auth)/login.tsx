// F1a 시작 화면 주소, 주인 탁유진
// 로그인하지 않은 앱의 첫 화면. 로그아웃, 계정 찾기 「처음으로」, 가입 a8 「나중에 하기」가 여기로 온다.
// 주소 값 reason=replaced 면 알림창 a2 「다시 로그인해 주세요」를 연다(다른 기기 로그인으로 세션이 끝남). 화면은 src/features/auth/F1aStart.

import { F1aStart } from '@/features/auth/F1aStart';

export default function StartRoute() {
  return <F1aStart />;
}
