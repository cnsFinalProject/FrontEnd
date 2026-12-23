// 상환 캘린더(F5f)의 달, 고른 날과 데이터(API-TR-02), 주인 탁유진
// 규칙과 글은 src/domain/calendar.ts(시험 있음). 달마다 따로 읽어, 빨리 여러 번 넘겨도 지금 달의 값만 보인다.

import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { appToday, useCalendar, useOneShotContracts } from '@/api/repay';
import { defaultDay, monthParam, promiseDays } from '@/domain/calendar';
import { compareMonth, monthOf, shiftMonth, type MonthKey } from '@/ui/calendarMonth';

export function useCalendarMonth() {
  const today = appToday();
  const thisMonth = monthOf(today) as MonthKey;
  // null = 이번 달. 이번 달로 다시 넘겨 와도 null 이라 켜 둔 채 달이 바뀌면 새 달을 따라간다
  const [moved, setMoved] = useState<MonthKey | null>(null);
  // 사용자가 직접 누른 날. 달을 넘기면 비우고 그 달의 처음 고를 날로 돌아간다
  const [picked, setPicked] = useState<string | null>(null);
  const month = moved ?? thisMonth;

  const { data, isError, refetch } = useCalendar(monthParam(month));
  const oneShots = useOneShotContracts();
  const [retrying, setRetrying] = useState(false);

  // 탭으로 돌아오거나 위에 연 약속 상세를 닫으면 지금 달을 다시 읽는다. 처음 열 때는 useCalendar 가 이미 읽는다
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) void refetch();
      opened.current = true;
    }, [refetch]),
  );

  const move = (n: number) => {
    setPicked(null);
    setMoved((before) => {
      const next = shiftMonth(before ?? thisMonth, n);
      return compareMonth(next, thisMonth) === 0 ? null : next;
    });
  };

  const retry = async () => {
    setRetrying(true);
    try {
      await refetch();
    } finally {
      setRetrying(false);
    }
  };

  const days = data ? promiseDays(data, month) : null;
  return {
    month,
    today,
    /** 약속이 있는 날들. 아직 못 읽었으면 null */
    days,
    selected: picked ?? (days ? defaultDay(days, month, today) : null),
    oneShots,
    /** 보여 줄 값 없이 실패(e3). 다시 읽는 동안에도 같은 판을 두고 버튼만 처리 중으로. 읽어 둔 달이면 실패해도 그 값을 그대로 보인다 */
    failed: days === null && (isError || retrying),
    retrying,
    retry,
    move,
    pick: setPicked,
  };
}
