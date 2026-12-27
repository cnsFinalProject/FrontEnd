// 상환 캘린더 주소(하단 탭), F5f, 주인 탁유진

import { F5fCalendar } from '@/features/calendar/shared/F5fCalendar';
import { useTabBarSpace } from '@/ui/TabBar';

export default function CalendarScreen() {
  return <F5fCalendar tabSpace={useTabBarSpace()} />;
}
