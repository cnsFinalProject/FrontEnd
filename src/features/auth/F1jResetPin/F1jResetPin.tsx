// F1j 새 PIN 설정(PIN 다시 정하기), 피그마 1208 프론트 12.10 흰 배경 새 판 1681:181(화면 1681:287, 1681:184, 완료 조각 1681:655), 주인 탁유진
// 기능: F-USR-09 PIN 잊음, 5번 틀려 잠김 풀기. API: 본인인증 API-USR-16(RESET_PIN, 회원 로그인) → API-USR-10 POST /me/pin/reset(src/api/pin.ts).
// 들어오는 곳: F1i 「PIN을 잊었어요」, a2 「새 PIN 설정」, F10g 「PIN을 잊었어요」(주소 from=change).
// 구역(한 화면 단계형): s1 본인인증 → s2 새 PIN(6자리 → 바로 s3) → s3 한 번 더(같으면 저장) → s4 완료 「확인」.
//   「확인」은 온 곳으로 돌아간다(12.19 결정): F1i(송금, 갚기)에서 왔으면 그 화면, F10g 에서 왔으면 내 정보 F10a.
// 본인인증은 포트원 창이다(12.19 결정, F1b, F1h 와 같음. src/lib/identity.ts). 시안의 인증번호 칸과 a1 「인증번호가 맞지 않아요」는 없다.
//   모바일 웹은 인증 앱으로 갔다가 이 주소로 돌아와 이어서 부른다(useIdentityReturn). 창을 마친 ID 는 화면에 두고,
//   API-USR-16 만 실패하면(503 등) 창 없이 같은 ID 로 다시 확인한다.
// 확인 토큰(5분, 한 번)은 화면 메모리에만 둔다(주소, 저장소, 로그에 넣지 않음). 4분 40초가 지나면 쓰지 않고 본인인증부터 다시.
//   흐른 시간은 기기 시계와 앱 시계 가운데 긴 쪽으로 잰다(시계를 뒤로 돌려도 짧아지지 않게, src/lib/elapsedClock.ts, PR #52 코드레빗).
// 알림창(F1jResetPin.dialogs): a2 쓸 수 없는 번호(앱 검사, PIN_POLICY, PIN_SAME_AS_BEFORE), a3 서로 다름.
// 되면 틀린 횟수가 0 이 되고 남아 있던 승인 토큰은 서버가 모두 버린다. 원래 하던 송금이나 갚기는 F1i 에서 PIN 부터 새로 받는다.
// 숫자판은 공통 부품(PinPad, usePinInput). PIN 은 화면 상태에 두지 않고 ref 에만 두며, 화면이 가려지거나 떠나면 지운다.
// 화면이 가려지면 확인 토큰과 본인인증 ID 도 버리고 본인인증부터 다시 받는다. 가려지기 전에 연 창과 보낸 확인의 늦은 결과, 저장의 늦은 오류는
//   받지 않는다(PR #52 코드레빗). 저장의 늦은 성공은 받아 끝 화면으로 간다: 서버에서 PIN 이 실제로 바뀌었으므로 다시 정하게 하지 않는다.
//   저장의 결과 모름(응답 못 받음, HTTP 504 는 본문 코드보다 먼저, pinSaveOutcome)은 가려져도 남겨, 그 뒤 뒤로 가면
//   「PIN이 이미 바뀌었을 수 있어요」를 안내한다(저장이 되면 지움). 결과 모름인 동안 iOS 밀어서 뒤로는 끈다(PR #52 코드레빗).
// 저장하는 동안 숫자판은 잠기고 「새 PIN을 저장하는 중이에요」가 보인다(PR #52 코드레빗).
// 로그인한 회원만 쓴다(API-USR-16 RESET_PIN 은 회원 토큰). 실제 API 에서 로그인이 없으면 「로그인이 풀렸어요」 토스트 뒤 F1a 로그인으로 보낸다. 두 번 본다.
//   화면을 열 때(MemberGate, 4.2.2): 로그인을 확인하기 전에는 화면을 그리지 않아 본인인증을 시작할 수 없다. 모바일 웹에서 인증 앱을 다녀와 새로 열린 때도
//   여기서 먼저 막힌다. 웹 세션은 메모리에만 있어 인증 앱을 다녀오면 풀린다(복구는 MISSING.md, PR #52 코드레빗).
//   확인을 보내기 직전(loginMissing): 연 뒤 본인인증을 하는 사이 로그인이 없어진 때.

