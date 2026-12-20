// F10g PIN 바꾸기, 피그마 1208 프론트 12.10 흰 배경 새 판 1681:435(화면 1681:438, s1 펼친 모습 1681:633, 결과 1681:794), 주인 탁유진
// 기능: F-USR-15 PIN 변경. API: 지금 PIN 확인 API-USR-09(purpose CHANGE_PIN) → API-USR-23 PATCH /me/pin(src/api/pin.ts).
// 들어오는 곳: F10a 「PIN 바꾸기」. 구역(한 화면 단계형, 숫자판은 아래 하나): s1 지금 PIN(6자리 → 바로 확인) → s2 새 PIN(→ 바로 s3)
//   → s3 한 번 더(같으면 저장) → F10a 내 정보 + 토스트 「PIN을 바꿨어요」(자동으로 돌아감).
// 알림창: a1 지금 PIN 틀림, 5번 틀리면 잠김(둘 다 F1i 와 같은 창, 시안 메모 「5번 틀리면 → F1i a2 잠김」), a2 쓸 수 없는 번호, a3 서로 다름.
// 「PIN을 잊었어요」, 잠김 「새 PIN 설정」 → F1j s1(from=change). F1j 를 마치면 내 정보로 간다(12.19 결정).
// 승인 토큰(1회용, 끝나는 때 expiresAt 가안 3분)은 화면 메모리에만 둔다(주소, 저장소, 로그에 넣지 않음). 끝나기 20초 전부터는 쓰지 않고 s1 부터 다시.
// 지금 PIN 과 같은 새 PIN 은 앱이 알 수 없어(PIN 원문은 서버만 앎) 서버 PIN_SAME_AS_BEFORE 로 a2 를 띄운다.
// 누른 숫자와 정한 PIN 은 ref 에만 두고, 화면이 가려지거나 떠나면 지운다. PIN 은 sealOnce 로 감싸 보내 요청 기록(variables)에 남지 않는다.
// 화면이 가려질 때마다 차례(focusGen)를 올린다. 가려지기 전에 보낸 지금 PIN 확인의 응답, 오류, 내 정보 읽기는 받지 않는다
//   (F1j 에 갔다 와도 늦은 승인이 새 PIN 단계로 돌려놓지 않게, PR #52 코드레빗). 확인하는 동안에는 「PIN을 잊었어요」도 누를 수 없다.
// 서버가 잠김(PIN_LOCKED)을 알리면 새로 읽은 내 정보가 풀렸다고 할 때까지 숫자판을 잠가 둔다(F1i 와 같음).
// 새 PIN 을 저장하는 동안 숫자판은 잠기고 「새 PIN을 저장하는 중이에요」가 보인다(F1j 와 같음).
// 잠김 창은 이 화면이 앞에 있을 때만 띄운다. 가려진 동안(F1j) 잠김으로 바뀌면 돌아왔을 때 다시 읽은 내 정보로 띄운다(PR #52 코드레빗).
// 바꾸기의 결과 모름(응답 못 받음, HTTP 504 는 본문 코드보다 먼저, pinSaveOutcome)은 화면이 가려져도 남겨, 그 뒤 뒤로 가면
//   「PIN이 이미 바뀌었을 수 있어요」를 안내한다. 결과 모름인 동안 iOS 밀어서 뒤로는 끈다(PR #52 코드레빗).
// 승인 토큰을 받은 뒤 지난 시간은 기기 시계와 앱 시계 가운데 긴 쪽으로 잰다(src/lib/elapsedClock.ts, 휴대폰 시계가 어긋났을 때 씀).

