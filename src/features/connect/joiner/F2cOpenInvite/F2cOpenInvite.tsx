// F2c 비대면 계약, 초대 열기, 피그마 1208 프론트 F2c 1258:2689(긴 화면 1258:26035), 초대를 받은 사람(두 역할), 주인 진성민
// 로그인하지 않았으면 s1, s1b(LoginFlow), 로그인했으면 s2, s3(OpenFlow). 로그인이 끝나면 홈으로 가지 않고 같은 주소에서 s2 로 이어진다.
// 로그인 전에는 초대 API 를 부르지 않는다(F-CTR-08, API-CTR-12).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useLoginRunning } from '@/api/auth';

import { endOpenSession, readOpenSession } from './hooks/openSession';
import { InviteMessage, InviteMissing } from './InviteMessage';
import { LoginFlow } from './LoginFlow';
import { OpenFlow } from './OpenFlow';

export function F2cOpenInvite({ contractId }: { contractId: number | undefined }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const loginRunning = useLoginRunning();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  /** 이 화면에서 로그인했으면 아래에 로그인 전 화면(F1a 등)이 남아 있을 수 있다 */
  const [loggedInHere, setLoggedInHere] = useState(false);
  // 가입을 덜 마친 계정으로 로그인해 가입 화면으로 떠나는 중
  const leaving = useRef(false);
  // 방금 로그인이 끝났는지. 그런데도 로그인 전으로 보이면(토큰을 읽지 못함) 잠긴 LoginFlow 를 새로 그려 다시 누를 수 있게 한다
  const justLoggedIn = useRef(false);
  const [loginRound, setLoginRound] = useState(0);

  // 처음 열 때, 다시 보일 때, 로그인이 끝났을 때 로그인했는지 본다(hooks/openSession.ts). 로그인이 도는 동안에는 보지 않는다
  // (useLogin 이 성공 뒤 불러온 값을 모두 지우므로, 그 전에 초대를 읽기 시작하면 읽던 값이 버려진다)
  useEffect(() => {
    if (!focused || loginRunning) return;
    let on = true;
    void readOpenSession()
      .catch(() => 'none' as const)
      .then((session) => {
        if (!on || leaving.current) return;
        if (session !== 'signup') {
          setSignedIn(session === 'member');
          if (session === 'none' && justLoggedIn.current) setLoginRound((round) => round + 1);
          justLoggedIn.current = false;
          return;
        }
        // 앞서 로그인하는 중에 화면을 닫은, 가입을 덜 마친 계정. 초대를 읽지 않고 남은 가입 단계로(LoginFlow 와 같게)
        leaving.current = true;
        if (router.canDismiss()) router.dismissAll();
        router.replace('/(auth)/account');
      });
    return () => {
      on = false;
    };
  }, [focused, loginRunning, router]);

  // 로그인이 풀렸으면 이 세션의 토큰을 지우고 같은 화면의 s1 로(다른 기기 로그인이면 F1a a2).
  // 기기 저장소에서 못 지워도 s1 로 가고, 다시 열 때 초대를 읽지 않고 지우기를 다시 한다.
  // 불러온 값은 OpenFlow 가 사라진 뒤에 지운다. 먼저 지우면 아직 떠 있는 화면이 토큰 없이 다시 읽는다
  const [ended, setEnded] = useState<'login' | 'replaced' | null>(null);
  const onSignedOut = useCallback((replaced: boolean) => {
    void endOpenSession().then(() => {
      setSignedIn(replaced ? null : false);
      setEnded(replaced ? 'replaced' : 'login');
    });
  }, []);
  useEffect(() => {
    if (!ended) return;
    queryClient.clear();
    if (ended === 'replaced') router.replace({ pathname: '/(auth)/login', params: { reason: 'replaced' } });
  }, [ended, queryClient, router]);

  const goHome = () => {
    // 로그인 전 화면이 아래에 남아 뒤로 가기로 다시 보이지 않게 스택을 비우고 홈으로(F1g 와 같게)
    if (loggedInHere && router.canDismiss()) {
      router.dismissAll();
      router.replace('/(tabs)/home');
    } else router.dismissTo('/(tabs)/home');
  };

  if (contractId === undefined) return <InviteMissing onHome={goHome} />;
  if (signedIn === null) return <InviteMessage onBack={goHome} text="불러오는 중이에요" />;
  if (signedIn) return <OpenFlow contractId={contractId} loggedInHere={loggedInHere} onHome={goHome} onSignedOut={onSignedOut} />;
  return (
    <LoginFlow
      key={loginRound}
      onLoggedIn={() => {
        justLoggedIn.current = true;
        setLoggedInHere(true);
        setEnded(null);
      }}
      onLeave={() => {
        leaving.current = true;
      }}
    />
  );
}
