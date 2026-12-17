// PIN 입력 상태 하나: 점(PinDots)과 숫자판(PinPad)이 같이 쓴다, 계산은 pinInput.ts
// 누른 숫자는 화면 상태(useState)가 아니라 ref 에만 둔다. 점은 몇 개 찼는지(filled)만 알면 된다.
// 6자리가 차면 onComplete(pin) 을 한 번 부르고 들고 있던 숫자를 바로 비운다. 서버가 틀렸다고 하면 화면이 clear() 를 부른다.
// onComplete 는 useCallback 으로 감싸 넘긴다(바뀔 때마다 ref 를 새로 맞춘다).
// 같은 순간에 두 번 눌려도(빠른 두 번 누르기) ref 를 바로 바꾸므로 7번째 숫자나 두 번째 onComplete 가 생기지 않는다.

import { useCallback, useEffect, useRef, useState } from 'react';

import { EMPTY_PIN, PIN_LENGTH, nextPin, type PinAction } from './pinInput';

export type PinInput = {
  /** 점을 몇 개 채울지 */
  filled: number;
  /** 자리 수(기본 6) */
  length: number;
  /** 6자리를 넘겨서 clear 전까지 입력을 받지 않는다 */
  done: boolean;
  press: (digit: string) => void;
  erase: () => void;
  /** 점을 비우고 다시 받는다(틀렸을 때, 「한 번 더」로 넘어갈 때) */
  clear: () => void;
};

export function usePinInput(onComplete: (pin: string) => void, length = PIN_LENGTH): PinInput {
  const state = useRef(EMPTY_PIN);
  const [view, setView] = useState({ filled: 0, done: false });
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // 언마운트되면 들고 있던 숫자를 지운다. 스택은 뒤 화면을 살려 둘 수 있어, 화면을 떠날 때 비우려면 화면이 clear() 를 부른다
  useEffect(
    () => () => {
      state.current = EMPTY_PIN;
    },
    [],
  );

  const dispatch = useCallback(
    (action: PinAction) => {
      const result = nextPin(state.current, action, length);
      if (result.state === state.current) return;
      state.current = result.state;
      setView({ filled: result.state.filled, done: result.state.done });
      if (result.complete !== undefined) onCompleteRef.current(result.complete);
    },
    [length],
  );

  const press = useCallback((digit: string) => dispatch({ type: 'press', digit }), [dispatch]);
  const erase = useCallback(() => dispatch({ type: 'erase' }), [dispatch]);
  const clear = useCallback(() => dispatch({ type: 'clear' }), [dispatch]);

  return { filled: view.filled, length, done: view.done, press, erase, clear };
}
