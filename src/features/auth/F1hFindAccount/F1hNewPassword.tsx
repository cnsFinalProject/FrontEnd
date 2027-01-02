// F1h 이어서 새 비밀번호 설정, 피그마 1208 프론트 1649:816(12.10 흰 배경 새 판), 로그인 전 화면(역할 없음), 주인 탁유진
// 기능: F-USR-04-2 비밀번호 재설정. API: API-USR-18 POST /auth/password/reset(src/api/auth.ts). 바꾸면 그 계정의 모든 기기가 로그아웃된다.
// 구역: s1 새 비밀번호 → 「비밀번호 변경」 → s2 재설정 완료 → 「로그인 화면」 → F1g s1.
// 규칙(8자 이상, 영문 소문자, 숫자, 특수문자)은 알약 4개로 바로 보이고, 보내려 할 때 어긋나면 칸과 알약이 빨강(1649:979, 1649:998).
// 알림창: 지금 비밀번호와 같음 a1, 본인인증 없이 들어옴 a2(재설정 표가 없거나 5분이 지남, 또는 서버가 토큰을 받지 않음).
// 재설정 표(토큰)는 F1h 가 메모리에 둔 것만 쓴다(hooks/resetTicket.ts). 주소에는 흐름 번호(flow)만 오고, 그 흐름의 표만 읽고 지운다.
// 새로고침하면 표가 없어져 a2 가 뜬다. 로그인한 채 왔다는 표시(from=change)는 F1h 로 돌아갈 때 그대로 넘긴다(4.2.2).
// 보내는 중에는 안드로이드 뒤로, iOS 밀기로 떠나지 않는다(F10d 와 같음). s2 에서 뒤로는 모두 「로그인 화면」과 같다(로그인이 풀린 채 내 정보로 돌아가지 않게).
// 웹 브라우저 뒤로는 가로채지 않고, s2 가 사라진 뒤 로그인으로 옮긴다.

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { useResetPassword } from '@/api/auth';
import { isApiError } from '@/api/client';
import { dotDateOf } from '@/domain/dates';
import { isPasswordValid, passwordProblem } from '@/domain/passwordRules';
import { usePreventRemove } from '@/lib/usePreventRemove';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { CheckMark } from '@/ui/Marks';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { StepProgress } from '@/ui/StepProgress';
import { colors, size } from '@/ui/theme';
import { toast } from '@/ui/toast';

import { leaveAuthTo } from '../hooks/restartAt';
import { A1SamePassword, A2NeedIdentity } from './F1hNewPassword.dialogs';
import { styles } from './F1hNewPassword.styles';
import { clearResetTicket, readResetTicket } from './hooks/resetTicket';
import { PassChip } from './parts/PassChip';
import { PasswordRules } from './parts/PasswordRules';
import { styles as tileStyles } from './parts/FoundPlates.styles';

const STEPS = ['본인인증', '아이디 확인', '비밀번호'] as const;
const MISMATCH = '새 비밀번호와 달라요, 다시 입력해 주세요';
/** 피그마 s2 만세 수달 184 */
const OTTER_DONE_WIDTH = 184;

/** 비밀번호를 바꾸면 로그인이 끝난다. 로그인한 채 들어왔을 때(F10d) 내 정보가 아래에 남지 않게 걷고, F1a 위에 F1g 를 연다. 받은 초대(F2c)에서 왔으면 초대는 남는다 */
function goLogin() {
  leaveAuthTo('/(auth)/login');
  router.push('/(auth)/login-id');
}

