// 화면이 아직 붙어 있는지 알려 주는 ref, 주인 탁유진
// 포트원 창은 화면을 떠난 뒤에도 끝날 수 있다(PC 에서 창이 열린 채 브라우저 「뒤로」). 그때 떠난 화면이
// 가입이나 아이디 찾기 요청을 보내지 않게, 창이 끝난 뒤 이 값을 먼저 본다(PR #50 리뷰).
// StrictMode 에서 효과가 두 번 돌아도 다시 붙으면 true 로 돌린다.

import { type RefObject, useEffect, useRef } from 'react';

export function useAliveRef(): RefObject<boolean> {
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  return alive;
}
