// F1c 주계좌 등록 주소, 주인 탁유진
// 가입 중(F1b 뒤)과, 가입을 덜 마친 계정(PENDING, nextStep=ACCOUNT)이 로그인했을 때(F1g) 온다(F-USR-03).
// 화면(src/features/auth/F1cMainAccount)은 공통 부품 AccountRegisterCard, AccountChip 이 생기면 만든다.

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';

export default function MainAccountRoute() {
  return <ScreenPlaceholder title="F1c 주계좌 등록" owner="탁유진" />;
}