import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isApiError, isSessionEndedError, USE_MOCK } from '@/api/client';
import { useResetPin, useVerifyResetPin } from '@/api/pin';
import { useMe } from '@/api/user';
import { checkTokenAliveAfter } from '@/domain/accountManage';
import {
  PIN_MAYBE_CHANGED_SUB,
  PIN_MAYBE_CHANGED_TEXT,
  PIN_NOT_SET_TEXT,
  pinSaveOutcome,
  pinSaveUnknownText,
  PIN_RETRY_TEXT,
  PIN_SAVING_TEXT,
  RESET_IDENTITY_MISMATCH_TEXT,
  RESET_NEEDS_LOGIN_TEXT,
  RESET_VERIFY_EXPIRED_TEXT,
} from '@/domain/pinCheck';
import { pinProblem } from '@/domain/pinRules';
import { clockNow, type ClockStamp, elapsedMs } from '@/lib/elapsedClock';
import { CAN_SKIP_IDENTITY, IDENTITY_FAILED_TEXT, startIdentityVerification, testIdentityId } from '@/lib/identity';
import { TEST_IDENTITY_PREFIX } from '@/lib/identityReturn';
import { isIdentityWindowOpen } from '@/lib/identityWindowOpen';
import { sealOnce } from '@/lib/sealOnce';
import { hasSession } from '@/lib/session';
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
import { MemberGate } from '../parts/MemberGate';
import { AgainPinPlate, NewPinPlate } from '../parts/PinStepPlates';
import { styles as parts } from '../parts/SignupFinishParts.styles';
import { A2PinNotAllowed, A3PinMismatch } from './F1jResetPin.dialogs';
import { COMPACT_HEIGHT, OTTER_DONE_WIDTH, styles, TIGHT_HEIGHT } from './F1jResetPin.styles';

type Stage = 'verify' | 'first' | 'again' | 'done';
type Dialog = 'a2' | 'a3' | null;

const STEPS = ['본인인증', '새 PIN', '한 번 더'] as const;
const STEP_INDEX: Record<Stage, number> = { verify: 0, first: 1, again: 2, done: 2 };
const NEW_PIN_HINT = '정한 PIN은 송금하고 갚을 때 써요';

/** 로그인이 없어 확인을 보내지 않음(안내와 이동은 loginMissing 이 함) */
const NO_LOGIN = Symbol('noLogin');

const errorCode = (error: unknown) => (isApiError(error) ? error.code : undefined);
const errorText = (error: unknown) => (isApiError(error) ? error.message : PIN_RETRY_TEXT);

/** 온 곳이 없으면(주소로 바로 열었을 때) 홈으로 */
function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/home');
}

export function F1jResetPin() {
  // 이 화면은 로그인 묶음에 있어 뿌리의 문(gateScreen)이 막지 않는다. 목업은 묻지 않는다(loginMissing 과 같음)
  if (USE_MOCK) return <ResetPin />;
  return (
    <MemberGate notice={RESET_NEEDS_LOGIN_TEXT}>
      <ResetPin />
    </MemberGate>
  );
}