export function F1hNewPassword() {
  // 들어올 때 한 번 읽는다. 없으면 a2
  const { flow, from } = useLocalSearchParams<{ flow?: string; from?: string }>();
  const [ticket] = useState(() => readResetTicket(flow));
  const [needIdentity, setNeedIdentity] = useState(ticket === null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [tried, setTried] = useState(false);
  const [same, setSame] = useState(false);
  const [changedAt, setChangedAt] = useState<number | null>(null);
  // 표 지우기는 훅 옵션에 둔다. 응답 전에 화면을 떠나도 성공하면 지워진다
  const reset = useResetPassword({ onReset: () => clearResetTicket(ticket?.flow) });
  const busy = reset.isPending;
  const done = changedAt !== null;

  // 보내는 중에는 막기만 하고, s2 에서는 로그인으로 보낸다. 스스로 떠날 때는 막기를 끄고 옮긴다(F10f 와 같은 방식)
  const [leaving, setLeaving] = useState(false);
  /** 비밀번호를 바꿨고 아직 로그인으로 옮기지 않았는지. 한 번만 옮기게 바로 읽는다 */
  const owesLogin = useRef(false);
  const disablePrevention = usePreventRemove(Platform.OS !== 'web' && !leaving && (busy || done), () => {
    if (done) leave();
  });

  function leave() {
    if (!owesLogin.current) return;
    owesLogin.current = false;
    setLeaving(true);
    disablePrevention();
    goLogin();
  }

  // 웹 브라우저 뒤로는 막을 수 없어, s2 가 사라진 다음 옮긴다. 한 차례 미루는 것은 걷을 겹 수를 바뀐 이동 상태로 세기 위해서다
  useEffect(
    () => () => {
      if (Platform.OS === 'web' && owesLogin.current) setTimeout(goLogin, 0);
    },
    [],
  );

  const problem = tried || password.length >= 8 ? passwordProblem(password) : null;
  const confirmWrong = confirm.length > 0 && confirm !== password && (tried || confirm.length >= password.length);
  const confirmOk = confirm.length > 0 && confirm === password && isPasswordValid(password);

  const goFind = () => router.replace(from === 'change' ? { pathname: '/(auth)/find', params: { from } } : '/(auth)/find');
  /** a2: 아래에 있는 F1h 로 돌아가 처음부터 다시. 새로 쌓지 않아 끝난 F1h 가 뒤로에 남지 않는다. again 이 바뀌면 F1h 를 새로 그린다(app/(auth)/find.tsx) */
  const findAgain = () => {
    setNeedIdentity(false);
    clearResetTicket(ticket?.flow);
    router.dismissTo({ pathname: '/(auth)/find', params: { from, again: flow ?? 'new' } });
  };

  // 버튼과 키보드 「완료」를 같은 순간 눌러도 한 번만 보낸다(isPending 은 다음 그리기에서야 바뀜). 끝나면(성공, 실패) 푼다
  const once = useSingleFlight();
  const submit = () =>
    once((done) => {
      if (busy || !ticket) return done();
      if (!isPasswordValid(password) || confirm !== password) {
        setTried(true);
        return done();
      }
      reset.mutate(
        { verificationToken: ticket.token, newPassword: password, newPasswordConfirm: confirm },
        {
          onSuccess: () => {
            owesLogin.current = true;
            setChangedAt(Date.now());
          },
          onError: (error) => {
            const code = isApiError(error) ? error.code : undefined;
            if (code === 'PASSWORD_SAME_AS_BEFORE') setSame(true);
            else if (code === 'VERIFICATION_TOKEN_INVALID') {
              clearResetTicket(ticket.flow);
              setNeedIdentity(true);
            } else if (code === 'PASSWORD_POLICY' || code === 'PASSWORD_CONFIRM_MISMATCH') setTried(true);
            else toast(isApiError(error) ? error.message : '잠시 뒤 다시 해 주세요.');
          },
          onSettled: () => done(),
        },
      );
    });

  // a1 「다시 설정하기」: 새 비밀번호 칸 비우고 s1
  const retry = () => {
    setSame(false);
    setPassword('');
    setConfirm('');
    setTried(false);
  };

  const goBack = () => {
    if (busy) return;
    if (done) leave();
    else if (router.canGoBack()) router.back();
    else goFind();
  };

  const footer = done ? (
    <Button label="로그인 화면" onPress={leave} />
  ) : (
    <Button label="비밀번호 변경" onPress={submit} disabled={!ticket || password.length === 0 || confirm.length === 0} busy={busy} />
  );

  return (
    <Page title="비밀번호 재설정" onBack={goBack} progress={<StepProgress steps={STEPS} current={done ? STEPS.length : 2} />} footer={footer}>
      <View style={styles.body}>
        {!done ? (
          <>
            <BubbleHeader otter="laptopPassword" title="비밀번호 재설정" />
            {ticket ? (
              <StepCard header={{ index: 1, total: 2, title: '새 비밀번호' }}>
                <View style={[tileStyles.tile, styles.idTile]}>
                  <Text style={tileStyles.lineKey}>아이디</Text>
                  <Text style={[tileStyles.lineStrong, styles.idValue]}>{ticket.maskedLoginId}</Text>
                  <PassChip text="본인인증 완료" />
                </View>
                <Field
                  label="새 비밀번호"
                  value={password}
                  onChangeText={(value) => {
                    setPassword(value);
                    setTried(false);
                  }}
                  error={problem ?? undefined}
                  disabled={busy}
                  inputProps={{
                    secureTextEntry: true,
                    autoCapitalize: 'none',
                    autoCorrect: false,
                    spellCheck: false,
                    autoComplete: 'new-password',
                    textContentType: 'newPassword',
                    returnKeyType: 'next',
                  }}
                />
                <PasswordRules password={password} showMissing={tried} />
                <View style={styles.confirmBlock}>
                  <Field
                    label="새 비밀번호 확인"
                    value={confirm}
                    onChangeText={(value) => {
                      setConfirm(value);
                      setTried(false);
                    }}
                    error={confirmWrong ? MISMATCH : undefined}
                    disabled={busy}
                    inputProps={{
                      secureTextEntry: true,
                      autoCapitalize: 'none',
                      autoCorrect: false,
                      spellCheck: false,
                      autoComplete: 'new-password',
                      textContentType: 'newPassword',
                      returnKeyType: 'go',
                      onSubmitEditing: submit,
                    }}
                  />
                  {confirmOk ? (
                    <View style={styles.sameRow}>
                      <CheckMark size={size.checkIcon} color={colors.ok} />
                      <Text style={styles.sameText}>똑같아요</Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.notice}>
                  <View style={styles.noticeDot} />
                  <Text style={styles.noticeText}>바꾸면 다른 기기에서는 로그아웃돼요</Text>
                </View>
              </StepCard>
            ) : null}
          </>
        ) : (
          <>
            <View style={styles.otterRow}>
              <Otter pose="handsUp" width={OTTER_DONE_WIDTH} />
            </View>
            <StepCard header={{ index: 2, total: 2, title: '재설정 완료' }} title="비밀번호를 바꿨어요">
              <View style={tileStyles.tile}>
                <View style={tileStyles.line}>
                  <Text style={tileStyles.lineKey}>아이디</Text>
                  <Text style={tileStyles.lineStrong}>{ticket?.maskedLoginId ?? ''}</Text>
                </View>
                <View style={tileStyles.divider} />
                <View style={tileStyles.line}>
                  <Text style={tileStyles.lineKey}>바꾼 날</Text>
                  <Text style={tileStyles.lineStrong}>{changedAt === null ? '' : dotDateOf(changedAt)}</Text>
                </View>
              </View>
            </StepCard>
          </>
        )}
      </View>
      <A1SamePassword visible={same} onRetry={retry} />
      <A2NeedIdentity visible={needIdentity} onFindAccount={findAgain} />
    </Page>
  );
}
