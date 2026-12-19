// F1j 새 PIN 설정(PIN 다시 정하기), 피그마 1208 프론트 12.10 흰 배경 새 판 1681:181(화면 1681:287, 1681:184, 완료 조각 1681:655), 주인 탁유진
// 기능: F-USR-09 PIN 잊음, 5번 틀려 잠김 풀기. API: 본인인증 API-USR-16(RESET_PIN, 회원 로그인) → API-USR-10 POST /me/pin/reset(src/api/pin.ts).
// 들어오는 곳: F1i 「PIN을 잊었어요」, a2 「새 PIN 설정」, F10g 「PIN을 잊었어요」(주소 from=change).
// 구역(한 화면 단계형): s1 본인인증 → s2 새 PIN(6자리 → 바로 s3) → s3 한 번 더(같으면 저장) → s4 완료 「확인」.
//   「확인」은 온 곳으로 돌아간다(12.19 결정): F1i(송금, 갚기)에서 왔으면 그 화면, F10g 에서 왔으면 내 정보 F10a.
// 본인인증은 포트원 창이다(12.19 결정, F1b, F1h 와 같음. src/lib/identity.ts). 시안의 인증번호 칸과 a1 「인증번호가 맞지 않아요」는 없다.
//   모바일 웹은 인증 앱으로 갔다가 이 주소로 돌아와 이어서 부른다(useIdentityReturn). 창을 마친 ID 는 화면에 두고,
//   API-USR-16 만 실패하면(503 등) 창 없이 같은 ID 로 다시 확인한다.
// 확인 토큰(5분, 한 번)은 화면 메모리에만 둔다(주소, 저장소, 로그에 넣지 않음). 4분 40초가 지나면 쓰지 않고 본인인증부터 다시.
// 알림창(F1jResetPin.dialogs): a2 쓸 수 없는 번호(앱 검사, PIN_POLICY, PIN_SAME_AS_BEFORE), a3 서로 다름.
// 되면 틀린 횟수가 0 이 되고 남아 있던 승인 토큰은 서버가 모두 버린다. 원래 하던 송금이나 갚기는 F1i 에서 PIN 부터 새로 받는다.
// 숫자판은 공통 부품(PinPad, usePinInput). PIN 은 화면 상태에 두지 않고 ref 에만 두며, 화면이 가려지거나 떠나면 지운다.

import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isApiError, USE_MOCK } from '@/api/client';
import { useResetPin, useVerifyResetPin } from '@/api/pin';
import { useMe } from '@/api/user';
import { isResultUnknown, passwordCheckAlive } from '@/domain/accountManage';
import {
  PIN_MAYBE_CHANGED_SUB,
  PIN_MAYBE_CHANGED_TEXT,
  pinSaveFailure,
  PIN_RETRY_TEXT,
  RESET_IDENTITY_MISMATCH_TEXT,
  RESET_VERIFY_EXPIRED_TEXT,
} from '@/domain/pinCheck';
import { pinProblem } from '@/domain/pinRules';
import { CAN_SKIP_IDENTITY, IDENTITY_FAILED_TEXT, startIdentityVerification, testIdentityId } from '@/lib/identity';
import { TEST_IDENTITY_PREFIX } from '@/lib/identityReturn';
import { useAliveRef } from '@/lib/useAliveRef';
import { useIdentityReturn } from '@/lib/useIdentityReturn';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { PinPad } from '@/ui/PinPad';
import { StepCard } from '@/ui/StepCard';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';
import { usePinInput } from '@/ui/usePinInput';

import { IdentityPlate } from '../F1hFindAccount/parts/IdentityPlate';
import { AgainPinPlate, NewPinPlate } from '../parts/PinStepPlates';
import { styles as parts } from '../parts/SignupFinishParts.styles';
import { A2PinNotAllowed, A3PinMismatch } from './F1jResetPin.dialogs';
import { COMPACT_HEIGHT, OTTER_DONE_WIDTH, styles } from './F1jResetPin.styles';

type Stage = 'verify' | 'first' | 'again' | 'done';
type Dialog = 'a2' | 'a3' | null;

const STEPS = ['본인인증', '새 PIN', '한 번 더'] as const;
const STEP_INDEX: Record<Stage, number> = { verify: 0, first: 1, again: 2, done: 2 };
const NEW_PIN_HINT = '정한 PIN은 송금하고 갚을 때 써요';

