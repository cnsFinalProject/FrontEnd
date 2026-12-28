// 홈 주 버튼 노란 상자에서 돌아가는 단어의 박자와 움직임. 주인 탁유진
// 디자인 규칙 3.11: 약 2.5초마다 위로 밀며 바뀐다. 미는 빠르기는 이름 알약과 같다(NameSlot SLIDE_UP).
// 홈이 안 보이면(다른 탭, 위에 다른 화면) 멈추고 돌아오면 그 단어부터 잇는다. 「동작 줄이기」면 첫 단어에서 멈춘다.

import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Animated } from 'react-native';

import { SLIDE_UP } from './NameSlot';

export const WORD_INTERVAL_MS = 2_500;

/**
 * 지금 보일 단어 자리(0 부터). 단어는 세로로 늘어놓고 맨 끝에 첫 단어를 한 번 더 둔다(자리 count).
 * 끝의 첫 단어와 맨 앞은 같은 모습이라, 다음 차례에 자리만 0 으로 돌려도 튀지 않고 늘 위로만 밀린다.
 */
export function useWordRoll(count: number, reduceMotion: boolean): Animated.Value {
  const [position] = useState(() => new Animated.Value(0));
  const turn = useRef(0);

  useFocusEffect(
    useCallback(() => {
      if (reduceMotion) {
        turn.current = 0;
        position.setValue(0);
        return undefined;
      }
      const id = setInterval(() => {
        const from = turn.current % count;
        turn.current = from + 1;
        // 앱이 뒤에 있어 앞 움직임이 덜 끝났어도 늘 단어 하나만 민다
        position.setValue(from);
        Animated.timing(position, { toValue: turn.current, ...SLIDE_UP }).start();
      }, WORD_INTERVAL_MS);
      return () => clearInterval(id);
    }, [count, reduceMotion, position]),
  );

  return position;
}
