// 약관 줄 「›」로 원문(F1m)을 열고, 읽고 돌아오면 읽은 줄을 체크한다(F1b s2, F1c 같이 씀), 주인 탁유진
// 돌려받기는 메모리로만 한다(termsReading.ts). 이미 체크한 줄은 그대로 두고 읽은 줄만 더한다. 두 번 눌러도 원문은 한 번만 열린다.

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { Terms } from '@/types';

import { openTermsReading, takeTermsRead } from './termsReading';

/** setAgreed 는 화면의 체크 상태(termsKey 모음)를 바꾸는 useState 의 함수 */
export function useTermsReading(items: readonly Terms[], setAgreed: (change: (before: ReadonlySet<string>) => ReadonlySet<string>) => void) {
  /** 이 화면의 표. 다른 화면(새로 연 가입)이 이 화면의 결과를 받지 못하게 한다 */
  const [owner] = useState(() => ({}));
  const go = useNavigateOnce();
  useFocusEffect(
    useCallback(() => {
      const read = takeTermsRead(owner);
      if (read.length > 0) setAgreed((before) => new Set([...before, ...read]));
    }, [owner, setAgreed]),
  );
  return (item: Terms) =>
    go(() => {
      openTermsReading(owner, items);
      router.push({ pathname: '/(auth)/terms', params: { code: item.code } });
    });
}