const errorCode = (error: unknown) => (isApiError(error) ? error.code : undefined);
const errorText = (error: unknown) => (isApiError(error) ? error.message : PIN_RETRY_TEXT);

/** 온 곳이 없으면(주소로 바로 열었을 때) 홈으로 */
function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/home');
}

export function F1jResetPin() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const insets = useSafeAreaInsets();
  const windowHeight = useWindowDimensions().height;
  const me = useMe();
  const verifyRequest = useVerifyResetPin();
  const reset = useResetPin();
  const once = useSingleFlight();
  const alive = useAliveRef();
  const [stage, setStage] = useState<Stage>('verify');
  const [dialog, setDialog] = useState<Dialog>(null);
  /** 포트원 창을 여는 중 */
  const [opening, setOpening] = useState(false);
  /** 창을 마친 본인인증 ID. 있으면 「본인인증 완료」, 버튼은 「본인인증 확인」(창 없이 서버 확인만 다시) */
  const [verifiedId, setVerifiedId] = useState<string | null>(null);
  /** 저장이 실패해 점을 비울 때 올린다 */
  const [turn, setTurn] = useState(0);
  /** API-USR-16 이 준 RESET_PIN 확인 토큰과 받은 때. 화면 메모리에만 */
  const ticket = useRef<{ token: string; checkedAt: number } | null>(null);
  /** s2 에서 정한 PIN. 화면 상태가 아니라 ref 에만 둔다 */
  const firstPin = useRef<string | null>(null);
  /** 이 확인 토큰으로 보낸 새 PIN 응답을 못 받은 적이 있음(서버에서는 정해졌을 수 있음) */
  const unsure = useRef(false);

  const busy = opening || verifyRequest.isPending || reset.isPending;
  const test = USE_MOCK || (verifiedId?.startsWith(TEST_IDENTITY_PREFIX) ?? false);

  /** 본인인증부터 다시(확인 토큰이 끝났거나 서버가 받지 않음) */
  const expire = () => {
    unsure.current = false;
    ticket.current = null;
    firstPin.current = null;
    setVerifiedId(null);
    setDialog(null);
    setStage('verify');
    toast(RESET_VERIFY_EXPIRED_TEXT);
  };

  /** 창을 마친 ID 로 RESET_PIN 확인 토큰을 받는다(API-USR-16) */
  const checkWith = (identityVerificationId: string, done: () => void) => {
    setVerifiedId(identityVerificationId);
    verifyRequest
      .mutateAsync(identityVerificationId)
      .then((result) => {
        verifyRequest.reset();
        if (!alive.current) return;
        ticket.current = { token: result.verificationToken, checkedAt: Date.now() };
        setStage('first');
      })
      .catch((error: unknown) => {
        verifyRequest.reset();
        if (!alive.current) return;
        const code = errorCode(error);
        if (code === 'IDENTITY_NOT_VERIFIED') {
          // 서버가 이 인증을 받지 않음(실패, 취소, 시간 지남): 창부터 다시
          setVerifiedId(null);
          toast(IDENTITY_FAILED_TEXT);
        } else if (code === 'IDENTITY_MISMATCH') {
          // 로그인한 회원이 아닌 사람이 인증함: 창부터 다시
          setVerifiedId(null);
          toast(RESET_IDENTITY_MISMATCH_TEXT);
        } else {
          // 그 밖(인터넷 끊김, 503 등): 창을 마친 ID 는 두고 같은 ID 로 다시 확인한다
          toast(errorText(error));
        }
      })
      .finally(done);
  };

  // 「본인인증 하기」: 포트원 창 → 마치면 바로 서버 확인. 창을 마친 ID 가 있으면 창 없이 서버 확인만 다시
  const verify = () =>
    once((done) => {
      if (busy) return done();
      if (verifiedId) return checkWith(verifiedId, done);
      setOpening(true);
      startIdentityVerification()
        .then((outcome) => {
          setOpening(false);
          // 모바일 웹: 인증 앱으로 떠남. 돌아오면 useIdentityReturn 이 잇는다
          if (outcome.kind === 'away') return done();
          // 창이 열린 채 이 화면을 떠났으면 서버에 보내지 않는다
          if (!alive.current) return done();
          checkWith(outcome.identityVerificationId, done);
        })
        .catch((error: unknown) => {
          setOpening(false);
          toast(errorText(error));
          done();
        });
    });

  // 「테스트 본인인증 통과」(개발 모드 + 실제 API): 창 없이 시험 ID 로 서버에 바로
  const skipVerify = () =>
    once((done) => {
      if (busy) return done();
      try {
        checkWith(testIdentityId(), done);
      } catch (error) {
        toast(errorText(error));
        done();
      }
    });

  // 모바일 웹에서 인증 앱을 다녀와 다시 열린 화면: 주소의 결과로 잇는다(한 번만). 다른 요청 중이면 받지 않고 놓아 둔다
  useIdentityReturn((result) => {
    if (result.kind === 'failed') {
      toast(IDENTITY_FAILED_TEXT);
      return true;
    }
    let started = false;
    once((done) => {
      started = true;
      checkWith(result.identityVerificationId, done);
    });
    return started;
  });

  /** s4 「확인」: 온 곳으로. F10g 에서 왔으면 F10g 는 지금 PIN 을 다시 묻게 되므로 내 정보로 */
  const finish = () => {
    if (from === 'change') router.dismissTo('/(tabs)/me');
    else leave();
  };

  /** 응답을 못 받은 바꾸기가 이미 됐을 수 있을 때: 본인인증을 다시 시키지 않고 온 곳으로 */
  const maybeChanged = () => {
    ticket.current = null;
    firstPin.current = null;
    unsure.current = false;
    setDialog(null);
    toast(PIN_MAYBE_CHANGED_TEXT, { sub: PIN_MAYBE_CHANGED_SUB });
    finish();
  };

  const submit = (pin: string) =>
    once((done) => {
      const held = ticket.current;
      if (!held || !passwordCheckAlive(held.checkedAt, Date.now())) {
        if (unsure.current) maybeChanged();
        else expire();
        done();
        return;
      }
      reset.mutate(
        { verificationToken: held.token, pin, pinConfirm: pin },
        {
          onSuccess: () => {
            // 보낸 PIN 이 요청 기록(variables)에 남지 않게 지운다
            reset.reset();
            ticket.current = null;
            firstPin.current = null;
            if (!alive.current) return;
            setDialog(null);
            setStage('done');
          },
          onError: (error) => {
            reset.reset();
            if (!alive.current) return;
            const code = errorCode(error);
            const failure = pinSaveFailure(code);
            if (failure === 'expired' && unsure.current) {
              // 앞 요청의 응답을 못 받은 뒤 같은 토큰이 거절됨: 앞 요청이 이미 새 PIN 을 정했을 수 있다
              maybeChanged();
              return;
            }
            if (failure === 'notAllowed' || failure === 'same') {
              firstPin.current = null;
              setStage('first');
              setDialog('a2');
            } else if (failure === 'mismatch') {
              setDialog('a3');
            } else if (failure === 'expired') {
              expire();
            } else {
              // 인터넷 끊김, 503 등: 같은 토큰(한 번만 쓰임)으로 「한 번 더」부터 다시 누르게 한다. 응답을 못 받았으면 표시해 두고,
              // 다시 보냈을 때 토큰이 거절되면 「이미 바뀌었을 수 있어요」로 안내한다
              if (isResultUnknown(code) || !isApiError(error)) unsure.current = true;
              setTurn((now) => now + 1);
              toast(errorText(error));
            }
          },
          onSettled: () => done(),
        },
      );
    });

  const onPin = (pin: string) => {
    if (stage === 'first') {
      if (pinProblem(pin, me.data?.birthDate) !== null) {
        setDialog('a2');
        return;
      }
      firstPin.current = pin;
      setStage('again');
      return;
    }
    if (stage !== 'again') return;
    if (pin !== firstPin.current) {
      setDialog('a3');
      return;
    }
    submit(pin);
  };
  const input = usePinInput(onPin);
  const { clear } = input;

  // 차례가 바뀌면(s2 → s3, a2 뒤 s2) 점을 비운다
  useEffect(() => {
    clear();
  }, [stage, turn, clear]);

  // 화면이 가려지면 들고 있던 PIN 과 점을 지우고 새 PIN 부터 다시 받는다(확인 토큰은 둔다)
  useFocusEffect(
    useCallback(
      () => () => {
        firstPin.current = null;
        clear();
        setDialog(null);
        setStage((now) => (now === 'again' ? 'first' : now));
      },
      [clear],
    ),
  );

  // 화면을 떠나면 확인 토큰과 PIN 을 지운다(요청 기록도)
  const resetRequest = reset.reset;
  useEffect(
    () => () => {
      ticket.current = null;
      firstPin.current = null;
      resetRequest();
    },
    [resetRequest],
  );

  const retryFirst = () => {
    setDialog(null);
    firstPin.current = null;
    clear();
    setStage('first');
  };
  const retryAgain = () => {
    setDialog(null);
    clear();
  };

  const goBack = () => {
    if (busy) return;
    if (stage === 'again') {
      retryFirst();
      return;
    }
    if (stage === 'done') {
      finish();
      return;
    }
    firstPin.current = null;
    ticket.current = null;
    leave();
  };

  // 안드로이드 뒤로 키: 보내는 중, 알림창이 떠 있을 때(알림창이 받음)는 막고, 나머지는 위 뒤로 버튼과 같게. 이 화면이 앞에 있을 때만 듣는다
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (busy || dialog !== null) return true;
        goBack();
        return true;
      });
      return () => sub.remove();
      // goBack 은 ref 와 stage, busy 만 읽는다
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [busy, dialog, stage]),
  );

  if (stage === 'done') {
    return (
      <Page
        title="새 PIN 설정"
        onBack={finish}
        footer={
          <View style={styles.footer}>
            <Button label="확인" onPress={finish} />
          </View>
        }
      >
        <View style={styles.done}>
          <View style={parts.doneHead}>
            <Otter pose="handsUp" width={OTTER_DONE_WIDTH} place="center" />
            <Text style={parts.doneLead} accessibilityRole="header">
              새 PIN을 설정했어요
            </Text>
            <Text style={parts.doneSub}>이제 새 PIN으로 송금하고 갚을 수 있어요</Text>
          </View>
        </View>
      </Page>
    );
  }

  const pinTurn = stage === 'again' ? 'again' : stage === 'first' ? 'first' : 'wait';
  // 낮은 화면은 머리 말풍선과 끝난 판을 빼서 지금 차례 판의 점이 숫자판 위에 늘 보이게 한다(안전 영역을 뺀 높이로 잰다)
  const usableHeight = windowHeight - insets.top - insets.bottom;
  const compact = stage !== 'verify' && usableHeight < COMPACT_HEIGHT[stage === 'again' ? 'again' : 'first'];
  const footer =
    stage === 'verify' ? (
      <View style={styles.footer}>
        <Button label={verifiedId ? '본인인증 확인' : '본인인증 하기'} onPress={verify} busy={busy} />
        {CAN_SKIP_IDENTITY && !verifiedId ? <Button label="테스트 본인인증 통과" kind="white" onPress={skipVerify} disabled={busy} /> : null}
      </View>
    ) : undefined;
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ gestureEnabled: stage !== 'again' && !busy }} />
      <Page title="새 PIN 설정" onBack={goBack} progress={<StepProgress steps={STEPS} current={STEP_INDEX[stage]} />} footer={footer}>
        <View style={styles.body}>
          {compact ? null : <BubbleHeader otter="pin" lead={{ kind: 'note', text: 'PIN을 잊었을 때' }} title="새 PIN을 설정해요" />}
          {stage === 'verify' ? (
            <IdentityPlate verified={verifiedId !== null} header={{ index: 1, title: '본인인증' }} test={test} />
          ) : compact ? null : (
            <StepCard header={{ index: 1, title: test ? '테스트 인증 마쳤어요' : '본인인증 마쳤어요', done: true }}>{null}</StepCard>
          )}
          {compact && stage === 'again' ? null : <NewPinPlate turn={pinTurn} filled={input.filled} first={2} hint={NEW_PIN_HINT} />}
          <AgainPinPlate turn={pinTurn} filled={input.filled} first={2} />
        </View>
      </Page>
      {stage === 'verify' ? null : (
        <PinPad input={input} disabled={reset.isPending || dialog !== null} bottomHint="6자리가 다 들어가면 바로 넘어가요" />
      )}

      <A2PinNotAllowed visible={dialog === 'a2'} onRetry={retryFirst} />
      <A3PinMismatch visible={dialog === 'a3'} onRetry={retryAgain} />
    </View>
  );
}
