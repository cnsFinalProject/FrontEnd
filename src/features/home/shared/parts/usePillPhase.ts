// 홈 카드 이름 알약 ↔ 상태 알약 번갈아 보이기의 박자. 주인 탁유진
// 디자인 규칙 3.7: 일정 간격으로 위로 밀며 바뀐다(간격은 문서에 없고 3초 안팎 추정 → 3초). 목록 카드가 다 같이 바뀐다.
// 화면이 안 보이면(다른 탭) 멈춘다. 기기의 「동작 줄이기」가 켜져 있으면 바꾸지 않는다(reduceMotion, 카드가 무엇을 보일지는 NameSlot 이 정함).

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export const PILL_INTERVAL_MS = 3_000;

export function usePillPhase(): { showStatus: boolean; reduceMotion: boolean } {
  const [showStatus, setShowStatus] = useState(false);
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

  useFocusEffect(
    useCallback(() => {
      if (reduceMotion) return undefined;
      const id = setInterval(() => setShowStatus((value) => !value), PILL_INTERVAL_MS);
      return () => clearInterval(id);
    }, [reduceMotion]),
  );

  return { showStatus: reduceMotion ? false : showStatus, reduceMotion };
}
