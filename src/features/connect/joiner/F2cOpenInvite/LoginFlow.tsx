// F2c s1 로그인 전 초대 안내 → s1b 로그인하고 초대 열기(API-USR-11), 피그마 1208 프론트 F2c 1258:26035, 주인 진성민
// 로그인 요청, 칸 규칙, 오류 글은 F1g(탁유진)의 것을 그대로 쓴다: 틀리면 비밀번호 칸 아래 빨강, 그 밖은 토스트.
// 로그인이 끝나면 F2cOpenInvite 가 같은 주소에서 s2 로 잇는다. 가입을 덜 마친 계정이면 남은 가입 단계(F1c)로 간다.

import { usePreventRemove, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, type TextInputInstance, View } from 'react-native';

import { useLogin, useLoginRunning } from '@/api/auth';
import { canSubmitLogin, isLoginFieldError, loginErrorText, routeAfterLogin, toLoginRequest } from '@/features/auth/hooks/loginForm';
import { AccountHelpLinks } from '@/features/auth/parts/AccountHelpLinks';
import { useAliveRef } from '@/lib/useAliveRef';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';

import { CONNECT_STEPS } from '../../shared/connectSteps';
import { styles } from './F2cOpenInvite.styles';
import { noteSignupSession } from './hooks/openSession';
import { TITLE } from './InviteMessage';
import { S1LoginFirst } from './S1LoginFirst';

type Props = {
  onLoggedIn: () => void;
  /** 가입 화면으로 떠나기 직전. 초대를 읽기 시작하지 않게 한다 */
  onLeave: () => void;
};

export function LoginFlow({ onLoggedIn, onLeave }: Props) {
  const router = useRouter();
  const navigateOnce = useNavigateOnce();
  const once = useSingleFlight();
  // 로그인 성공은 화면이 닫힌 뒤에도 불린다(useLogin). 그때는 옮기지 않고, 가입을 덜 마친 계정이면 적어 두어 다시 열 때 F1c 로 보낸다
  const alive = useAliveRef();
  const login = useLogin({
    onLoggedIn: (result) => {
      const next = routeAfterLogin(result);
      if (!alive.current) {
        if (next !== '/(tabs)/home') noteSignupSession();
        return;
      }
      if (next === '/(tabs)/home') {
        if (result.replacedOtherDevice) toast('다른 기기의 로그인을 끊었어요');
        onLoggedIn();
        return;
      }
      onLeave();
      disablePrevention();
      if (router.canDismiss()) router.dismissAll();
      router.replace(next);
    },
  });
  // 이 화면을 나갔다 다시 열었을 때 앞 로그인이 아직 돌고 있으면 그것도 잠금으로 본다
  const loginRunning = useLoginRunning();
  const running = login.isPending || loginRunning;
  // 로그인이 끝나고 s2 나 F1c 로 바뀌기 전 짧은 틈에도 다시 누르지 못하게. 로그인이 남지 않아 여기 머물면 F2cOpenInvite 가 이 화면을 새로 그려 푼다
  const busy = running || login.isSuccess;

  const [open, setOpen] = useState(false);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const passwordRef = useRef<TextInputInstance>(null);
  const ready = canSubmitLogin(loginId, password);
  const fieldError = login.isError && isLoginFieldError(login.error) ? loginErrorText(login.error) : undefined;

  // 고치기 시작하면 빨강 표시를 지운다
  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    if (login.isError) login.reset();
  };
  const submit = () => {
    if (!ready || busy) return;
    once((done) =>
      login.mutate(toLoginRequest(loginId, password), {
        onSettled: done,
        onError: (error) => {
          if (!isLoginFieldError(error)) toast(loginErrorText(error));
        },
      }),
    );
  };

  // 로그인하는 동안은 떠나지 않는다(F1g 와 같게)
  const disablePrevention = usePreventRemove(Platform.OS !== 'web' && running, () => undefined);
  // 알림에서 바로 열었으면 돌아갈 화면이 없어 시작 화면 F1a 로
  const onBack = () => {
    if (!busy) navigateOnce(() => (router.canGoBack() ? router.back() : router.replace('/(auth)/login')));
  };
  const openFindAccount = () => {
    if (!busy) navigateOnce(() => router.push('/(auth)/find'));
  };

  return (
    <Page
      title={TITLE}
      progress={<StepProgress steps={CONNECT_STEPS} current={0} />}
      onBack={onBack}
      footer={
        open ? (
          <Button label="로그인하고 초대 열기" onPress={submit} disabled={!ready} busy={busy} />
        ) : (
          <Button label="로그인하기" onPress={() => setOpen(true)} busy={busy} />
        )
      }
    >
      <View style={styles.body}>
        {open ? (
          // 피그마 s1b 는 말풍선 없이 판부터다. 키보드가 떠도 비밀번호 칸이 보이게 하는 데도 이쪽이 낫다
          <S1LoginFirst>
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
            <AccountHelpLinks
              links={[
                { label: '아이디 찾기', onPress: openFindAccount },
                { label: '비밀번호 재설정', onPress: openFindAccount },
              ]}
            />
          </S1LoginFirst>
        ) : (
          <>
            {/* 피그마의 「이하린 님, 초대가 왔어요」에서 받는 사람 이름은 뺀다(로그인 전에는 앱도 모름, F-CTR-08) */}
            <BubbleHeader otter="peek" lead={{ kind: 'note', text: '초대가 왔어요' }} title={'로그인하면\n열 수 있어요'} />
            <S1LoginFirst />
          </>
        )}
      </View>
    </Page>
  );
}