function ResetPin() {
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
  /** API-USR-16 이 준 RESET_PIN 확인 토큰과 받은 때(두 시계로 잼). 화면 메모리에만 */
  const ticket = useRef<{ token: string; checkedAt: ClockStamp } | null>(null);
  /** s2 에서 정한 PIN. 화면 상태가 아니라 ref 에만 둔다 */
  const firstPin = useRef<string | null>(null);
  /** 이 확인 토큰으로 보낸 새 PIN 응답을 못 받은 적이 있음(서버에서는 정해졌을 수 있음) */
  const unsure = useRef(false);
  /** unsure 를 화면에도 둔다(iOS 밀어서 뒤로를 막으려면 다시 그려야 함). 바꿀 때는 markUnsure 로 둘 다 */
  const [unsureShown, setUnsureShown] = useState(false);
  const markUnsure = (value: boolean) => {
    unsure.current = value;
    setUnsureShown(value);
  };
  /** 화면이 가려질 때마다 1씩 오른다. 요청을 보낸 때의 값과 다르면 그 응답은 받지 않는다 */
  const focusGen = useRef(0);

  const busy = opening || verifyRequest.isPending || reset.isPending;
  const test = USE_MOCK || (verifiedId?.startsWith(TEST_IDENTITY_PREFIX) ?? false);

  /** 본인인증부터 다시(확인 토큰이 끝났거나 서버가 받지 않음) */
  const expire = () => {
    markUnsure(false);
    ticket.current = null;
    firstPin.current = null;
    setVerifiedId(null);
    setDialog(null);
    setStage('verify');
    toast(RESET_VERIFY_EXPIRED_TEXT);
  };

  /**
   * 로그인이 없으면 토스트 뒤 F1a 로 보내고 true. 있으면 false.
   * 문(MemberGate)은 화면을 열 때만 보므로, 연 뒤 본인인증을 하는 사이 없어졌는지는 여기서 본다.
   * 목업은 묻지 않는다: 주소로 바로 열 수 있고, 로그인 전을 박도윤으로 본다(다른 목업과 같음)
   */
  const loginMissing = async () => {
    if (USE_MOCK || (await hasSession())) return false;
    if (alive.current) {
      toast(RESET_NEEDS_LOGIN_TEXT);
      router.replace('/(auth)/login');
    }
    return true;
  };

  /**
   * 창을 마친 ID 로 RESET_PIN 확인 토큰을 받는다(API-USR-16). 보내기 전에 로그인이 있는지 본다(없으면 F1a).
   * 「본인인증 하기」를 누르는 순간에는 묻지 않는다: PC 웹의 포트원 팝업은 누른 그 순간에 열어야 브라우저가 막지 않는다
   */
  const checkWith = (identityVerificationId: string, done: () => void) => {
    const sentAt = focusGen.current;
    /** 이 화면이 아직 있고, 보낸 뒤 가려지지 않았는지 */
    const current = () => alive.current && sentAt === focusGen.current;
    setVerifiedId(identityVerificationId);
    loginMissing()
      .then((missing) => {
        if (missing) throw NO_LOGIN;
        return verifyRequest.mutateAsync(identityVerificationId);
      })
      .then((result) => {
        verifyRequest.reset();
        if (!current()) return;
        ticket.current = { token: result.verificationToken, checkedAt: clockNow() };
        setStage('first');
      })
      .catch((error: unknown) => {
        verifyRequest.reset();
        // 로그인이 끝난 401 은 공통 처리(src/lib/sessionEnd.ts)가 로그인으로 보낸다
        if (error === NO_LOGIN || isSessionEndedError(error) || !current()) return;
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
      const openedAt = focusGen.current;
      /** 창을 연 이 화면이 아직 있고, 그사이 다른 화면에 가려지지 않았는지 */
      const current = () => alive.current && openedAt === focusGen.current;
      setOpening(true);
      startIdentityVerification()
        .then((outcome) => {
          setOpening(false);
          // 모바일 웹: 인증 앱으로 떠남. 돌아오면 useIdentityReturn 이 잇는다
          if (outcome.kind === 'away') return done();
          // 창이 열린 채 이 화면을 떠났거나 가려졌으면(가려지면 본인인증부터 다시) 서버에 보내지 않고 새 PIN 차례도 열지 않는다(PR #52 코드레빗)
          if (!current()) return done();
          checkWith(outcome.identityVerificationId, done);
        })
        .catch((error: unknown) => {
          setOpening(false);
          if (current()) toast(errorText(error));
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

  // 모바일 웹에서 인증 앱을 다녀와 다시 열린 화면: 주소의 결과로 잇는다(한 번만). 다른 요청 중이면 받지 않고 놓아 둔다.
  // 페이지가 새로 열리며 로그인이 풀렸으면 문(MemberGate)이 F1a 로 보내 여기까지 오지 않는다(웹 세션은 메모리에만, 복구는 MISSING.md)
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
    markUnsure(false);
    setDialog(null);
    toast(PIN_MAYBE_CHANGED_TEXT, { sub: PIN_MAYBE_CHANGED_SUB });
    finish();
  };

  const submit = (pin: string) =>
    once((done) => {
      const held = ticket.current;
      if (!held || !checkTokenAliveAfter(elapsedMs(held.checkedAt, clockNow()))) {
        if (unsure.current) maybeChanged();
        else expire();
        done();
        return;
      }
      const sentAt = focusGen.current;
      reset.mutate(
        sealOnce({ verificationToken: held.token, pin, pinConfirm: pin }),
        {
          // 가려진 뒤 온 성공도 받는다(PIN 은 이미 바뀜, 위 머리 설명). 결과 모름도 풀린다(PR #52 리뷰)
          onSuccess: () => {
            reset.reset();
            ticket.current = null;
            firstPin.current = null;
            markUnsure(false);
            if (!alive.current) return;
            setDialog(null);
            setStage('done');
          },
          onError: (error) => {
            reset.reset();
            const failure = pinSaveOutcome(error);
            // 응답을 못 받음(끊김, 시간 넘김, HTTP 504 는 본문 코드보다 먼저): 서버에서는 정해졌을 수 있다.
            // 확정 거절(토큰 버림, 본인인증부터 다시)로 가지 않는다. 화면이 가려진 뒤 왔어도 남겨 둔다(뒤로 가면 안내, PR #52 코드레빗)
            if (failure === 'unknown') markUnsure(true);
            // 가려진 뒤 온 오류는 화면에 받지 않는다(그사이 본인인증부터 다시 시작함). 된 것(위)은 끝 화면으로
            if (!alive.current || sentAt !== focusGen.current) return;
            if (isSessionEndedError(error)) {
              // 로그인이 끝남: 이동은 공통 처리(src/lib/sessionEnd.ts)가 한다. 앞 요청의 결과를 모르면 그것만 알린다
              if (unsure.current) toast(PIN_MAYBE_CHANGED_TEXT, { sub: PIN_MAYBE_CHANGED_SUB });
              markUnsure(false);
              return;
            }
            if ((failure === 'expired' || failure === 'same') && unsure.current) {
              // 앞 요청의 응답을 못 받은 뒤 같은 토큰이 거절되거나 같은 PIN 이라 거절됨(서버가 PIN 을 먼저 볼 수 있음):
              // 앞 요청이 이미 새 PIN 을 정했을 수 있다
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
            } else if (failure === 'notSet') {
              // 가입을 마치지 않은 계정(PIN_NOT_SET): 다시 정할 PIN 이 없다. F1i, F10g 와 같은 글을 띄우고 온 곳으로(PR #52 코드레빗)
              ticket.current = null;
              firstPin.current = null;
              markUnsure(false);
              setDialog(null);
              toast(PIN_NOT_SET_TEXT);
              finish();
            } else {
              // 인터넷 끊김, 504, 503 등: 같은 토큰(한 번만 쓰임)으로 「한 번 더」부터 다시 누르게 한다. 응답을 못 받았으면(위 unknown) 표시해 두고,
              // 다시 보냈을 때 토큰이 거절되면 「이미 바뀌었을 수 있어요」로 안내한다
              setTurn((now) => now + 1);
              toast(failure === 'unknown' ? pinSaveUnknownText(error) : errorText(error));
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

  // 화면이 가려지면 들고 있던 PIN, 확인 토큰, 본인인증 ID 와 점을 지우고 본인인증부터 다시 받는다(끝 화면은 그대로, PR #52 코드레빗)
  // 결과 모름(unsure)은 지우지 않는다: 가린 뒤 돌아와 뒤로 가도 「PIN이 이미 바뀌었을 수 있어요」를 안내한다
  const resetVerify = verifyRequest.reset;
  useFocusEffect(
    useCallback(
      () => () => {
        focusGen.current += 1;
        ticket.current = null;
        firstPin.current = null;
        resetVerify();
        clear();
        setDialog(null);
        setVerifiedId(null);
        setStage((now) => (now === 'done' ? now : 'verify'));
      },
      [clear, resetVerify],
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
    // 저장 응답을 못 받은 뒤에는 앞 단계로 가서 다른 PIN 을 정하지 못하게 한다(서버에서는 앞 PIN 으로 바뀌었을 수 있음, PR #52 리뷰)
    if (unsure.current) {
      maybeChanged();
      return;
    }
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
        // 본인인증 창이 떠 있으면 그 창이 받는다(취소)
        if (isIdentityWindowOpen()) return false;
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
      <>
        {/* 끝 화면은 밀어서 뒤로를 끈다(밀면 finish 를 건너뛰어 온 곳으로 가지 않음). 위 뒤로와 「확인」은 finish */}
        <Stack.Screen options={{ gestureEnabled: false }} />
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
      </>
    );
  }

  const pinTurn = stage === 'again' ? 'again' : stage === 'first' ? 'first' : 'wait';
  // 낮은 화면은 머리 말풍선과 끝난 판을 빼서 지금 차례 판의 점이 숫자판 위에 늘 보이게 한다(안전 영역을 뺀 높이로 잰다)
  const usableHeight = windowHeight - insets.top - insets.bottom;
  const compact = stage !== 'verify' && usableHeight < COMPACT_HEIGHT[stage === 'again' ? 'again' : 'first'];
  // 더 낮은 화면(320x568 등)은 위 단계 막대와 숫자판 위아래 회색 글도 뺀다
  const tight = stage !== 'verify' && usableHeight < TIGHT_HEIGHT;
  const footer =
    stage === 'verify' ? (
      <View style={styles.footer}>
        <Button label={verifiedId ? '본인인증 확인' : '본인인증 하기'} onPress={verify} busy={busy} />
        {CAN_SKIP_IDENTITY && !verifiedId ? <Button label="테스트 본인인증 통과" kind="white" onPress={skipVerify} disabled={busy} /> : null}
      </View>
    ) : undefined;
  return (
    <View style={styles.root}>
      {/* 결과 모름이면 밀어서 뒤로를 끈다(저장 시간 넘김 뒤 가렸다 돌아오면 verify 단계여도 밀면 안내 없이 나감).
          위 뒤로와 안드로이드 뒤로 키는 안내한 뒤 나간다(PR #52 코드레빗) */}
      <Stack.Screen options={{ gestureEnabled: stage !== 'again' && !busy && !unsureShown }} />
      <Page
        title="새 PIN 설정"
        onBack={goBack}
        progress={tight ? undefined : <StepProgress steps={STEPS} current={STEP_INDEX[stage]} />}
        footer={footer}
      >
        <View style={[styles.body, tight && styles.bodyTight]}>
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
        <PinPad
          input={input}
          disabled={reset.isPending || dialog !== null}
          lockedText={reset.isPending ? PIN_SAVING_TEXT : undefined}
          topHint={tight ? null : undefined}
          bottomHint={tight ? undefined : '6자리가 다 들어가면 바로 넘어가요'}
        />
      )}

      <A2PinNotAllowed visible={dialog === 'a2'} onRetry={retryFirst} />
      <A3PinMismatch visible={dialog === 'a3'} onRetry={retryAgain} />
    </View>
  );
}
