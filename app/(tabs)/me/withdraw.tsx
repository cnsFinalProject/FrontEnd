// 회원 탈퇴, 주인 탁유진, F10f (자리만. 화면은 그 WBS 작업에서 만든다)

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { BackToMe } from '@/features/me/parts/BackToMe';

export default function WithdrawScreen() {
  return (
    <ScreenPlaceholder title="F10f 회원 탈퇴" owner="탁유진">
      <BackToMe />
    </ScreenPlaceholder>
  );
}
