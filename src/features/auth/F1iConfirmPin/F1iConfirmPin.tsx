// F1i PIN 확인, 피그마 1208 프론트 12.10 흰 배경 새 판 1649:1028(화면 1649:1031, 보내는 중 조각 1649:1288), 주인 탁유진
// 기능: F-USR-09 PIN 확인과 잠김, F-TR-02 대여 송금, F-TR-04 갚기 앞 단계. API: API-USR-09 POST /me/pin/approvals(src/api/pin.ts).
// 화면 주소가 없는 부품이다(12.19 결정). 송금(F4f s2, 진성민)과 갚기(F6, 탁유진) 화면이 자기 주소 안에서 이 부품을 그린다.
//   PIN 이 맞으면 받은 1회용 승인 토큰을 onApproved 로 넘긴다. 부른 화면이 그 토큰으로 송금(API-CTR-23)이나 갚기(API-TR-04)를 보내고,
//   보내는 동안 sending 을 켜면 숫자판이 잠기고 「은행에 보내는 중이에요」가 보인다. 결과 화면(F4, F6f)도 부른 화면이 맡는다.
//   승인 토큰은 화면 메모리에만 둔다(주소, 저장소, 로그에 넣지 않음). 끝나는 때(expiresAt)가 지나면 부른 화면이 PIN 부터 다시 받는다.
// 구역: s1 보내기 전 확인(보내는 돈, 받는 사람, 내 주계좌 → 상대 주계좌) → s2 PIN 6자리(6자리가 차면 바로 확인, 입력 버튼 없음).
// 알림창(F1iConfirmPin.dialogs): a1 틀림(틀린 횟수 n/5), a2 5번 틀려 잠김. 「PIN을 잊었어요」, a2 「새 PIN 설정」 → F1j s1.
//   F1j 를 마치면 이 화면으로 돌아오고(12.19 결정) 내 정보를 다시 읽어 잠김과 틀린 횟수를 새로 보인다.
// 틀린 횟수는 서버가 센다. 처음은 내 정보(pinFailedCount), 틀린 뒤에는 오류의 남은 횟수(remainingAttempts)를 보인다.
// 누른 숫자는 ref 에만 둔다(usePinInput). PIN 은 sealOnce 로 감싸 보내 요청 기록(variables)에 남지 않는다. 화면이 가려지면 점을 비운다.
// 화면이 가려질 때마다 차례(focusGen)를 올린다. 가려지기 전에 보낸 요청의 응답, 오류, 내 정보 읽기는 받지 않는다(F1j 를 연 뒤 늦게 온 승인 등, PR #52 코드레빗).
//   확인하는 동안에는 「PIN을 잊었어요」도 누를 수 없다.
// 서버가 잠김(PIN_LOCKED)을 알리면 그 뒤 내 정보를 새로 읽어 잠김이 풀렸다고 확인할 때까지 숫자판을 잠가 둔다(내 정보 읽기가 실패해도).
// 잠김 창(a2)은 이 화면이 앞에 있을 때만 띄운다. 가려진 동안(F1j) 잠김으로 바뀌면 돌아왔을 때 다시 읽은 내 정보로 띄운다(PR #52 코드레빗).
// 갚기(12.20 F6a s3 2308:311, F6g s3)는 stepPlate 를 넘긴다: 수달 말풍선 대신 큰 제목(「보내기 전 마지막 확인 / PIN을 입력해 주세요」),
//   판 하나 「PIN 입력」(n / N) 안에 보내는 돈 카드(parts/SendMoneyCard)와 PIN 점, 흰 알약 「PIN을 잊었어요」.
//   높이별(안전 영역 뺀 높이, domain/pinCheck.ts confirmPinLayout): 900 이상은 큰 제목 + 보내는 돈 카드,
//   790~900(844 피그마 a1~a4 2308:779)은 큰 제목만(카드 없음), 790 아래는 큰 제목도 뺀다.
//   카드가 빠지는 900 아래부터는 받는 사람과 금액을 위 제목에 올린다(「도윤님께 3만원」, confirmPinTitle, PR #69 코드레빗).
//   알림창 a1, a2 위에는 걱정 수달(2308:865, 2308:966),
//   a1 은 제목 아래 틀린 횟수 막대 5칸과 빨간 「틀린 횟수 2/5」(2308:872~878).
//   넘기지 않으면 12.10 모양 그대로다(송금 F4f, 탁유진 10번 더함).

