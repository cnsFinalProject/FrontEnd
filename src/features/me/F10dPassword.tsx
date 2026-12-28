// F10d 비밀번호 바꾸기, 피그마 1208 프론트 12.10 판 1649:674(화면 1649:677), 주인 탁유진
// 판 1 「지금 비밀번호」: 칸 → 「확인하기」(API-USR-24, CHANGE_PASSWORD) → 맞으면 「확인됐어요」, 틀리면 a1.
//   확인 시점은 칸 아래 「확인하기」를 누를 때(12.17 결정). 지금 비밀번호를 고치면 받은 확인을 버린다.
// 판 2 「새 비밀번호」: 규칙 알약 4개(F1h 와 같은 부품), 「한 번 더」, 지금 것과 같으면 칸 아래 빨간 글(12.17 결정).
// 「비밀번호 바꾸기」(API-USR-21)는 조건 4개가 다 맞아야 켜진다. 되면 모든 기기에서 로그아웃되어 완료 창 → F1a.
// 「지금 비밀번호가 기억 안 나요」와 a1 「비밀번호 다시 설정」은 F1h s1(계정 찾기)로 간다(12.17 결정, 피그마의 F1k 는 없어짐).
// 확인 토큰(5분, 한 번)은 화면 메모리에만 둔다(주소, 저장소, 로그에 넣지 않음).
// 보내는 중에는 앱 뒤로 버튼, 안드로이드 뒤로, iOS 밀기로 떠나지 않는다(성공 창과 로그인 이동을 놓치지 않게). 웹 브라우저 뒤로는 가로채지 않는다.

import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, Text, View, type TextInputInstance } from 'react-native';

import { useChangePassword } from '@/api/auth';
import { isApiError } from '@/api/client';
import { canChangePassword, changePasswordRejection, isResultUnknown, newPasswordProblem } from '@/domain/accountManage';
import { PasswordRules } from '@/features/auth/F1hFindAccount/parts/PasswordRules';
import { returnToLogin } from '@/lib/sessionEnd';
import { usePreventRemove } from '@/lib/usePreventRemove';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';

import { A1WrongCurrent, DoneChanged } from './F10dPassword.dialogs';
import { styles } from './F10dPassword.styles';
import { usePasswordCheck } from './hooks/usePasswordCheck';
import { MePlate } from './parts/MePlate';
import { OkLine } from './parts/OkLine';
import { PasswordInput } from './parts/PasswordInput';

const STEPS = ['지금 비밀번호', '새 비밀번호'] as const;
const MISMATCH = '새 비밀번호와 달라요, 다시 입력해 주세요';

/** from=change: 로그인한 채 왔으므로 F1h 가 로그인 화면 대신 이 화면으로 돌려보낸다(4.2.2) */
function goFindAccount() {
  router.push({ pathname: '/(auth)/find', params: { from: 'change' } });
}

