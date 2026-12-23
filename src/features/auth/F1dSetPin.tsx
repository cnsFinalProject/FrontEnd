// F1d PIN 정하고 가입 끝, 피그마 1208 프론트 1681:43(화면 1681:46, 조각 1681:540, 끝 1681:578, 12.10 흰 배경 새 판), 주인 탁유진
// 기능: F-USR-08-2 PIN 설정과 가입 완료(F-USR-01 ACTIVE). 들어오는 곳: F1c s4 「PIN 설정」.
// 구역(한 화면 단계형): s1 새 PIN(6자리 → 바로 s2) → s2 한 번 더(같으면 가입 완료 요청) → s3 가입 완료 → 「홈으로」 → a3 카카오 연동 권유.
// 알림창(F1dSetPin.dialogs): a1 쓸 수 없는 번호, a2 서로 다름, a3 카카오톡 연동(선택, 「연동하기」 F10c, 「나중에」 홈 F1e), a4 가입을 마치지 못함.
// API: 가입 완료 API-USR-08 PUT /me/pin(src/api/auth.ts). F1c 에서 고른 계좌와 동의(hooks/signupDraft)를 PIN 과 한 번에 보낸다.
//   되면 ACTIVE 와 일반 토큰을 저장한다. 실패하면 서버는 가입 대기 그대로라 a4 「다시 시도」는 같은 값으로 다시 보낸다.
// 쉬운 번호(같은 숫자 3번, 이어지는 숫자 3개, 생년월일)는 앱이 먼저 a1 로 막고(src/domain/pinRules), 서버도 PIN_POLICY 로 막는다.
//   생년월일은 내 정보(API-USR-19, 가입 대기도 됨)에서 읽는다.
// 숫자판은 공통 부품(src/ui/PinPad, usePinInput): 열 때마다 섞이고 6자리가 차면 바로 넘어간다. PIN 은 화면 상태에 두지 않고 ref 에만
//   두며, 가입을 마치거나 처음부터 하면 지운다. 로그, 주소, 저장소에 넣지 않는다.

import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCompleteSignup } from '@/api/auth';
import { isApiError } from '@/api/client';
import { useMe } from '@/api/user';
import { pinProblem } from '@/domain/pinRules';
import { ACCOUNT_AGAIN_TOAST, CONSENT_AGAIN_TOAST, FINISH_UNKNOWN_TOAST, finishFailure, ONBOARDING_BAR, SIGNUP_LOST_TOAST } from '@/domain/signup';
import { sessionGeneration } from '@/lib/session';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { PinPad } from '@/ui/PinPad';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';
import { usePinInput } from '@/ui/usePinInput';

import { A1PinNotAllowed, A2PinMismatch, A3KakaoLink, A4FinishFailed } from './F1dSetPin.dialogs';
import { COMPACT_HEIGHT, OTTER_DONE_WIDTH, styles, TIGHT_HEIGHT } from './F1dSetPin.styles';
import { leaveExpired, leaveForCurrentSession } from './hooks/leaveSignup';
import { clearSignupDraft, isCurrentSignupDraft, readSignupDraft, type SignupDraft } from './hooks/signupDraft';
import { AgainPinPlate, NewPinPlate } from './parts/PinStepPlates';
import { SignupDoneTile } from './parts/SignupDoneTile';
import { styles as parts } from './parts/SignupFinishParts.styles';

type Stage = 'first' | 'again' | 'done';
type Dialog = 'a1' | 'a2' | 'a3' | 'a4' | null;

const codeOf = (error: unknown) => (isApiError(error) ? error.code : undefined);
const statusOf = (error: unknown) => (isApiError(error) ? error.status : undefined);

/** F1c 로. F1c 에서 왔으면 뒤로(F1c 가 두 장 쌓이지 않게, 표가 없으면 F1c 는 s1 부터), 아니면 바꿔 끼운다 */
function backToAccount() {
  if (router.canGoBack()) router.back();
  else router.replace('/(auth)/account');
}

/** 가입을 마친 뒤 홈으로. 가입 화면들(F1a~F1d)은 스택에서 지운다 */
function goHome() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/(tabs)/home');
}

