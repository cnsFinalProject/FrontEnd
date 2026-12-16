// 앱 뿌리 레이아웃 · 주인: 진성민 (공통 파일)
// 서버 상태(TanStack Query), 안전 영역, 글꼴, 토스트 자리(ToastHost), 개발 모드 예외 상태 스위치.
// 앱(iOS, 안드로이드)이 백그라운드로 가면 TanStack Query 에 「포커스 없음」을 알려 다시 읽기 간격(refetchInterval)을 멈춘다(웹은 브라우저 탭 숨김을 스스로 앎).
// 글꼴 키 이름은 src/ui/theme.ts 의 fonts 값과 같아야 한다(Noto Sans KR 400·500·700·900, Jua, Do Hyeon).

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
import { installSession } from '@/lib/sessionSetup';
import { colors } from '@/ui/theme';
import { ToastHost } from '@/ui/ToastHost';

// 로그인 세션 저장소와 API 호출 층(토큰, X-Device-Id)을 앱 시작 때 한 번 잇는다(src/lib/sessionSetup.ts, 탁유진)
installSession();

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
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
        <ToastHost />
        {__DEV__ && <DevStatePanel />}
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