import { router, Stack, useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isApiError } from '@/api/client';
import { useApprovePin, useChangePin } from '@/api/pin';
import { useMe } from '@/api/user';
import {
  approvalAlive,
  approvalFailure,
  PIN_APPROVAL_EXPIRED_TEXT,
  PIN_LOCKED_PAD_TEXT,
  PIN_MAYBE_CHANGED_SUB,
  PIN_MAYBE_CHANGED_TEXT,
  PIN_NOT_SET_TEXT,
  PIN_RETRY_TEXT,
  PIN_SAVING_TEXT,
  pinSaveOutcome,
  pinSaveUnknownText,
  remainingFrom,
  triesUsed,
} from '@/domain/pinCheck';
import { pinProblem } from '@/domain/pinRules';
import { A1WrongPin, A2PinLocked } from '@/features/auth/F1iConfirmPin/F1iConfirmPin.dialogs';
import { PinCheckPlate } from '@/features/auth/parts/PinCheckPlate';
import { AgainPinPlate, NewPinPlate } from '@/features/auth/parts/PinStepPlates';
import { clockNow, type ClockStamp, elapsedMs } from '@/lib/elapsedClock';
import { sealOnce } from '@/lib/sealOnce';
import { useAliveRef } from '@/lib/useAliveRef';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { PinApprovalResponse } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Page } from '@/ui/Page';
import { PinPad } from '@/ui/PinPad';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';
import { usePinInput } from '@/ui/usePinInput';

import { A2PinNotAllowed, A3PinMismatch } from './F10gPin.dialogs';
import { COMPACT_HEIGHT, styles, TIGHT_HEIGHT } from './F10gPin.styles';

type Stage = 'current' | 'first' | 'again';
type Dialog = 'a1' | 'locked' | 'a2' | 'a2same' | 'a3' | null;

const STEPS = ['지금 PIN', '새 PIN', '한 번 더'] as const;
const STEP_INDEX: Record<Stage, number> = { current: 0, first: 1, again: 2 };

const errorCode = (error: unknown) => (isApiError(error) ? error.code : undefined);
const errorText = (error: unknown) => (isApiError(error) ? error.message : PIN_RETRY_TEXT);

function backToMe() {
  router.dismissTo('/(tabs)/me');
}

/** 「PIN을 잊었어요」, 잠김 「새 PIN 설정」 → F1j. 마치면 내 정보로 */
function goResetPin() {
  router.push({ pathname: '/(auth)/reset-pin', params: { from: 'change' } });
}

/** 잠김 창 「홈으로」. 내 정보 탭에 이 화면(잠김 창)이 남지 않게 내 정보(F10a)로 걷은 뒤 홈 탭으로(PR #52 리뷰) */
function goHome() {
  router.dismissTo('/(tabs)/me');
  router.navigate('/(tabs)/home');
}

