// 요청 버튼 두 번 누르기 막기, 주인 탁유진(src/lib), 만든 사람 진성민(PR #21), 12.17 connect/shared 에서 옮김
// useMutation 의 isPending 은 다음 그리기에서야 바뀌어, 같은 순간 두 번 누르면 요청이 두 번 나간다.
// 이 훅은 ref 로 바로 잠그고, 요청이 끝나면(성공, 실패 모두) 푼다. 서버 쪽 중복 방지와 함께 쓴다(AGENTS.md 4).

import { useCallback, useRef } from 'react';

/** run(start) 로 부른다. 잠겨 있으면 start 를 부르지 않는다. start 는 끝날 때 done() 을 부른다 */
export function useSingleFlight() {
  const busy = useRef(false);
  return useCallback((start: (done: () => void) => void) => {
    if (busy.current) return;
    busy.current = true;
    start(() => {
      busy.current = false;
    });
  }, []);
}
