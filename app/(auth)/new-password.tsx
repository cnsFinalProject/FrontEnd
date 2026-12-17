// F1h 이어서 새 비밀번호 설정 주소, 주인 탁유진
// F1h s3 「새 비밀번호 설정」에서 온다. 재설정 토큰은 주소에 싣지 않는다(F1hFindAccount/hooks/resetTicket.ts).

import { F1hNewPassword } from '@/features/auth/F1hFindAccount/F1hNewPassword';

export default function NewPasswordRoute() {
  return <F1hNewPassword />;
}
