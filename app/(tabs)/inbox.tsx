// 알림함 주소, F9a, F9b, 주인 탁유진. 하단 탭 칸에는 없고(TabBar), 홈 종으로 연다
// 탭 화면은 한번 열면 살아 있어, 다른 탭으로 옮기면 화면을 내려 다음에 처음부터 연다(leftInbox). 위에 약속을 연 동안은 그대로 둔다

import { useSegments } from 'expo-router';

import { leftInbox } from '@/domain/inbox';
import { F9Inbox } from '@/features/inbox/shared/F9Inbox';
import { useTabBarSpace } from '@/ui/TabBar';

export default function InboxScreen() {
  const segments = useSegments();
  const tabSpace = useTabBarSpace();
  return leftInbox(segments) ? null : <F9Inbox tabSpace={tabSpace} />;
}
