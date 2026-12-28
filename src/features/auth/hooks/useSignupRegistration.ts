// F1c 계좌 등록(API-TR-11 purpose=SIGNUP) 보내기, 주인 탁유진 (4.2.2)
// 들어와 읽은 후보가 0개면 저절로 한 번 보내고, 그 뒤에는 「계좌 등록」이나 a3 「다시 하기」를 누를 때만 보낸다(피그마 F1c 「들어오면 → 계좌 등록(화면 없음) → s1」).
// 보냈다는 표시는 화면 밖에도 둔다(sentSession). 보내는 중에 화면이 닫혔다 같은 세션에서 다시 열리면(웹 뒤로 가기) 저절로 또 보내지 않고 「계좌 등록」을 보인다(PR #134 리뷰).
// 누를 때는 후보부터 새로 읽는다. 응답만 못 받고 서버에는 등록됐을 수 있어, 계좌가 있으면 또 보내지 않고 s1(결과를 모르면 조회부터, AGENTS.md 4). 읽기가 실패해도 보내지 않는다.
// 등록이 끝나면 후보를 다시 읽는다. MOCK 은 바로, TESTBED 는 은행 화면(lib/testbedRegistration)이 성공으로 닫히거나 그냥 닫힌 뒤.
// 실패 나누기는 F10b 와 같은 registerFailure(domain/me): a3, 가입 기한 지남, 로그인이 끝남, 다른 기기 로그인. 뒤의 셋은 F1c 후보 읽기 실패와 같은 곳으로 간다.
// 화면을 연 뒤 세션이 바뀌었으면 보내지 않고 지금 세션이 갈 곳으로 간다. 보내는 사이 로그아웃하거나 다른 계정으로 로그인했거나 화면을 떠났으면 늦게 온 결과를 버린다.
// 약관 원문(F1m)이 위에 열려 있으면 은행 화면과 토스트, 이동은 F1c 로 돌아온 뒤에 한다. a3 은 화면이 앞에 있을 때만 그린다(F1cMainAccount).

import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useRegisterAccount } from '@/api/account';
import { isApiError } from '@/api/client';
import { registerBroken, registerFailure } from '@/domain/me';
import { shouldRegisterByItself } from '@/domain/signup';
import { sessionGeneration } from '@/lib/session';
import { leaveEndedSession } from '@/lib/sessionEnd';
import { openTestbedRegistration } from '@/lib/testbedRegistration';
import { useAliveRef } from '@/lib/useAliveRef';
import type { useSingleFlight } from '@/lib/useSingleFlight';
import { useUntilFocused } from '@/lib/useUntilFocused';

import { leaveExpired, leaveForCurrentSession, leaveLost } from './leaveSignup';

type Options = {
  /** 화면을 연 세션의 차례 번호(sessionGeneration) */
  openedIn: number;
  /** 들어온 뒤 후보(API-USR-06)를 새로 읽어 성공했는지 */
  loaded: boolean;
  /** 지금 아는 후보 수 */
  count: number;
  /** 후보를 다시 읽어 개수를 준다. 실패하면 null 이고 알림은 부르는 화면이 한다(던지지 않음) */
  readAgain: () => Promise<number | null>;
  /** F1c 의 요청 잠금. 「주계좌 등록」과 같이 써서 한 번에 하나만 보낸다 */
  once: ReturnType<typeof useSingleFlight>;
};

/**
 * 계좌 등록을 마지막으로 보낸 세션의 차례 번호(sessionGeneration). 번호만 둔다(이름, 토큰은 두지 않음).
 * 로그인할 때마다 번호가 달라져, 다른 계정이나 로그아웃 뒤 다시 가입은 처음부터 한 번 저절로 보낸다
 */
let sentSession: number | null = null;

