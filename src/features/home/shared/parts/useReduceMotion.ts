// 기기의 「동작 줄이기」가 켜져 있는지. 이름 알약(usePillPhase)과 주 버튼의 돌아가는 단어(useWordRoll)가 같이 본다. 주인 탁유진
// 한 화면에서 한 번만 부르고 값을 내려 준다: react-native-web 은 듣는 함수를 글자로 바꿔 기억해, 두 번 들으면 하나가 지워지지 않고 남는다.

import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (alive) setReduceMotion(value);
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}
