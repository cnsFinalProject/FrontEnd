// 닫히는 동안에도 알림창 글이 남게, 닫힌 뒤(null)에는 마지막으로 보이던 값을 준다. 주인 진성민
// 흐름마다 창을 하나만 두고 글과 버튼만 바꾸는 화면(F2b, F2c)이 쓴다.

import { useState } from 'react';

export function useLastShown<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}
