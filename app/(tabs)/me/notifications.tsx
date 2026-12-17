// 알림 설정, 주인 탁유진, F10h (자리만. 화면은 그 WBS 작업에서 만든다)

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { BackToMe } from '@/features/me/parts/BackToMe';

export default function NotificationsScreen() {
  return (
    <ScreenPlaceholder title="F10h 알림 설정" owner="탁유진">
      <BackToMe />
    </ScreenPlaceholder>
  );
}
