// F1a 시작 화면, 로그인 먼저, 피그마 1208 프론트 1648:29(12.10 흰 배경 새 판), 로그인 전 화면(역할 없음), 주인 탁유진
// 기능: F-USR-02 카카오 로그인, F-USR-03 로그인 고르기. API: API-USR-14 POST /auth/kakao/login(src/api/auth.ts).
// 구역 s1 하나: 로고 「바로바로」 「BaroBorrow」, 악수하는 두 수달, 「타인과 맺은 돈 약속, / 같이 챙겨요」,
//   「아이디로 로그인」 → F1g, 「카카오로 로그인」 → 연동됐으면 홈, 아니면 a1, 아래 글자 줄 「아이디 찾기 | 비밀번호 재설정」 → F1h, 「회원가입」 → F1b.
// 알림창: a1 카카오 미연동(KAKAO_NOT_LINKED), a2 다른 기기 로그인으로 로그아웃됨.
// a2 는 주소 값 reason=replaced 로 연다. 세션 끝(SESSION_REPLACED)을 받으면 SessionEndWatcher 가 이 주소로 보낸다(4.1.4, src/lib/sessionEnd.ts).
// 카카오로 가입하는 경로는 없다(12.09 팀 확정). 실제 카카오 창(SDK)은 아직 없어 실제 모드는 「준비 중」 토스트(src/lib/kakao.ts).

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKakaoLogin, useLoginRunning } from '@/api/auth';
import { isApiError } from '@/api/client';
import { AccountHelpLinks } from '@/features/auth/parts/AccountHelpLinks';
import { KakaoLoginButton } from '@/features/auth/parts/KakaoLoginButton';
import type { LoginResponse } from '@/types';
import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { toast } from '@/ui/toast';

import { A1KakaoNotLinked, A2LoggedOutElsewhere } from './F1aStart.dialogs';
import { fitOtterWidth, styles } from './F1aStart.styles';
import { routeAfterLogin } from './hooks/loginForm';

type Dialog = 'a1' | 'a2' | null;

/** 카카오 로그인이 끝나면 홈으로(F1g goAfterLogin 과 같은 까닭으로 전역 router) */
function goAfterKakao(result: LoginResponse) {
  const next = routeAfterLogin(result);
  if (next === '/(tabs)/home' && result.replacedOtherDevice) toast('다른 기기의 로그인을 끊었어요');
  if (router.canDismiss()) router.dismissAll();
  router.replace(next);
}

export function F1aStart() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  // 가운데 영역과 문구 높이를 재서 수달 폭을 맞춘다(작은 화면에서 문구가 버튼과 겹치지 않게)
  const [heroHeight, setHeroHeight] = useState(0);
  const [copyHeight, setCopyHeight] = useState(0);
  const otterWidth = fitOtterWidth(heroHeight, copyHeight, screenWidth);
  const [dialog, setDialog] = useState<Dialog>(reason === 'replaced' ? 'a2' : null);
  const kakao = useKakaoLogin({ onLoggedIn: goAfterKakao });
  // 아이디 로그인이 아직 돌고 있으면(F1g 에서 돌아옴) 카카오도 잠근다(같은 잠금 이름)
  const loginRunning = useLoginRunning();
  const busy = kakao.isPending || loginRunning;

  const loginWithKakao = () => {
    if (busy) return;
    kakao.mutate(undefined, {
      onError: (error) => {
        if (isApiError(error) && error.code === 'KAKAO_NOT_LINKED') setDialog('a1');
        else toast(isApiError(error) ? error.message : '카카오로 로그인하지 못했어요. 잠시 뒤 다시 해 주세요.');
      },
    });
  };

  // 카카오 로그인 중에는 다른 화면을 열지 않는다(끝나면서 홈으로 덮인다)
  const open = (path: '/(auth)/login-id' | '/(auth)/signup' | '/(auth)/find') => () => {
    if (busy) return;
    setDialog(null);
    router.push(path);
  };
  // a2 를 닫으면 주소의 reason 도 지운다(새로고침해도 다시 뜨지 않게)
  const closeA2 = () => {
    setDialog(null);
    router.setParams({ reason: undefined });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={styles.brand} accessibilityRole="header" accessible accessibilityLabel="바로바로">
        <Text style={styles.logo}>바로바로</Text>
        <Text style={styles.logoSub}>BaroBorrow</Text>
      </View>
      <View style={styles.hero} onLayout={(event) => setHeroHeight(event.nativeEvent.layout.height)}>
        <Otter pose="handshake" width={otterWidth} place="center" />
        <View style={styles.copy} onLayout={(event) => setCopyHeight(event.nativeEvent.layout.height)}>
          <Text style={styles.copyLine}>타인과 맺은 돈 약속,</Text>
          <Text style={styles.copyLine}>같이 챙겨요</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button label="아이디로 로그인" onPress={open('/(auth)/login-id')} disabled={busy} />
        <KakaoLoginButton onPress={loginWithKakao} busy={kakao.isPending} disabled={loginRunning} />
        <AccountHelpLinks
          links={[
            { label: '아이디 찾기', onPress: open('/(auth)/find') },
            { label: '비밀번호 재설정', onPress: open('/(auth)/find') },
            { label: '회원가입', onPress: open('/(auth)/signup'), strong: true },
          ]}
        />
      </View>
      <A1KakaoNotLinked
        visible={dialog === 'a1'}
        onLoginId={open('/(auth)/login-id')}
        onSignup={open('/(auth)/signup')}
        onClose={() => setDialog(null)}
      />
      <A2LoggedOutElsewhere visible={dialog === 'a2'} onClose={closeA2} />
    </View>
  );
}
