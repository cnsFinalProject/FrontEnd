// 상환 캘린더(F5f)의 달, 고른 날과 데이터(API-TR-02), 주인 탁유진
// 규칙과 글은 src/domain/calendar.ts(시험 있음). 달마다 따로 읽어, 빨리 여러 번 넘겨도 지금 달의 값만 보인다.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { appToday, useCalendar, useOneShotContracts } from '@/api/repay';
import { monthParam, promiseDays, selectedDay } from '@/domain/calendar';
import { useToday } from '@/lib/useToday';
import { compareMonth, monthOf, shiftMonth, type MonthKey } from '@/ui/calendarMonth';

export function useCalendarMonth() {
  const { today, lookAgain } = useToday(appToday);
  const thisMonth = monthOf(today) as MonthKey;
  // null = 이번 달. 이번 달로 다시 넘겨 와도 null 이라 켜 둔 채 달이 바뀌면 새 달을 따라간다
  const [moved, setMoved] = useState<MonthKey | null>(null);
  // 사용자가 직접 누른 날. 달을 넘기면 비우고 그 달의 처음 고를 날로 돌아간다
  const [picked, setPicked] = useState<string | null>(null);
  const month = moved ?? thisMonth;
  /** 보고 있는 달이 이번 달인지. 넘겨 온 달도 자정이 지나 이번 달이 될 수 있어 moved 로 보지 않는다 */
  const isThisMonth = compareMonth(month, thisMonth) === 0;

  const param = monthParam(month);
  const { data, isError, refetch } = useCalendar(param);
  const oneShots = useOneShotContracts();
  /** 「다시 불러오기」로 읽는 달. 그 사이 이번 달로 돌아갔으면 앞 달의 다시 읽기는 상관없다 */
  const [retryMonth, setRetryMonth] = useState<string | null>(null);
  const retrying = retryMonth === param;

  const days = data ? promiseDays(data, month) : null;
  /** 보여 줄 값 없이 실패(e3). 다시 읽는 동안에도 같은 판을 두고 버튼만 처리 중으로. 읽어 둔 달이면 실패해도 그 값을 그대로 보인다 */
  const failed = days === null && (isError || retrying);

  // 돌아왔을 때 볼 값: e3 로 막힌 다른 달인지
  const stuck = useRef(false);
  useEffect(() => {
    stuck.current = failed && !isThisMonth;
  }, [failed, isThisMonth]);

  /** 이번 달과 처음 고를 날(오늘부터)로 */
  const backToThisMonth = useCallback(() => {
    setPicked(null);
    setMoved(null);
  }, [setPicked, setMoved]);

  // 탭으로 돌아오거나 위에 연 약속 상세를 닫으면 지금 달을 다시 읽는다. 처음 열 때는 useCalendar 가 이미 읽는다.
  // e3 에는 달 넘기기가 없어서, 다른 달을 못 읽은 채 나갔다 오면 이번 달로 다시 연다(달이 바뀌면 useCalendar 가 읽음)
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) lookAgain();
      if (opened.current && stuck.current) backToThisMonth();
      else if (opened.current) void refetch();
      opened.current = true;
    }, [refetch, lookAgain, backToThisMonth]),
  );

  const move = (n: number) => {
    setPicked(null);
    setMoved((before) => {
      const next = shiftMonth(before ?? thisMonth, n);
      return compareMonth(next, thisMonth) === 0 ? null : next;
    });
  };

  const retry = async () => {
    setRetryMonth(param);
    try {
      await refetch();
    } finally {
      setRetryMonth((now) => (now === param ? null : now));
    }
  };

  return {
    month,
    today,
    /** 약속이 있는 날들. 아직 못 읽었으면 null */
    days,
    selected: selectedDay(picked, days, month, today),
    oneShots,
    failed,
    retrying,
    retry,
    move,
    isThisMonth,
    backToThisMonth,
    pick: setPicked,
  };
}
