// 앱을 켰을 때(주소 /) 로그인에 따라 첫 화면으로 보내는 부품, 주인 탁유진 (4.1.3)
// 이 기기에 저장된 로그인만 보고 서버에는 묻지 않는다. 정해지기 전에는 아무것도 그리지 않아 다른 화면이 비치지 않는다.

import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { FIRST_SCREEN } from '@/features/auth/hooks/entry';
import { loginKindNow, readLoginKind } from '@/lib/session';

export function FirstScreen() {
  const [kind, setKind] = useState(loginKindNow);
  useEffect(() => {
    if (kind) return;
    let alive = true;
    void readLoginKind().then((read) => {
      if (alive) setKind(read);
    });
    return () => {
      alive = false;
    };
  }, [kind]);
  return kind && <Redirect href={FIRST_SCREEN[kind]} />;
}