export function F10gPin() {
  const insets = useSafeAreaInsets();
  const windowHeight = useWindowDimensions().height;
  const me = useMe();
  const approve = useApprovePin();
  const change = useChangePin();
  const once = useSingleFlight();
  const alive = useAliveRef();
  const [stage, setStage] = useState<Stage>('current');
  const [dialog, setDialog] = useState<Dialog>(null);
  /** 마지막으로 틀렸을 때 서버가 준 남은 횟수. 없으면 내 정보의 틀린 횟수 */
  const [remaining, setRemaining] = useState<number | null>(null);
  /** 응답이 올 때마다 올려 점을 비운다 */
  const [turn, setTurn] = useState(0);
  /** s1 에서 받은 CHANGE_PIN 승인 토큰. 화면 메모리에만 */
  const approval = useRef<PinApprovalResponse | null>(null);
  /** 승인 토큰을 받은 때(두 시계로 잼). 서버 시각과 휴대폰 시계가 어긋났는지, 받은 뒤 얼마나 지났는지 볼 때 쓴다 */
  const approvalAt = useRef<ClockStamp>({ wall: 0, mono: null });
  /** s2 에서 정한 PIN. ref 에만 */
  const firstPin = useRef<string | null>(null);
  /** 이 승인 토큰으로 보낸 바꾸기 응답을 못 받은 적이 있음(서버에서는 바뀌었을 수 있음) */
  const unsure = useRef(false);
  /** unsure 를 화면에도 둔다(iOS 밀어서 뒤로를 막으려면 다시 그려야 함). 바꿀 때는 markUnsure 로 둘 다 */
  const [unsureShown, setUnsureShown] = useState(false);
  const markUnsure = (value: boolean) => {
    unsure.current = value;
    setUnsureShown(value);
  };
  /** 화면이 가려질 때마다 1씩 오른다. 요청을 보낸 때의 값과 다르면 그 응답은 받지 않는다 */
  const focusGen = useRef(0);
  /** 서버가 PIN_LOCKED 를 준 때. 그 뒤 새로 읽은 내 정보가 풀림이라고 할 때까지 잠근다 */
  const [lockedAt, setLockedAt] = useState<number | null>(null);

  const serverLocked = lockedAt !== null && !(me.dataUpdatedAt > lockedAt && me.data?.pinLocked === false);
  const pinLocked = me.data?.pinLocked === true || serverLocked;
  const used = triesUsed(remaining, me.data?.pinFailedCount);
  // 내 정보가 잠김으로 바뀌면 그때 잠김 창(지금 PIN 차례에서만). 그리는 동안 이전 값과 견준다(effect 안 setState 대신)
  // 가려진 동안(F1j 위)에는 띄우지 않는다: 돌아오면 포커스 때 다시 읽은 내 정보로 띄운다(PR #52 코드레빗)
  const focused = useIsFocused();
  const [seenLocked, setSeenLocked] = useState(false);
  if (pinLocked !== seenLocked) {
    setSeenLocked(pinLocked);
    if (pinLocked && focused && stage === 'current') setDialog((now) => now ?? 'locked');
  }
  const busy = approve.isPending || change.isPending;

  const forget = () => {
    approval.current = null;
    firstPin.current = null;
    markUnsure(false);
  };

  /** 응답을 못 받은 바꾸기가 이미 됐을 수 있을 때: 지금 PIN 을 다시 묻지 않고 내 정보로 */
  const maybeChanged = () => {
    forget();
    setDialog(null);
    toast(PIN_MAYBE_CHANGED_TEXT, { sub: PIN_MAYBE_CHANGED_SUB });
    backToMe();
  };

  /** 승인 토큰이 끝났을 때: 지금 PIN 부터 다시 */
  const restart = () => {
    forget();
    setDialog(null);
    setStage('current');
    toast(PIN_APPROVAL_EXPIRED_TEXT);
  };

  const checkCurrent = (pin: string) =>
    once((done) => {
      const sentAt = focusGen.current;
      /** 이 화면이 아직 있고, 보낸 뒤 가려지지 않았는지 */
      const current = () => alive.current && sentAt === focusGen.current;
      approve.mutate(
        sealOnce({ pin, purpose: 'CHANGE_PIN' }),
        {
          onSuccess: (result) => {
            approve.reset();
            if (!current()) return;
            approval.current = result;
            approvalAt.current = clockNow();
            setRemaining(null);
            setStage('first');
          },
          onError: (error) => {
            approve.reset();
            if (!current()) return;
            setTurn((now) => now + 1);
            const left = remainingFrom(isApiError(error) ? error.details : undefined);
            const failure = approvalFailure(errorCode(error), left);
            if (failure === 'wrong') {
              setRemaining(left);
              setDialog('a1');
            } else if (failure === 'locked') {
              setRemaining(0);
              setLockedAt(Date.now());
              setDialog('locked');
            } else {
              toast(failure === 'notSet' ? PIN_NOT_SET_TEXT : errorText(error));
            }
          },
          onSettled: () => done(),
        },
      );
    });

  const submit = (pin: string) =>
    once((done) => {
      const held = approval.current;
      const at = approvalAt.current;
      const now = clockNow();
      // 받은 뒤 지난 시간은 기기 시계와 앱 시계 가운데 긴 쪽(시계를 뒤로 돌려도 짧아지지 않게, PR #52 코드레빗)
      if (!held || !approvalAlive(held.expiresAt, at.wall, now.wall, elapsedMs(at, now))) {
        // 앞 요청의 응답을 못 받은 채 토큰 시간이 지남: 이미 바뀌었을 수 있어 지금 PIN 을 다시 묻지 않는다
        if (unsure.current) maybeChanged();
        else restart();
        done();
        return;
      }
      // mutate 에 넘긴 콜백은 화면이 사라지면 불리지 않는다. 응답 전에 떠나도 바뀐 것은 알리도록 mutateAsync 로 받는다
      const sentAt = focusGen.current;
      change
        .mutateAsync(sealOnce({ approvalToken: held.approvalToken, pin, pinConfirm: pin }))
        .then(
          () => {
            change.reset();
            forget();
            toast('PIN을 바꿨어요');
            if (alive.current) backToMe();
          },
          (error: unknown) => {
            change.reset();
            const failure = pinSaveOutcome(error);
            // 응답을 못 받음(끊김, 시간 넘김, HTTP 504 는 본문 코드보다 먼저): 서버에서는 바뀌었을 수 있다.
            // 확정 거절(토큰 버림, 처음부터 다시)로 가지 않는다. 화면이 가려진 뒤 왔어도 남겨 둔다(뒤로 가면 안내, PR #52 코드레빗)
            if (failure === 'unknown') markUnsure(true);
            // 가려진 뒤 온 오류는 화면에 받지 않는다(그사이 지금 PIN 부터 다시 시작함). 된 것(위)은 떠난 뒤에도 알린다
            if (!alive.current || sentAt !== focusGen.current) return;
            if ((failure === 'expired' || failure === 'same') && unsure.current) {
              // 앞 요청의 응답을 못 받은 뒤 같은 토큰이 거절되거나 같은 PIN 이라 거절됨(서버가 PIN 을 먼저 볼 수 있음):
              // 앞 요청이 이미 바꿨을 수 있다
              maybeChanged();
              return;
            }
            if (failure === 'notAllowed' || failure === 'same') {
              firstPin.current = null;
              setStage('first');
              setDialog(failure === 'same' ? 'a2same' : 'a2');
            } else if (failure === 'mismatch') {
              setDialog('a3');
            } else if (failure === 'expired') {
              restart();
            } else if (failure === 'notSet') {
              // 가입을 마치지 않은 계정(PIN_NOT_SET): 지금 PIN 확인(s1)과 같은 글을 띄우고 내 정보로(PR #52 코드레빗)
              forget();
              setDialog(null);
              toast(PIN_NOT_SET_TEXT);
              backToMe();
            } else {
              // 인터넷 끊김, 504, 503 등: 같은 승인 토큰(한 번만 쓰임)으로 「한 번 더」부터 다시. 응답을 못 받았으면(위) 표시해 두고,
              // 다시 보냈을 때 토큰이 거절되면 「이미 바뀌었을 수 있어요」로 안내한다
              setTurn((now) => now + 1);
              toast(failure === 'unknown' ? pinSaveUnknownText(error) : errorText(error));
            }
          },
        )
        .finally(() => done());
    });

  const onPin = (pin: string) => {
    if (stage === 'current') {
      checkCurrent(pin);
      return;
    }
    if (stage === 'first') {
      if (pinProblem(pin, me.data?.birthDate) !== null) {
        setDialog('a2');
        return;
      }
      firstPin.current = pin;
      setStage('again');
      return;
    }
    if (pin !== firstPin.current) {
      setDialog('a3');
      return;
    }
    submit(pin);
  };
  const input = usePinInput(onPin);
  const { clear } = input;

  useEffect(() => {
    clear();
  }, [stage, turn, clear]);

  // 화면이 보이면(처음 열 때, F1j 에서 돌아옴) 내 정보를 다시 읽고, 잠겨 있으면 잠김 창. 가려지면(F1j 로 감) PIN, 승인 토큰, 점을 지우고 s1 부터
  // 가려질 때 approve.reset() 은 부르지 않는다: 진행 중 요청의 콜백(onSettled 의 done)까지 끊겨 숫자판이 잠긴 채 남는다.
  // PIN 은 sealOnce 로 보내 요청 기록에 남지 않고, 늦은 응답은 focusGen 으로 버리며 콜백이 reset() 한다
  const { refetch } = me;
  useFocusEffect(
    useCallback(() => {
      setRemaining(null);
      const shownAt = focusGen.current;
      void refetch().then((result) => {
        if (alive.current && shownAt === focusGen.current && result.data?.pinLocked) setDialog((now) => now ?? 'locked');
      });
      // 결과 모름(unsure)은 지우지 않는다: 가린 뒤 돌아와 뒤로 가도 「PIN이 이미 바뀌었을 수 있어요」를 안내한다
      return () => {
        focusGen.current += 1;
        approval.current = null;
        firstPin.current = null;
        clear();
        setDialog(null);
        setStage('current');
      };
    }, [alive, clear, refetch]),
  );

  // 화면을 떠나면 요청 기록도 지운다
  const resetApprove = approve.reset;
  const resetChange = change.reset;
  useEffect(
    () => () => {
      approval.current = null;
      firstPin.current = null;
      resetApprove();
      resetChange();
    },
    [resetApprove, resetChange],
  );

  const forgot = () => {
    if (busy) return;
    setDialog(null);
    goResetPin();
  };
  const retryFirst = () => {
    setDialog(null);
    firstPin.current = null;
    clear();
    setStage('first');
  };
  const closeDialog = () => {
    setDialog(null);
    clear();
  };

  const goBack = () => {
    if (busy) return;
    // 바꾸기 응답을 못 받은 뒤에는 앞 단계로 가서 다른 PIN 을 정하지 못하게 한다(서버에서는 앞 PIN 으로 바뀌었을 수 있음, PR #52 리뷰)
    if (unsure.current) {
      maybeChanged();
      return;
    }
    if (stage === 'again') {
      retryFirst();
      return;
    }
    forget();
    backToMe();
  };

  // 안드로이드 뒤로 키: 보내는 중, 알림창이 떠 있을 때는 막고, 나머지는 위 뒤로 버튼과 같게. 이 화면이 앞에 있을 때만 듣는다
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

  const pinTurn = stage === 'again' ? 'again' : stage === 'first' ? 'first' : 'wait';
  // 낮은 화면은 머리 말풍선(s3 은 접힌 새 PIN 판도)을 빼서 지금 차례 판의 점이 숫자판 위에 늘 보이게 한다(안전 영역을 뺀 높이로 잰다)
  const usableHeight = windowHeight - insets.top - insets.bottom;
  const compact = usableHeight < COMPACT_HEIGHT[stage];
  // 더 낮은 화면(320x568 등)은 위 단계 막대도 뺀다
  const tight = usableHeight < TIGHT_HEIGHT;
  return (
    <View style={styles.root}>
      {/* 결과 모름이면 밀어서 뒤로를 끈다(밀면 안내 없이 나감). 위 뒤로와 안드로이드 뒤로 키는 안내한 뒤 나간다(PR #52 코드레빗) */}
      <Stack.Screen options={{ gestureEnabled: stage === 'current' && !busy && !unsureShown }} />
      <Page title="PIN 바꾸기" onBack={goBack} progress={tight ? undefined : <StepProgress steps={STEPS} current={STEP_INDEX[stage]} />}>
        <View style={[styles.body, tight && styles.bodyTight]}>
          {compact ? null : <BubbleHeader otter="laptopPassword" lead={{ kind: 'note', text: '내 정보' }} title="PIN을 바꿔요" />}
          {compact && stage !== 'current' ? null : (
            <PinCheckPlate
              index={1}
              title="지금 PIN"
              lead="지금 PIN을 입력해 주세요"
              filled={stage === 'current' ? input.filled : 0}
              used={used}
              onForgot={forgot}
              forgotOff={busy}
              done={stage === 'current' ? undefined : '지금 PIN 확인됐어요'}
            />
          )}
          {compact && stage === 'again' ? null : <NewPinPlate turn={pinTurn} filled={input.filled} first={2} hint={null} />}
          <AgainPinPlate turn={pinTurn} filled={input.filled} first={2} />
        </View>
      </Page>
      <PinPad
        input={input}
        disabled={busy || dialog !== null || (stage === 'current' && (pinLocked || me.isPending))}
        lockedText={change.isPending ? PIN_SAVING_TEXT : stage === 'current' && pinLocked ? PIN_LOCKED_PAD_TEXT : undefined}
        topHint={null}
      />

      <A1WrongPin visible={dialog === 'a1'} used={used} onRetry={closeDialog} onForgot={forgot} />
      <A2PinLocked visible={dialog === 'locked'} onReset={forgot} onHome={goHome} onClose={closeDialog} />
      <A2PinNotAllowed visible={dialog === 'a2' || dialog === 'a2same'} same={dialog === 'a2same'} onRetry={retryFirst} />
      <A3PinMismatch visible={dialog === 'a3'} onRetry={closeDialog} />
    </View>
  );
}
