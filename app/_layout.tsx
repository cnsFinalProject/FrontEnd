// 앱 뿌리 레이아웃 · 주인: 진성민 (공통 파일)
// 서버 상태(TanStack Query), 안전 영역, 글꼴, 토스트 자리(ToastHost), 개발 모드 예외 상태 스위치.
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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DevStatePanel } from '@/dev/DevStatePanel';
import { installSession } from '@/lib/sessionStorage';
import { colors } from '@/ui/theme';
import { ToastHost } from '@/ui/ToastHost';

// 로그인 세션 저장소와 API 호출 층(토큰, X-Device-Id)을 앱 시작 때 한 번 잇는다(src/lib/sessionStorage.ts, 탁유진)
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
