// F1h 계정 찾기, 아이디 확인, 피그마 1208 프론트 1649:540(12.10 흰 배경 새 판), 로그인 전 화면(역할 없음), 주인 탁유진
// 기능: F-USR-04-1 아이디 찾기, F-USR-04-2 비밀번호 재설정(앞부분). API: API-USR-16 → 17(src/api/auth.ts).
// 구역: s1 본인인증 → 「본인인증 하기」(포트원 창) → s2 아이디 확인 → 「비밀번호도 재설정」 → s3 비밀번호 → 「새 비밀번호 설정」 → F1h 이어서.
//       s2 「이 아이디로 로그인」, s3 「그냥 로그인할게요」 → F1g s1.
// 로그인한 채 왔으면(F10d, 주소 from=change) 로그인과 회원가입을 열지 않는다(4.2.2): 두 버튼과 a3 이 「비밀번호 바꾸기로 돌아가기」가 되어 F10d 로 돌아간다.
//   from 은 F1h 이어서에도 넘긴다. 비밀번호를 새로 정하면 모든 로그인이 끝나므로 그 뒤 로그인으로 가는 것은 같다.
//   모바일 웹은 인증 앱에서 돌아올 때 주소의 from 이 빠진다. 웹 로그인은 메모리에만 있어 그때는 실제로도 로그인이 풀려 있다.
//   웹에서 새로 고치면 거꾸로 from 만 남고 로그인이 풀린다. 그래서 지금 로그인도 있을 때만 로그인한 채 온 것으로 본다(PR #133 리뷰). 목업은 로그인 없이도 화면을 열어 주소만 본다.
// 알림창: 가입한 아이디 없음 a3. 창 실패나 취소, 서버가 인증을 받지 않음은 토스트 뒤 「본인인증 하기」로 다시.
// 본인인증은 포트원 V2 창이다(12.19 결정, src/lib/identity.ts). 앱이 본인인증 ID 를 만들고, 창을 마치면 바로 API-USR-16, 17 을 부른다.
//   모바일 웹은 인증 앱으로 갔다가 이 화면 주소로 돌아오고, 주소의 결과로 이어서 부른다(useIdentityReturn).
// 재설정 토큰은 주소에 넣지 않고 메모리 표(hooks/resetTicket.ts)로 F1h 이어서에 넘긴다. 주소에는 그 표의 흐름 번호만 넣는다.
// 창을 마친 본인인증 ID 는 화면에 두고, 그 뒤 API-USR-16 만 실패하면(503 등) 「아이디 찾기」는 창 없이 같은 ID 로 API-USR-16 부터 다시 부른다.
// API-USR-17 이 실패하면 1회용 확인 토큰이 이미 쓰였을 수 있어 같은 ID 로 다시 부르지 않고 본인인증부터 새로(12.19 곽호윤 답).
// 들어오는 곳: F1a, F1g 「아이디 찾기」, 「비밀번호 재설정」, F1b a4 「비밀번호를 잊었어요」, F10d 「지금 비밀번호가 기억 안 나요」(12.17 결정, F1k 없음).

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { isApiError, USE_MOCK } from '@/api/client';
import { type FoundAccount, useFindLoginId } from '@/api/auth';
import { FIND_RESULT_UNKNOWN } from '@/api/findLoginIdStep';
import { dotDateOf } from '@/domain/dates';
import { acceptReturnedIdentity, CAN_SKIP_IDENTITY, IDENTITY_FAILED_TEXT, startIdentityVerification, testIdentityId } from '@/lib/identity';
import { TEST_IDENTITY_PREFIX } from '@/lib/identityReturn';
import { loginKindNow } from '@/lib/session';
import { useAliveRef } from '@/lib/useAliveRef';
import { useIdentityReturn } from '@/lib/useIdentityReturn';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';

import { A3NoAccount, BACK_TO_PASSWORD } from './F1hFindAccount.dialogs';
import { styles } from './F1hFindAccount.styles';
import { saveResetTicket } from './hooks/resetTicket';
import { FoundPlate, ResetOfferPlate } from './parts/FoundPlates';
import { IdentityPlate } from './parts/IdentityPlate';

type Stage = 'verify' | 'found' | 'offer';
type Dialog = 'a3' | null;

const STEPS = ['본인인증', '아이디 확인'] as const;
/** 피그마 F1h s2 만세 수달 184 */
const OTTER_FOUND_WIDTH = 184;

