// 모바일 웹에서 포트원 인증 앱을 다녀와 이 화면이 다시 열렸을 때, 주소의 결과를 한 번만 넘긴다, 주인 탁유진
// 넘긴 뒤 브라우저 주소에서 결과 값을 지워 새로 고쳐도 다시 처리하지 않는다(router.setParams 로는 주소에서 빠지지 않아
// history.replaceState 로 지운다. 화면은 다시 그리지 않음). 같은 결과는 앱 실행 안에서 한 번만(claimIdentityReturn).

import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { claimIdentityReturn, IDENTITY_RETURN_KEYS, readIdentityReturn } from './identityReturn';

/** 브라우저 주소에서 포트원 결과 값만 지운다(다른 쿼리는 둔다) */
function clearReturnFromAddress() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  for (const key of IDENTITY_RETURN_KEYS) url.searchParams.delete(key);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

export type IdentityReturnResult = { kind: 'done' | 'failed'; identityVerificationId: string };

export function useIdentityReturn(onReturn: (result: IdentityReturnResult) => void) {
  const params = useLocalSearchParams();
  const result = readIdentityReturn(params);
  const kind = result.kind;
  const id = result.kind === 'none' ? null : result.identityVerificationId;

  const latest = useRef(onReturn);
  useEffect(() => {
    latest.current = onReturn;
  });

  useEffect(() => {
    if (kind === 'none' || id === null || !claimIdentityReturn(id)) return;
    clearReturnFromAddress();
    latest.current({ kind, identityVerificationId: id });
  }, [kind, id]);
}
