// 지금 시각을 일정 간격으로 다시 읽는 훅(남은 시간 표시용), 주인 진성민

import { useEffect, useState } from 'react';

/** intervalMs 마다 Date.now() 를 새로 준다. 화면이 사라지면 멈춘다 */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
