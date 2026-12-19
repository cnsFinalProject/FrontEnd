// 모바일 웹에서 포트원 인증 앱을 다녀와 이 화면이 다시 열렸을 때, 주소의 결과를 한 번만 넘긴다, 주인 탁유진
// 화면이 받으면 브라우저 주소에서 결과 값을 지워 새로 고쳐도 다시 처리하지 않는다(router.setParams 로는 주소에서 빠지지 않아
// history.replaceState 로 지운다. 화면은 다시 그리지 않음). 같은 결과는 앱 실행 안에서 한 번만(claimIdentityReturn).
// 결과는 본인인증 ID 와 거래 ID, 성공/실패로 센다(identityReturnKey). 화면이 false 를 돌려주면(다른 요청을 보내는 중)
// 받지 않은 것으로 보고 놓아 두며 주소도 지우지 않는다(화면이 다시 열리거나 새로 고칠 때 받는다).

import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { claimIdentityReturn, IDENTITY_RETURN_KEYS, identityReturnKey, readIdentityReturn, releaseIdentityReturn } from './identityReturn';

/** 브라우저 주소에서 포트원 결과 값만 지운다(다른 쿼리는 둔다) */
function clearReturnFromAddress() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  for (const key of IDENTITY_RETURN_KEYS) url.searchParams.delete(key);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

export type IdentityReturnResult = { kind: 'done' | 'failed'; identityVerificationId: string };

/** onReturn 이 false 를 돌려주면 화면이 결과를 받지 않은 것(놓아 둠). 그 밖(true, 돌려주지 않음)은 받은 것 */
export function useIdentityReturn(onReturn: (result: IdentityReturnResult) => boolean | void) {
  const params = useLocalSearchParams();
  const result = readIdentityReturn(params);
  const kind = result.kind;
  const id = result.kind === 'none' ? null : result.identityVerificationId;
  const txId = result.kind === 'none' ? null : result.txId;

  const latest = useRef(onReturn);
  useEffect(() => {
    latest.current = onReturn;
  });

  useEffect(() => {
    if (kind === 'none' || id === null) return;
    const key = identityReturnKey({ kind, identityVerificationId: id, txId });
    if (!claimIdentityReturn(key)) return;
    if (latest.current({ kind, identityVerificationId: id }) === false) {
      releaseIdentityReturn(key);
      return;
    }
    clearReturnFromAddress();
  }, [kind, id, txId]);
}
