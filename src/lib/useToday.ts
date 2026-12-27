// 켜 둔 화면의 「오늘」, 주인 탁유진(16번에서 상환 캘린더 useCalendarMonth 의 것을 옮김, 알림함과 같이 씀)
// 자정이 지나면 따라 바뀐다. 다시 읽은 값이 같으면 화면을 다시 그리지 않아 시계가 따로 있어야 한다(PR #85 리뷰).
// 1분 시계는 앱이 뒤에 있는 동안 멈춰 돌아온 뒤 최대 1분 늦으므로, 앱이 앞으로 올 때(focusManager, app/_layout.tsx 가 AppState 를 이어 줌.
// 웹은 브라우저 탭)와 화면이 다시 보일 때(lookAgain) 바로 맞춘다. 서버는 부르지 않는다.

import { focusManager } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';

import { useNow } from '@/ui/useNow';

/** todayOf: 시각을 그 화면의 오늘 'YYYY-MM-DD' 로(목업은 이야기 날짜, 예: api/repay appToday) */
export function useToday(todayOf: (now: number) => string) {
  const ticked = useNow(60_000);
  const [seen, setSeen] = useState(0);
  const lookAgain = useCallback(() => setSeen(Date.now()), []);
  useEffect(
    () =>
      focusManager.subscribe((focused) => {
        if (focused) lookAgain();
      }),
    [lookAgain],
  );
  return { today: todayOf(Math.max(ticked, seen)), lookAgain };
}
