// 비밀번호 바꾸기, 주인 탁유진, F10d (자리만. 화면은 그 WBS 작업에서 만든다)

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { BackToMe } from '@/features/me/parts/BackToMe';

export default function PasswordScreen() {
  return (
    <ScreenPlaceholder title="F10d 비밀번호 바꾸기" owner="탁유진">
      <BackToMe />
    </ScreenPlaceholder>
  );
}