import { router, Stack, useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isApiError } from '@/api/client';
import { useApprovePin } from '@/api/pin';
import { useMe } from '@/api/user';
import { approvalFailure, confirmPinLayout, confirmPinTitle, PIN_LOCKED_PAD_TEXT, PIN_NOT_SET_TEXT, PIN_RETRY_TEXT, remainingFrom, triesUsed } from '@/domain/pinCheck';
import { sealOnce } from '@/lib/sealOnce';
import { useAliveRef } from '@/lib/useAliveRef';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { PinApprovalResponse } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Page } from '@/ui/Page';
import { PinPad } from '@/ui/PinPad';
import { toast } from '@/ui/toast';
import { usePinInput } from '@/ui/usePinInput';

import { PinCheckPlate } from '../parts/PinCheckPlate';
import { A1WrongPin, A2PinLocked } from './F1iConfirmPin.dialogs';
import { styles } from './F1iConfirmPin.styles';
import { SendMoneyCard } from './parts/SendMoneyCard';
import { SendSummaryPlate } from './parts/SendSummaryPlate';

/** 무엇을 승인하는지. 대여 송금은 계약, 갚기는 회차 */
export type PinConfirmTarget = { purpose: 'DISBURSE'; contractId: number } | { purpose: 'REPAY'; installmentId: number };

type Props = {
  target: PinConfirmTarget;
  /** 보내는 돈(원). 서버 값을 넘긴다 */
  amount: number;
  /** 받는 사람 실명 */
  peerName: string;
  /** PIN 이 맞으면 받은 승인 토큰(1회용). 부른 화면이 이어서 송금이나 갚기를 보낸다 */
  onApproved: (approval: PinApprovalResponse) => void;
  /** 부른 화면이 송금이나 갚기를 보내는 동안 true: 숫자판을 잠그고 「은행에 보내는 중이에요」 */
  sending?: boolean;
  /** 위 뒤로 버튼. 보내는 중에는 누를 수 없다 */
  onBack: () => void;
  /**
   * iOS 밀어서 뒤로를 켤지(기본 켬, 확인 중과 보내는 중은 늘 끔). 밀면 부르는 화면의 주소가 통째로 닫히므로,
   * F4f 처럼 같은 주소 안에 앞 단계가 있는 화면은 false 를 넘긴다. F1i 가 그릴 때마다 이 옵션을 다시 정해서
   * 부르는 화면이 따로 꺼도 덮어써지기 때문에 여기로 받는다(PR #52 리뷰)
   */
  swipeBack?: boolean;
  /**
   * 갚기 모양(12.20 F6a s3): 판 번호와 전체 단계 수(「3 / 5」), 보내는 돈 카드 머리(「2-2회차 갚기」).
   * 주면 수달 말풍선 대신 큰 제목과 판 하나로 그린다. 없으면 12.10 모양(판 둘)
   */
  stepPlate?: { index: number; total: number; cardLabel: string };
};

const errorText = (error: unknown) => (isApiError(error) ? error.message : PIN_RETRY_TEXT);

/** 「PIN을 잊었어요」, a2 「새 PIN 설정」 → F1j. 마치면 이 화면으로 돌아온다 */
function goResetPin() {
  router.push({ pathname: '/(auth)/reset-pin', params: { from: 'confirm' } });
}

function goHome() {
  router.dismissTo('/(tabs)/home');
}