export function F1dSetPin() {
  const insets = useSafeAreaInsets();
  const windowHeight = useWindowDimensions().height;
  const [draft] = useState<SignupDraft | null>(() => readSignupDraft());
  const [stage, setStage] = useState<Stage>('first');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [doneName, setDoneName] = useState('');
  const me = useMe();
  const complete = useCompleteSignup();
  const once = useSingleFlight();
  /** s1 에서 정한 PIN. 화면 상태가 아니라 ref 에만 둔다 */
  const firstPin = useRef<string | null>(null);
  /** 보낼(보낸) PIN. a4 「다시 시도」가 같은 값으로 다시 보낸다 */
  const sentPin = useRef<string | null>(null);

  // F1c 를 거치지 않고 왔으면(앱을 다시 켬 등) 고른 계좌가 없으니 F1c 로
  useEffect(() => {
    if (!draft) backToAccount();
  }, [draft]);

  const forgetPins = () => {
    firstPin.current = null;
    sentPin.current = null;
  };

  const submit = useCallback(() => {
    once((done) => {
      const pin = sentPin.current;
      if (!draft || !pin) {
        done();
        return;
      }
      // 이 화면이 처음 읽은 표가 아직 지금 세션의 그 표인지 보낸 직전에 다시 본다(PR #37 코드레빗).
      // 세션이 바뀌었으면(다른 계정 로그인, 로그아웃) 이전 세션의 계좌와 동의를 새 세션으로 보내지 않는다
      if (!isCurrentSignupDraft(draft)) {
        forgetPins();
        setDialog(null);
        if (sessionGeneration() !== draft.generation) {
          toast(SIGNUP_LOST_TOAST);
          router.replace('/(auth)/login-id');
        } else {
          toast(ACCOUNT_AGAIN_TOAST);
          backToAccount();
        }
        done();
        return;
      }
      const sentIn = sessionGeneration();
      complete.mutate(
        { pin, pinConfirm: pin, candidateId: draft.account.accountRef, consents: draft.consents },
        {
          onSuccess: () => {
            // 보낸 PIN 이 요청 기록(variables)에 남지 않게 지운다(실패 때와 같음, PR #37 코드레빗)
            complete.reset();
            setDoneName(me.data?.name ?? '');
            forgetPins();
            clearSignupDraft();
            setDialog(null);
            setStage('done');
          },
          onError: (error) => {
            // 보낸 PIN 이 요청 기록(variables)에 남지 않게 지운다. 다시 시도는 sentPin ref 로 보낸다
            complete.reset();
            const failure = finishFailure(codeOf(error), statusOf(error));
            // 보낸 뒤 세션이 바뀌었으면(다른 계정 로그인, 로그아웃) 이전 가입의 오류로 새 세션의 화면을 옮기지 않는다.
            // 기한 지남은 아래에서 그 세션의 가입 전용 토큰만 지우고 같은 곳으로 간다(PR #37 코드레빗)
            if (failure !== 'expired' && sessionGeneration() !== sentIn) {
              forgetPins();
              clearSignupDraft();
              setDialog(null);
              leaveForCurrentSession();
              return;
            }
            if (failure === 'a4') {
              setDialog('a4');
              return;
            }
            setDialog(null);
            if (failure === 'a1') {
              forgetPins();
              setStage('first');
              setDialog('a1');
            } else if (failure === 'a2') {
              sentPin.current = null;
              setDialog('a2');
            } else if (failure === 'account' || failure === 'consent') {
              forgetPins();
              clearSignupDraft();
              // 약관이 바뀌었으면 F1c 가 돌아올 때 동의 목록을 다시 받는다(F1c 체크는 약관 ID 와 버전이라 바뀐 것만 꺼짐)
              toast(failure === 'consent' ? CONSENT_AGAIN_TOAST : ACCOUNT_AGAIN_TOAST);
              backToAccount();
            } else if (failure === 'expired') {
              forgetPins();
              clearSignupDraft();
              // 보낸 뒤 다른 계정으로 로그인했으면 그 토큰은 두고 그 계정이 갈 곳으로(가입 대기면 F1c, 아니면 홈, PR #37 코드레빗)
              leaveExpired(sentIn);
            } else if (failure === 'superseded') {
              // 다른 계정 세션이 이미 저장됨. 가입 전용 토큰으로 덮지 않고 그 계정이 갈 곳으로 둔다(가입 대기면 F1c, 아니면 홈)
              forgetPins();
              clearSignupDraft();
              leaveForCurrentSession();
            } else {
              // lost, unknown: 다시 보내지 않고 로그인으로 확인한다(마쳤으면 홈, 아니면 F1c 부터 이어감)
              forgetPins();
              clearSignupDraft();
              toast(failure === 'unknown' ? FINISH_UNKNOWN_TOAST : SIGNUP_LOST_TOAST, failure === 'unknown' ? { sub: SIGNUP_LOST_TOAST } : undefined);
              router.replace('/(auth)/login-id');
            }
          },
          onSettled: () => done(),
        },
      );
    });
  }, [complete, draft, me.data?.name, once]);

  const onPin = useCallback(
    (pin: string) => {
      if (stage === 'first') {
        if (pinProblem(pin, me.data?.birthDate) !== null) {
          setDialog('a1');
          return;
        }
        firstPin.current = pin;
        setStage('again');
        return;
      }
      if (stage !== 'again') return;
      if (pin !== firstPin.current) {
        setDialog('a2');
        return;
      }
      sentPin.current = pin;
      submit();
    },
    [me.data?.birthDate, stage, submit],
  );
  const input = usePinInput(onPin);
  const { clear } = input;

  // 차례가 바뀌면 점을 비운다(s1 → s2, a1 뒤 s1)
  useEffect(() => {
    clear();
  }, [stage, clear]);

  // 화면이 가려지면(위에 다른 화면이 열림) 들고 있던 PIN 과 점을 지우고 첫 PIN 부터 다시 받는다. 가입을 마친 뒤(done)는 그대로(PR #37 코드레빗)
  useFocusEffect(
    useCallback(
      () => () => {
        forgetPins();
        clear();
        // 가입을 마친 뒤의 카카오 연동 권유(a3)는 그대로 둔다
        setDialog((now) => (now === 'a3' ? now : null));
        setStage((now) => (now === 'done' ? now : 'first'));
      },
      [clear],
    ),
  );

  // 화면을 떠나면 들고 있던 PIN 을 지운다(요청 기록도)
  const { reset } = complete;
  useEffect(
    () => () => {
      forgetPins();
      reset();
    },
    [reset],
  );

  const retryFirst = () => {
    setDialog(null);
    forgetPins();
    clear();
    setStage('first');
  };
  const retryAgain = () => {
    setDialog(null);
    clear();
  };
  const pickAgain = () => {
    if (complete.isPending) return;
    setDialog(null);
    forgetPins();
    clearSignupDraft();
    backToAccount();
  };
  const linkKakao = () => {
    setDialog(null);
    goHome();
    // 아래에 내 정보(F10a)를 깐다. 없으면 뒤로 나간 뒤 내 정보 탭에 카카오 연결만 남는다(PR #83 리뷰와 같은 문제)
    router.push('/(tabs)/me/kakao', { withAnchor: true });
  };
  const later = () => {
    setDialog(null);
    goHome();
  };

  const goBack = () => {
    if (complete.isPending || stage === 'done') return;
    if (stage === 'again') {
      retryFirst();
      return;
    }
    forgetPins();
    backToAccount();
  };

  // 안드로이드 뒤로 키: s2 는 s1 로, 보내는 중, 알림창이 떠 있을 때(알림창이 받음), 가입을 마친 뒤에는 막는다.
  // 이 화면이 앞에 있을 때만 듣는다(뒤에 깔린 F1c 가 같이 받지 않게, PR #37 리뷰)
  const pending = complete.isPending;
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (pending || dialog !== null || stage === 'done') return true;
        if (stage === 'again') {
          goBack();
          return true;
        }
        forgetPins();
        return false;
      });
      return () => sub.remove();
      // goBack, forgetPins 는 ref 와 stage, 보내는 중만 읽는다
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pending, dialog, stage]),
  );

  if (stage === 'done' && draft) {
    return (
      <View style={[styles.doneRoot, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Stack.Screen options={{ gestureEnabled: false }} />
        <ScrollView contentContainerStyle={styles.doneScroll}>
          <View style={parts.doneHead}>
            <Otter pose="handsUp" width={OTTER_DONE_WIDTH} place="center" />
            <Text style={parts.doneLead} accessibilityRole="header">
              가입을 마쳤어요
            </Text>
            <Text style={parts.doneSub}>이제 가족, 친구와 약속을 맺을 수 있어요</Text>
          </View>
          <View style={styles.donePlate}>
            <SignupDoneTile name={doneName} account={draft.account} />
          </View>
        </ScrollView>
        <View style={styles.doneFooter}>
          <Button label="홈으로" onPress={() => setDialog('a3')} />
        </View>
        <A3KakaoLink visible={dialog === 'a3'} onLink={linkKakao} onLater={later} />
      </View>
    );
  }

  const turn = stage === 'again' ? 'again' : 'first';
  // 낮은 화면은 수달 머리(s2 는 접힌 s1 판도)를 빼서 지금 차례 판의 점이 숫자판 위에 늘 보이게 한다.
  // 화면 높이가 아니라 안전 영역(위 상태 표시줄, 아래 제스처 막대)을 뺀 높이로 잰다(PR #37 리뷰)
  const usableHeight = windowHeight - insets.top - insets.bottom;
  const compact = usableHeight < COMPACT_HEIGHT[turn];
  // 더 낮은 화면(320x568 등)은 위 단계 막대도 뺀다
  const tight = usableHeight < TIGHT_HEIGHT;
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ gestureEnabled: stage === 'first' && !complete.isPending }} />
      <Page title="PIN 설정" onBack={goBack} progress={tight ? undefined : <StepProgress steps={ONBOARDING_BAR} current={2} />}>
        <View style={[styles.body, tight && styles.bodyTight]}>
          {compact ? null : (
            <BubbleHeader otter="pin" lead={{ kind: 'note', text: '마지막 단계예요' }} title={'송금할 때 쓸 PIN을\n설정해 주세요'} />
          )}
          {/* 낮은 화면의 s2 는 접힌 s1 판도 빼서 「한 번 더」 점이 숫자판 위에 보이게 한다 */}
          {compact && turn === 'again' ? null : <NewPinPlate turn={turn} filled={input.filled} />}
          <AgainPinPlate turn={turn} filled={input.filled} />
        </View>
      </Page>
      <PinPad input={input} disabled={complete.isPending || dialog !== null || !draft} bottomHint="6자리가 다 들어가면 바로 넘어가요" />

      <A1PinNotAllowed visible={dialog === 'a1'} onRetry={retryFirst} />
      <A2PinMismatch visible={dialog === 'a2'} onRetry={retryAgain} />
      <A4FinishFailed visible={dialog === 'a4'} busy={complete.isPending} onRetry={submit} onPickAgain={pickAgain} />
    </View>
  );
}
