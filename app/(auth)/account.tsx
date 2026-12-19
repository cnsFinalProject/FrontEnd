// F1c 주계좌 등록 주소, 주인 탁유진
// 가입 중(F1b 뒤)과, 가입을 덜 마친 계정(PENDING, nextStep=ACCOUNT)이 로그인했을 때(F1g) 온다(F-USR-03).

import { F1cMainAccount } from '@/features/auth/F1cMainAccount';

export default function MainAccountRoute() {
  return <F1cMainAccount />;
}