const errorCode = (error: unknown) => (isApiError(error) ? error.code : undefined);
/** 창을 마친 본인인증 ID 를 서버가 받지 않을 때(API-USR-16, 창을 다시 열어야 함). API-USR-17 실패는 FIND_RESULT_UNKNOWN */
const ID_UNUSABLE = new Set(['IDENTITY_NOT_VERIFIED']);
const errorText = (error: unknown) => (isApiError(error) ? error.message : '잠시 뒤 다시 해 주세요.');

/** F1g 로그인으로. 스택에 F1g 가 있으면 거기로 돌아가고, 없으면 F1g 를 연다 */
function goLogin() {
  router.dismissTo('/(auth)/login-id');
}

/** 온 비밀번호 바꾸기(F10d)로. 스택에 있으면 쓰던 화면으로, 없으면(새로고침) 아래에 내 정보(F10a)를 깔고 새로 연다(withAnchor, app/(tabs)/me/_layout.tsx) */
function goPassword() {
  router.dismissTo('/(tabs)/me/password', { withAnchor: true });
}

export function F1hFindAccount() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  /** 로그인한 채(F10d 에서) 왔고 그 로그인이 아직 있는지 */
  const signedIn = from === 'change' && (USE_MOCK || (loginKindNow() ?? 'none') !== 'none');
  const [stage, setStage] = useState<Stage>('verify');
  /** 포트원 창을 여는 중 */
  const [opening, setOpening] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [found, setFound] = useState<FoundAccount | null>(null);
  /** 창을 마친 본인인증 ID. 있으면 「본인인증 완료」, 버튼은 「아이디 찾기」(창 없이 서버 확인만 다시) */
  const [verifiedId, setVerifiedId] = useState<string | null>(null);
  const [resetFlow, setResetFlow] = useState<string | null>(null);
  const once = useSingleFlight();
  const alive = useAliveRef();
  const findLoginId = useFindLoginId();

  const busy = opening || findLoginId.isPending;

  /** 창을 마친 ID 로 API-USR-16 → 17 */
  const findWith = (identityVerificationId: string, done: () => void) => {
    setVerifiedId(identityVerificationId);
    findLoginId
      .mutateAsync(identityVerificationId)
      .then((result) => {
        // 응답이 오기 전에 화면을 떠났으면 재설정 표를 쓰지 않는다(뒤에 연 찾기의 표를 덮지 않게, PR #50 리뷰)
        if (!alive.current) return;
        setResetFlow(saveResetTicket(result.passwordResetToken, result.maskedLoginId));
        setFound(result);
        setStage('found');
      })
      .catch((error: unknown) => {
        if (!alive.current) return;
        const failure = errorCode(error);
        if (ID_UNUSABLE.has(failure ?? '')) {
          // 서버가 이 인증을 받지 않음(실패, 취소, 시간 지남): 창부터 다시
          setVerifiedId(null);
          toast(IDENTITY_FAILED_TEXT);
        } else if (failure === FIND_RESULT_UNKNOWN) {
          // API-USR-17 실패: 확인 토큰이 이미 쓰였을 수 있어 같은 ID 로 API-USR-16 을 다시 부르지 않는다
          setVerifiedId(null);
          toast(errorText(error));
        } else if (failure === 'ACCOUNT_NOT_FOUND') setDialog('a3');
        // 그 밖(API-USR-16 의 인터넷 끊김, 503 등): 창을 마친 ID 는 두고 「아이디 찾기」로 같은 ID 를 다시 확인한다
        else toast(errorText(error));
      })
      .finally(done);
  };

  // 「본인인증 하기」: 포트원 창 → 마치면 바로 아이디 찾기. 창을 마친 ID 가 있으면 창 없이 서버 확인만 다시
  const verify = () =>
    once((done) => {
      if (busy) return done();
      if (verifiedId) return findWith(verifiedId, done);
      setOpening(true);
      startIdentityVerification()
        .then((outcome) => {
          setOpening(false);
          // 모바일 웹: 인증 앱으로 떠남. 돌아오면 useIdentityReturn 이 잇는다
          if (outcome.kind === 'away') return done();
          // 창이 열린 채 이 화면을 떠났으면(브라우저 「뒤로」) API-USR-16, 17 을 보내지 않는다
          if (!alive.current) return done();
          findWith(outcome.identityVerificationId, done);
        })
        .catch((error: unknown) => {
          setOpening(false);
          // 창이 열린 채 이 화면을 떠나 창이 취소로 닫혔으면(테스트 인증 창) 다른 화면에 토스트를 띄우지 않는다
          if (alive.current) toast(errorText(error));
          done();
        });
    });

  // 「테스트 본인인증 통과」(개발 모드 + 실제 API): 창 없이 시험 ID 로 서버에 바로
  const skipVerify = () =>
    once((done) => {
      if (busy) return done();
      try {
        findWith(testIdentityId(), done);
      } catch (error) {
        toast(errorText(error));
        done();
      }
    });

  // 모바일 웹에서 인증 앱을 다녀와 다시 열린 화면: 주소의 결과로 잇는다(한 번만)
  // 다른 요청을 보내는 중이라 시작하지 못하면 false(받지 않음): 결과를 버리지 않고 놓아 둔다
  // 목업은 창 응답처럼 목업이 먼저 받는다(「본인인증 창 실패」 스위치면 API-USR-16 을 부르지 않고 창 실패 토스트, PR #54 코드레빗)
  useIdentityReturn((result) => {
    if (result.kind === 'failed') {
      toast(IDENTITY_FAILED_TEXT);
      return true;
    }
    let started = false;
    once((done) => {
      started = true;
      setOpening(true);
      acceptReturnedIdentity(result.identityVerificationId)
        .then((identityVerificationId) => {
          setOpening(false);
          if (!alive.current) return done();
          findWith(identityVerificationId, done);
        })
        .catch((error: unknown) => {
          setOpening(false);
          if (alive.current) toast(errorText(error));
          done();
        });
    });
    return started;
  });

  // a3 「다시 확인하기」: s1 처음으로(다른 사람 휴대폰으로 인증했을 수 있어 창부터 다시)
  const recheck = () => {
    setDialog(null);
    setVerifiedId(null);
  };
  const signup = () => {
    setDialog(null);
    router.replace('/(auth)/signup');
  };
  const backToPassword = () => {
    setDialog(null);
    goPassword();
  };
  const openNewPassword = () => {
    const flow = resetFlow ?? '';
    router.push({ pathname: '/(auth)/new-password', params: signedIn ? { flow, from } : { flow } });
  };

  const goBack = () => {
    if (busy) return;
    if (stage === 'offer') {
      setStage('found');
      return;
    }
    if (router.canGoBack()) router.back();
    else if (signedIn) goPassword();
    else router.replace('/(auth)/login');
  };

  const footer =
    stage === 'verify' ? (
      <View style={styles.footer}>
        <Button label={verifiedId ? '아이디 찾기' : '본인인증 하기'} onPress={verify} busy={busy} />
        {CAN_SKIP_IDENTITY && !verifiedId ? <Button label="테스트 본인인증 통과" kind="white" onPress={skipVerify} disabled={busy} /> : null}
      </View>
    ) : stage === 'found' ? (
      <View style={styles.footer}>
        <Button label={signedIn ? BACK_TO_PASSWORD : '이 아이디로 로그인'} onPress={signedIn ? goPassword : goLogin} />
        <Button label="비밀번호도 재설정" kind="white" onPress={() => setStage('offer')} />
      </View>
    ) : (
      <View style={styles.footer}>
        <Button label="새 비밀번호 설정" onPress={openNewPassword} />
        <Button label={signedIn ? BACK_TO_PASSWORD : '그냥 로그인할게요'} kind="text" onPress={signedIn ? goPassword : goLogin} />
      </View>
    );

  return (
    <Page title="아이디 찾기" onBack={goBack} progress={<StepProgress steps={STEPS} current={stage === 'verify' ? 0 : 1} />} footer={footer}>
      <View style={styles.body}>
        {stage === 'verify' ? (
          <>
            <BubbleHeader otter="laptopId" title="아이디 찾기" />
            <IdentityPlate verified={verifiedId !== null} test={verifiedId?.startsWith(TEST_IDENTITY_PREFIX) ?? false} />
          </>
        ) : null}
        {stage === 'found' && found ? (
          <>
            <View style={styles.otterRow}>
              <Otter pose="handsUp" width={OTTER_FOUND_WIDTH} />
            </View>
            <FoundPlate name={found.name} maskedLoginId={found.maskedLoginId} joinedText={dotDateOf(found.createdAt)} />
          </>
        ) : null}
        {stage === 'offer' && found ? <ResetOfferPlate maskedLoginId={found.maskedLoginId} /> : null}
      </View>
      <A3NoAccount visible={dialog === 'a3'} onSignup={signup} onRecheck={recheck} onPassword={signedIn ? backToPassword : undefined} />
    </Page>
  );
}
