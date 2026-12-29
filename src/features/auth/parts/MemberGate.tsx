// 로그인 없이 회원 화면을 열지 못하게 하는 문, 주인 탁유진 (4.1.3)
// app/_layout.tsx 의 뿌리 Stack 하나에 screenLayout={gateScreen} 으로 건다. 모든 화면을 감싸므로 새 화면도 저절로 막힌다.
// Stack.Protected 를 쓰지 않은 까닭: 이름을 적은 화면만 막아 새 화면이 열린 채 남고, 로그아웃하면 스스로 화면을 바꿔 세션 끝, 로그아웃의 이동과 두 번 겹친다.

import { router, useGlobalSearchParams, useIsFocused, useSegments } from 'expo-router';
import { type ReactElement, type ReactNode, useEffect, useEffectEvent, useState } from 'react';

import { USE_MOCK } from '@/api/client';
import { FIRST_SCREEN, isPublicScreen } from '@/features/auth/hooks/entry';
import { rememberBlocked } from '@/features/auth/hooks/returnPath';
import { loginKindNow, readLoginKind } from '@/lib/session';
import { toast } from '@/ui/toast';

type GateArgs = { route: { name: string }; children: ReactElement };

/** 목업 모드는 주소로 아무 화면이나 열어 보므로 막지 않는다 */
export function gateScreen({ route, children }: GateArgs): ReactElement {
  return USE_MOCK || isPublicScreen(route.name) ? children : <MemberGate>{children}</MemberGate>;
}

/**
 * 들어올 때 한 번 본다. 로그인이 없으면 화면을 그리지 않고(서버도 부르지 않는다) F1a 로 보낸다. 열려던 화면은 기억해 두어 로그인하면 연다(hooks/returnPath.ts).
 * 열린 뒤에 로그인이 끝나는 것은 보지 않는다. 그 이동은 세션 끝(src/lib/sessionEnd.ts)이 맡는다.
 * 가입 대기도 들여보낸다. 회원 API 가 403 ONBOARDING_INCOMPLETE 를 주면 그때 F1c 로 간다.
 * notice 는 F1a 로 보낼 때 띄울 글. 로그인 묶음에 있어 뿌리의 문이 막지 않는 F1j 가 스스로 감쌀 때 쓴다(4.2.2)
 */
export function MemberGate({ children, notice }: { children: ReactNode; notice?: string }) {
  const [open, setOpen] = useState(() => (loginKindNow() ?? 'none') !== 'none');
  const focused = useIsFocused();
  const segments = useSegments();
  const params = useGlobalSearchParams();
  const block = useEffectEvent(() => {
    rememberBlocked(segments, params);
    if (notice) toast(notice);
    router.replace(FIRST_SCREEN.none);
  });
  useEffect(() => {
    // 가려진 화면은 기다린다. 앞 화면이 걷혀 보이게 되면 그때 다시 본다
    if (open || !focused) return;
    let alive = true;
    void readLoginKind().then((kind) => {
      if (!alive) return;
      if (kind === 'none') block();
      else setOpen(true);
    });
    return () => {
      alive = false;
    };
  }, [open, focused]);
  return open ? children : null;
}
