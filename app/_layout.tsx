// 앱 뿌리 레이아웃 · 주인: 진성민 (공통 파일)
// 서버 상태(TanStack Query), 안전 영역, 글꼴, 토스트 자리(ToastHost), 개발 모드 예외 상태 스위치.
// 앱(iOS, 안드로이드)이 백그라운드로 가면 TanStack Query 에 「포커스 없음」을 알려 다시 읽기 간격(refetchInterval)을 멈춘다(웹은 브라우저 탭 숨김을 스스로 앎).
// 글꼴 키 이름은 src/ui/theme.ts 의 fonts 값과 같아야 한다(Noto Sans KR 400·500·700·900, Jua, Do Hyeon).
// 본인인증 창의 자리를 여기 하나씩 둔다(4.4.3(2/2) 에서 app/(auth)/_layout.tsx 에서 옮김). 본인인증을 부르는 화면이 로그인 묶음(F1b, F1h, F1j)과
// 서명(F4c s5) 두 곳이라 뿌리에 하나만 둔다(자리가 둘이면 열린 창 하나를 두 자리가 같이 그린다).
// - 목업 모드 테스트 인증 창(TestIdentityWindow, 탁유진): 포트원 키가 없을 때.
// - 휴대폰 앱 포트원 창(PortOneIdentityWindow, 탁유진): 포트원 React Native SDK 웹뷰. 웹은 빈 자리(.web.tsx)라 웹 번들에 웹뷰가 들어가지 않는다.
// - 안드로이드는 두 창이 Modal 이 아니라 앱 화면 위를 덮는 View 라, Stack 을 BehindIdentityWindow 로 감싸 창이 열린 동안 TalkBack 이 아래 화면을 읽지 않게 한다. 토스트와 DEV 는 창보다 뒤에 두어 창 위에 보인다.
// 로그인이 끝났을 때(다른 기기 로그인, 재발급 거절) 로그인 화면으로 보내는 부품(SessionEndWatcher, 탁유진 4.1.4)도 여기 하나 둔다.
// 상대가 한 일을 바로 보이게 하는 실시간 연결(RealtimeWatcher, 탁유진 4.1.5)도 그 옆에 하나 둔다.
// 로그인 없이 회원 화면을 열지 못하게 뿌리 Stack 의 모든 화면을 문(gateScreen, 탁유진 4.1.3)으로 감싼다.

import { DoHyeon_400Regular } from '@expo-google-fonts/do-hyeon';
import { Jua_400Regular } from '@expo-google-fonts/jua';
import {
  NotoSansKR_400Regular,
  NotoSansKR_500Medium,
  NotoSansKR_700Bold,
  NotoSansKR_900Black,
  useFonts,
} from '@expo-google-fonts/noto-sans-kr';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DevStatePanel } from '@/dev/DevStatePanel';
import { BehindIdentityWindow } from '@/features/auth/parts/IdentityWindowFrame';
import { gateScreen } from '@/features/auth/parts/MemberGate';
import { PortOneIdentityWindow } from '@/features/auth/parts/PortOneIdentityWindow';
import { RealtimeWatcher } from '@/features/auth/parts/RealtimeWatcher';
import { SessionEndWatcher } from '@/features/auth/parts/SessionEndWatcher';
import { TestIdentityWindow } from '@/features/auth/parts/TestIdentityWindow';
import { installPdfTempFiles } from '@/lib/pdfTempFile';
import { installSession } from '@/lib/sessionSetup';
import { colors } from '@/ui/theme';
import { ToastHost } from '@/ui/ToastHost';

// 로그인 세션 저장소와 API 호출 층(토큰, X-Device-Id)을 앱 시작 때 한 번 잇는다(src/lib/sessionSetup.ts, 탁유진)
installSession();
// 안드로이드 PDF 보기가 쓰는 임시 파일을 앱 시작과 계정이 바뀔 때 지운다(src/lib/pdfTempFile.android.ts, 웹과 iOS 는 하는 일 없음)
installPdfTempFiles();

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 30_000 },
        },
      }),
  );
  const [fontsLoaded, fontError] = useFonts({
    NotoSansKR_400Regular,
    NotoSansKR_500Medium,
    NotoSansKR_700Bold,
    NotoSansKR_900Black,
    Jua_400Regular,
    DoHyeon_400Regular,
  });

  // RN 은 TanStack Query 가 앱 포커스를 모른다. 백그라운드에서 연결 화면 등의 다시 읽기가 돌지 않게 AppState 를 이어 준다
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
    return () => subscription.remove();
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <BehindIdentityWindow>
          <Stack screenLayout={gateScreen} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
        </BehindIdentityWindow>
        <SessionEndWatcher />
        <RealtimeWatcher />
        <TestIdentityWindow />
        <PortOneIdentityWindow />
        <ToastHost />
        {__DEV__ && <DevStatePanel />}
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
