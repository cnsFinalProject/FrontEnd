// F1g 아이디로 로그인, 피그마 1208 프론트 1649:462(12.10 흰 배경 새 판), 로그인 전 화면(역할 없음), 주인 탁유진
// 기능: F-USR-03 로그인, F-USR-14 한 기기 로그인. API: API-USR-11 POST /auth/login(src/api/auth.ts).
// 구역 s1 하나: 수달 + 판(아이디, 비밀번호 입력칸) + 아래 고정 영역(「로그인」, 「아이디 찾기 | 비밀번호 재설정」).
// 흐름(피그마 오른쪽 글): 「로그인」 → 홈 F1f(약속이 없으면 F1e), 「아이디 찾기」, 「비밀번호 재설정」 → F1h.
// 틀렸을 때(1649:505): 비밀번호 칸 빨강 테두리 + 「아이디나 비밀번호가 맞지 않아요」. 고쳐서 다시 「로그인」.
// 그 밖의 실패(너무 많이 시도, 탈퇴, 가입 기한 지남, 네트워크)는 칸을 빨갛게 하지 않고 토스트로 알린다. 가입 기한이 지났으면 F1b 로 보낸다(4.1.3).
// 피그마는 12.10 판이고 부품(Page, StepCard, Field, Button)은 12.15 결 값이라 입력칸과 오류 글씨는 부품 모양을 따른다(피그마는 진성민이 맞춤).
// 수달만 피그마대로 128(진성민 리뷰, PR #19).

import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, type TextInputInstance, View } from 'react-native';

import { useLogin, useLoginRunning } from '@/api/auth';
import { AccountHelpLinks } from '@/features/auth/parts/AccountHelpLinks';
import type { LoginResponse } from '@/types';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { toast } from '@/ui/toast';

import { styles } from './F1gLoginWithId.styles';
import { canSubmitLogin, isLoginFieldError, isSignupExpired, loginErrorText, routeAfterLogin, toLoginRequest } from './hooks/loginForm';
import { leaveLoginTo } from './hooks/restartAt';

/** 피그마 F1g 1649:462 수달 크기 */
const OTTER_WIDTH = 128;

/**
 * 로그인이 끝나면 갈 곳으로. 화면이 이미 닫혔어도 실행되므로(useLogin 설명) 화면 값을 쓰지 않는다.
 * 홈으로 갈 때만 「다른 기기의 로그인을 끊었어요」를 띄운다(PENDING 은 가입을 마저 하러 간다)
 */
function goAfterLogin(result: LoginResponse) {
  const next = routeAfterLogin(result);
  if (next === '/(tabs)/home' && result.replacedOtherDevice) toast('다른 기기의 로그인을 끊었어요');
  // 아래 F1a 까지 걷어, 로그인 뒤 뒤로 가기로 다시 보이지 않게 한다. 로그인 문이 막았던 화면이 있으면 홈 대신 그 화면으로(4.1.6)
  leaveLoginTo(next);
}

export function F1gLoginWithId() {
  const loginMutation = useLogin({ onLoggedIn: goAfterLogin });
  // 이 화면을 나갔다 다시 열었을 때 앞 로그인이 아직 돌고 있으면 그것도 잠금으로 본다
  const loginRunning = useLoginRunning();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  // 아이디 칸에서 「다음」을 누르면 비밀번호 칸으로 넘어간다
  const passwordRef = useRef<TextInputInstance>(null);
  // 화면이 다시 그려지기 전에 두 번 눌러도 요청은 한 번만 간다(busy 는 다시 그린 뒤에야 바뀐다)
  const sending = useRef(false);

  const busy = loginMutation.isPending || loginRunning;
  // 비밀번호 칸 아래 빨강은 아이디나 비밀번호가 틀렸을 때만(나머지는 submit 의 onError 토스트)
  const fieldError = loginMutation.isError && isLoginFieldError(loginMutation.error) ? loginErrorText(loginMutation.error) : undefined;
  const ready = canSubmitLogin(loginId, password);

  // 고치기 시작하면 빨강 표시를 지운다(피그마 「고쳐서 다시 로그인」)
  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    if (loginMutation.isError) loginMutation.reset();
  };

  const submit = () => {
    if (!ready || busy || sending.current) return;
    sending.current = true;
    // 갈 곳 이동은 useLogin 의 onLoggedIn(goAfterLogin)이 한다. 여기서는 잠금만 푼다
    loginMutation.mutate(toLoginRequest(loginId, password), {
      onSettled: () => {
        sending.current = false;
      },
      onError: (failure) => {
        if (!isLoginFieldError(failure)) toast(loginErrorText(failure));
        // 가입 기한이 지난 계정은 가입을 처음부터(명세). 이 화면을 F1b 로 바꿔, 뒤로 가면 F1a 가 나온다
        if (isSignupExpired(failure)) router.replace('/(auth)/signup');
      },
    });
  };

  // 로그인하는 동안은 화면을 떠나지 않게 한다: 뒤로 버튼(goBack), 안드로이드 뒤로 키(아래), iOS 밀어서 뒤로(Stack.Screen)
  useEffect(() => {
    if (!busy) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [busy]);

  // 로그인 중에는 열지 않는다. 열어 두면 로그인이 끝나면서 그 화면이 홈으로 덮인다
  const openFindAccount = () => {
    if (busy || sending.current) return;
    router.push('/(auth)/find');
  };
  // 피그마 F1g 는 언제나 뒤로 버튼이 있다. 돌아갈 화면이 없으면(주소로 바로 들어옴) 시작 화면 F1a 로 간다.
  // Page 기본값(router.canGoBack)은 처음 그릴 때 이전 값을 읽어 버튼이 빠질 때가 있어 직접 넘긴다
  const goBack = () => {
    if (busy || sending.current) return;
    if (router.canGoBack()) router.back();
    else router.replace('/(auth)/login');
  };

  return (
    <Page
      title="아이디로 로그인"
      onBack={goBack}
      footer={
        <View style={styles.footer}>
          <Button label="로그인" onPress={submit} disabled={!ready} busy={busy} />
          <AccountHelpLinks
            links={[
              { label: '아이디 찾기', onPress: openFindAccount },
              { label: '비밀번호 재설정', onPress: openFindAccount },
            ]}
          />
        </View>
      }
    >
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      <View style={styles.body}>
        <View style={styles.otterRow}>
          <Otter pose="peek" width={OTTER_WIDTH} />
        </View>
        <StepCard>
          <Field
            label="아이디"
            value={loginId}
            onChangeText={edit(setLoginId)}
            disabled={busy}
            inputProps={{
              autoCapitalize: 'none',
              autoCorrect: false,
              spellCheck: false,
              autoComplete: 'username',
              textContentType: 'username',
              returnKeyType: 'next',
              submitBehavior: 'submit',
              onSubmitEditing: () => passwordRef.current?.focus(),
            }}
          />
          <Field
            label="비밀번호"
            value={password}
            onChangeText={edit(setPassword)}
            error={fieldError}
            disabled={busy}
            inputRef={passwordRef}
            inputProps={{
              secureTextEntry: true,
              autoCapitalize: 'none',
              autoCorrect: false,
              spellCheck: false,
              autoComplete: 'current-password',
              textContentType: 'password',
              returnKeyType: 'go',
              onSubmitEditing: submit,
            }}
          />
        </StepCard>
      </View>
    </Page>
  );
}