export function F1iConfirmPin({ target, amount, peerName, onApproved, sending = false, onBack, swipeBack = true, stepPlate }: Props) {
  const insets = useSafeAreaInsets();
  const windowHeight = useWindowDimensions().height;
  const me = useMe();
  const approve = useApprovePin();
  const once = useSingleFlight();
  const alive = useAliveRef();
  const [wrongOpen, setWrongOpen] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);
  /** 마지막으로 틀렸을 때 서버가 준 남은 횟수. 없으면 내 정보의 틀린 횟수를 보인다 */
  const [remaining, setRemaining] = useState<number | null>(null);
  /** 응답이 올 때마다 하나씩 올려 점을 비운다 */
  const [turn, setTurn] = useState(0);
  /** 화면이 가려질 때마다 1씩 오른다. 요청을 보낸 때의 값과 다르면 그 응답은 받지 않는다 */
  const focusGen = useRef(0);
  /** 서버가 PIN_LOCKED 를 준 때(내 정보 받은 때와 견줌). 그 뒤 새로 읽은 내 정보가 풀림이라고 할 때까지 잠근다 */
  const [lockedAt, setLockedAt] = useState<number | null>(null);
  const onApprovedRef = useRef(onApproved);
  useEffect(() => {
    onApprovedRef.current = onApproved;
  }, [onApproved]);

  const serverLocked = lockedAt !== null && !(me.dataUpdatedAt > lockedAt && me.data?.pinLocked === false);
  const pinLocked = me.data?.pinLocked === true || serverLocked;
  const used = triesUsed(remaining, me.data?.pinFailedCount);
  // 내 정보가 잠김으로 바뀌면(다른 화면에서 5번 틀림, 개발 스위치) 그때 a2 를 띄운다. 그리는 동안 이전 값과 견준다(effect 안 setState 대신)
  // 이 화면이 가려진 동안(F1j 위)에는 띄우지 않는다: 돌아오면 포커스 때 다시 읽은 내 정보로 띄운다(PR #52 코드레빗)
  const focused = useIsFocused();
  const [seenLocked, setSeenLocked] = useState(false);
  if (pinLocked !== seenLocked) {
    setSeenLocked(pinLocked);
    if (pinLocked && focused) setLockOpen(true);
  }
  const pending = approve.isPending;

  const onPin = useCallback(
    (pin: string) => {
      once((done) => {
        const body = target.purpose === 'DISBURSE' ? { pin, purpose: target.purpose, targetId: target.contractId } : { pin, purpose: target.purpose, targetId: target.installmentId };
        const sentAt = focusGen.current;
        /** 이 화면이 아직 있고, 보낸 뒤 가려지지 않았는지 */
        const current = () => alive.current && sentAt === focusGen.current;
        approve.mutate(sealOnce(body), {
          onSuccess: (approval) => {
            approve.reset();
            if (!current()) return;
            setRemaining(null);
            setTurn((now) => now + 1);
            onApprovedRef.current(approval);
          },
          onError: (error) => {
            approve.reset();
            if (!current()) return;
            setTurn((now) => now + 1);
            const left = remainingFrom(isApiError(error) ? error.details : undefined);
            const failure = approvalFailure(isApiError(error) ? error.code : undefined, left);
            if (failure === 'wrong') {
              setRemaining(left);
              setWrongOpen(true);
            } else if (failure === 'locked') {
              setRemaining(0);
              setLockedAt(Date.now());
              setLockOpen(true);
            } else {
              toast(failure === 'notSet' ? PIN_NOT_SET_TEXT : errorText(error));
            }
          },
          onSettled: () => done(),
        });
      });
    },
    [alive, approve, once, target],
  );
  const input = usePinInput(onPin);
  const { clear } = input;

  useEffect(() => {
    clear();
  }, [turn, clear]);

  // 화면이 보이면(처음 열 때, F1j 에서 돌아옴) 내 정보를 다시 읽어 서버 값으로 횟수를 보이고, 잠겨 있으면 a2 를 띄운다. 가려지면 점과 창을 비운다
  // 가려질 때 approve.reset() 은 부르지 않는다: 진행 중 요청의 콜백(onSettled 의 done)까지 끊겨 숫자판이 잠긴 채 남는다.
  // PIN 은 sealOnce 로 보내 요청 기록에 남지 않고, 늦은 응답은 focusGen 으로 버리며 콜백이 reset() 한다
  const { refetch } = me;
  useFocusEffect(
    useCallback(() => {
      setRemaining(null);
      const shownAt = focusGen.current;
      void refetch().then((result) => {
        if (alive.current && shownAt === focusGen.current && result.data?.pinLocked) setLockOpen(true);
      });
      return () => {
        focusGen.current += 1;
        clear();
        setWrongOpen(false);
        setLockOpen(false);
      };
    }, [alive, clear, refetch]),
  );

  const busy = pending || sending;
  const back = () => {
    if (busy) return;
    clear();
    onBack();
  };

  // 안드로이드 뒤로 키: 위 뒤로 버튼과 같다(확인 중, 보내는 중에는 막고, 아니면 onBack). 키를 그냥 두면 부르는 화면 주소가
  // 통째로 닫혀 같은 주소 안의 앞 단계(F4f s1 등)를 건너뛴다(PR #52 리뷰). 이 화면이 앞에 있을 때만 듣는다
  const backRef = useRef(back);
  useEffect(() => {
    backRef.current = back;
  });
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        backRef.current();
        return true;
      });
      return () => sub.remove();
    }, []),
  );

  const forgot = () => {
    if (busy) return;
    setWrongOpen(false);
    setLockOpen(false);
    goResetPin();
  };

  const usableHeight = windowHeight - insets.top - insets.bottom;
  const repay = stepPlate !== undefined;
  const { compact, tight, small, moneyShown } = confirmPinLayout(usableHeight, repay);
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ gestureEnabled: swipeBack && !busy }} />
      {/* 받는 사람과 금액이 판에서 빠지면 위 제목으로(대여 송금 712 아래, 갚기 모양 900 아래). 판과 제목이 같은 moneyShown 을 본다. 갚기 모양은 「3만원」 붙여 씀 */}
      <Page title={confirmPinTitle({ repay, moneyShown, peerName, amount })} onBack={back}>
        {stepPlate ? (
          <View style={styles.body}>
            {tight ? null : (
              <View style={styles.heading}>
                <Text style={styles.headingLead}>보내기 전 마지막 확인</Text>
                <Text style={styles.headingTitle} accessibilityRole="header">
                  PIN을 입력해 주세요
                </Text>
              </View>
            )}
            <PinCheckPlate
              index={stepPlate.index}
              total={stepPlate.total}
              title="PIN 입력"
              top={moneyShown ? <SendMoneyCard label={stepPlate.cardLabel} amount={amount} peerName={peerName} /> : null}
              look="pill"
              filled={input.filled}
              used={used}
              onForgot={forgot}
              sending={sending}
              forgotOff={pending}
            />
          </View>
        ) : (
          <View style={styles.body}>
            {compact ? null : <BubbleHeader otter="laptopPassword" lead={{ kind: 'note', text: '보내기 전 마지막 확인' }} title="PIN을 입력해 주세요" />}
            {moneyShown ? <SendSummaryPlate amount={amount} peerName={peerName} tight={tight} /> : null}
            <PinCheckPlate
              index={small ? 1 : 2}
              title="PIN 6자리"
              filled={input.filled}
              used={used}
              onForgot={forgot}
              sending={sending}
              forgotOff={pending}
            />
          </View>
        )}
      </Page>
      <PinPad
        input={input}
        disabled={pending || pinLocked || wrongOpen || lockOpen || me.isPending}
        lockedText={sending ? '보내는 동안 숫자판은 잠겨요' : pinLocked ? PIN_LOCKED_PAD_TEXT : undefined}
        topHint={small ? null : undefined}
        bottomHint={small ? undefined : '6자리를 다 누르면 바로 보내요'}
      />

      <A1WrongPin visible={wrongOpen} used={used} onRetry={() => setWrongOpen(false)} onForgot={forgot} repay={repay} />
      <A2PinLocked visible={lockOpen} onReset={forgot} onHome={goHome} onClose={() => setLockOpen(false)} repay={repay} />
    </View>
  );
}