export function F10dPassword() {
  const verify = usePasswordCheck('CHANGE_PASSWORD');
  const change = useChangePassword();
  const once = useSingleFlight();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  /** 「비밀번호 바꾸기」를 눌렀거나 칸을 다 썼으면 칸 아래 글을 보인다 */
  const [tried, setTried] = useState(false);
  const [changed, setChanged] = useState(false);
  /** 서버가 새 비밀번호를 거절한 까닭(API-USR-21). 그 칸을 고치거나 다시 보내면 지운다 */
  const [rejected, setRejected] = useState<{ field: 'next' | 'confirm'; text: string } | null>(null);
  const nextRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const busy = verify.checking || change.isPending;
  const checked = verify.checked !== null;
  const problem = newPasswordProblem(next, current, tried || next.length >= 8);
  const confirmWrong = confirm.length > 0 && confirm !== next && (tried || confirm.length >= next.length);
  const confirmOk = confirm.length > 0 && confirm === next && problem === null && next.length > 0;
  const ready = canChangePassword({ checked, current, next, confirm });
  // 보내는 중에는 화면을 떠나지 않는다(빈 콜백 = 막기만)
  usePreventRemove(Platform.OS !== 'web' && busy, () => undefined);

  const checkCurrent = () => verify.check(current, () => nextRef.current?.focus());

  const editCurrent = (value: string) => {
    setCurrent(value);
    // 확인한 비밀번호와 달라지면 받은 확인을 버린다(다시 확인해야 바꿀 수 있다)
    if (checked) verify.forget();
  };

  const retryCurrent = () => {
    verify.closeWrong();
    setCurrent('');
  };

  const resetInstead = () => {
    verify.closeWrong();
    goFindAccount();
  };

  // 확인이 끝났거나 서버가 토큰을 거절하면 지금 비밀번호부터 다시
  const askCheckAgain = (title: string) => {
    verify.forget();
    toast(title, { sub: '지금 비밀번호를 다시 확인해 주세요' });
  };

  const submit = () =>
    once((done) => {
      if (busy) return done();
      if (!ready) {
        setTried(true);
        return done();
      }
      setRejected(null);
      const pass = verify.take();
      if (!pass) {
        askCheckAgain('확인한 지 오래됐어요');
        return done();
      }
      change.mutate(
        { verificationToken: pass.token, newPassword: next, newPasswordConfirm: confirm },
        {
          onSuccess: () => setChanged(true),
          onError: (error) => {
            const code = isApiError(error) ? error.code : undefined;
            const rejection = changePasswordRejection(code);
            if (code === 'VERIFICATION_TOKEN_INVALID') askCheckAgain('확인한 지 오래됐어요');
            else if (isResultUnknown(code)) {
              // 바뀌었을 수도 있다(끊김, 시간 넘김, Gateway 504). 같은 토큰으로 다시 보내지 않고 처음 확인부터 하게 한다
              askCheckAgain('비밀번호가 바뀌었는지 확인하지 못했어요');
            } else if (rejection) {
              // 앱 규칙은 통과했는데 서버가 거절했다. 까닭을 그 칸 아래에 보인다
              setTried(true);
              setRejected(rejection);
            } else toast(isApiError(error) ? error.message : '잠시 뒤 다시 해 주세요.');
          },
          onSettled: () => done(),
        },
      );
    });

  const goBack = () => {
    if (busy) return;
    if (changed) returnToLogin();
    else router.dismissTo('/(tabs)/me');
  };

  return (
    <Page
      title="비밀번호 바꾸기"
      onBack={goBack}
      progress={<StepProgress steps={STEPS} current={checked ? 1 : 0} />}
      footer={<Button label="비밀번호 바꾸기" onPress={submit} disabled={!ready} busy={change.isPending} />}
    >
      <View style={styles.head}>
        <BubbleHeader otter="laptopPassword" otterSide="right" lead={{ kind: 'note', text: '내 정보' }} title="비밀번호를 바꿔요" />
      </View>
      <View style={styles.plates}>
        <MePlate title="지금 비밀번호" index={1}>
          <View style={styles.block}>
            <PasswordInput
              kind="current"
              value={current}
              onChangeText={editCurrent}
              disabled={busy}
              returnKeyType="next"
              onSubmit={checked ? () => nextRef.current?.focus() : checkCurrent}
            />
            {checked ? <OkLine text="확인됐어요" /> : null}
          </View>
          {checked ? null : (
            <Button kind="white" label="확인하기" onPress={checkCurrent} disabled={current.length === 0 || change.isPending} busy={verify.checking} />
          )}
          <Pressable
            onPress={goFindAccount}
            disabled={busy}
            style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}
            accessibilityRole="link"
            accessibilityHint="계정 찾기로 가요"
          >
            <Text style={styles.linkText}>지금 비밀번호가 기억 안 나요</Text>
          </Pressable>
        </MePlate>

        <MePlate title="새 비밀번호" index={2}>
          <View style={styles.block}>
            <PasswordInput
              kind="new"
              value={next}
              onChangeText={(value) => {
                setNext(value);
                setTried(false);
                setRejected(null);
              }}
              error={problem ?? (rejected?.field === 'next' ? rejected.text : undefined)}
              disabled={change.isPending}
              returnKeyType="next"
              onSubmit={() => confirmRef.current?.focus()}
              inputRef={nextRef}
            />
            <PasswordRules password={next} showMissing={tried} look="solid" />
          </View>
          <View style={styles.block}>
            <PasswordInput
              kind="new"
              label="한 번 더"
              value={confirm}
              onChangeText={(value) => {
                setConfirm(value);
                setTried(false);
                setRejected(null);
              }}
              error={confirmWrong ? MISMATCH : rejected?.field === 'confirm' ? rejected.text : undefined}
              disabled={change.isPending}
              returnKeyType="go"
              onSubmit={submit}
              inputRef={confirmRef}
            />
            {confirmOk && rejected === null ? <OkLine text="같아요" /> : null}
          </View>
          <Text style={styles.note}>바꾸면 모든 기기에서 로그아웃돼요</Text>
        </MePlate>
      </View>
      <A1WrongCurrent visible={verify.wrong} onRetry={retryCurrent} onReset={resetInstead} />
      <DoneChanged visible={changed} onLogin={() => returnToLogin()} />
    </Page>
  );
}