export function useSignupRegistration({ openedIn, loaded, count, readAgain, once }: Options) {
  const { mutateAsync } = useRegisterAccount();
  /** 저절로 보낼 차례를 썼는지: 이미 보냈거나(이 세션에서 앞서 연 화면이 보낸 것도) 계좌를 보였음 */
  const [used, setUsed] = useState(() => sentSession === openedIn);
  /** 누른 뒤 후보 읽기, 등록 요청부터 은행 화면이 닫히고 후보를 다시 읽을 때까지 참(once 잠금과 같은 기간) */
  const [registering, setRegistering] = useState(false);
  /** a3 계좌를 등록하지 못했어요 */
  const [failed, setFailed] = useState(false);
  const alive = useAliveRef();
  const untilFocused = useUntilFocused();

  // 계좌를 보였으면 그 뒤 다시 읽기에서 0개가 돼도 저절로 보내지 않는다(쓰는 중에 은행 화면이 갑자기 열리지 않게).
  // 등록 응답은 못 받았는데 다시 읽은 후보에 계좌가 있으면 등록된 것이라 a3 도 지운다
  if (count > 0 && (!used || failed)) {
    setUsed(true);
    setFailed(false);
  }

  /** 한 번 보내고 끝까지. mine 은 보낸 세션이 그대로이고 화면이 아직 있는지 */
  const send = async (readFirst: boolean, sentIn: number, mine: () => boolean) => {
    try {
      if (readFirst) {
        const found = await readAgain();
        if (!mine() || found !== 0) return;
      }
      const result = await mutateAsync({ purpose: 'SIGNUP' });
      if (!mine()) return;
      if (registerBroken(result)) return setFailed(true);
      if (result.authorizeUrl) {
        await untilFocused();
        if (!mine()) return;
        const outcome = await openTestbedRegistration(result, '모의 은행에서만 등록할 수 있어요');
        if (!mine()) return;
        if (outcome === 'FAILED') return setFailed(true);
      }
      // 은행 화면을 그냥 닫았을 때(CANCEL)도 다시 읽어 실제와 맞춘다
      await readAgain();
    } catch (error) {
      if (!mine()) return;
      const code = isApiError(error) ? error.code : undefined;
      const kind = registerFailure(code, isApiError(error) ? error.status : undefined);
      // 400 은 앱이 잘못 보낸 것이라 코드만 남긴다(오류 전문과 개인정보는 남기지 않음, AGENTS.md)
      if (kind === 'a2Bug') console.warn('[F1c] 계좌 등록 요청이 잘못됨', code);
      if (kind === 'a2' || kind === 'a2Bug') return setFailed(true);
      await untilFocused();
      if (!mine()) return;
      if (kind === 'signupExpired') leaveExpired(sentIn);
      else if (kind === 'replaced') leaveEndedSession({ generation: sentIn, replaced: true });
      else leaveLost();
    }
  };

  /** readFirst: 보내기 전에 후보부터 새로 읽는다. 저절로 보낼 때는 방금 읽은 뒤라 읽지 않는다 */
  const start = (readFirst: boolean) =>
    once((done) => {
      const sentIn = sessionGeneration();
      if (sentIn !== openedIn) {
        setRegistering(true);
        // 갈 곳이 다시 F1c(다른 가입 대기 계정)여도 스택의 replace 는 새 키로 새 화면을 연다. 이 화면의 도는 표시와 openedIn 은 이어지지 않는다
        void leaveForCurrentSession(() => alive.current).finally(() => {
          setRegistering(false);
          done();
        });
        return;
      }
      sentSession = sentIn;
      setUsed(true);
      setFailed(false);
      setRegistering(true);
      void send(readFirst, sentIn, () => alive.current && sessionGeneration() === sentIn).finally(() => {
        setRegistering(false);
        done();
      });
    });

  // 저절로 보내기. 화면이 앞에 있을 때만(원문 F1m 이 위에 있으면 돌아온 뒤)
  const due = shouldRegisterByItself({ loaded, count, used });
  useFocusEffect(
    useCallback(() => {
      if (due) start(false);
      // start 는 보낼 때의 값만 읽는다. due 가 참이 될 때 한 번이면 된다
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [due]),
  );

  return {
    registering,
    /** 보내기 직전도 포함. 계좌 자리를 「없어요」로 잠깐 그리지 않게 */
    waiting: registering || due,
    failed,
    /** 「계좌 등록」, a3 「다시 하기」 */
    retry: () => start(true),
    close: () => setFailed(false),
  };
}
