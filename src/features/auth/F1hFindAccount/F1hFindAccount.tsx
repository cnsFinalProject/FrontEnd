// F1h 계정 찾기, 아이디 확인, 피그마 1208 프론트 1649:540(12.10 흰 배경 새 판), 로그인 전 화면(역할 없음), 주인 탁유진
// 기능: F-USR-04-1 아이디 찾기, F-USR-04-2 비밀번호 재설정(앞부분). API: API-USR-16 → 17(src/api/auth.ts).
// 구역: s1 본인인증 → 「아이디 찾기」 → s2 아이디 확인 → 「비밀번호도 재설정」 → s3 비밀번호 → 「새 비밀번호 설정」 → F1h 이어서.
//       s2 「이 아이디로 로그인」, s3 「그냥 로그인할게요」 → F1g s1.
// 알림창: 번호 틀림 a1, 3분 지남 a2, 가입한 아이디 없음 a3.
// 본인인증은 피그마대로 화면 안 입력칸과 6자리 문자 인증이다. 포트원과 잇는 법은 미정이라 지금은 목업만 돈다(src/lib/identity.ts, 12.17 결정).
// 재설정 토큰은 주소에 넣지 않고 메모리 표(hooks/resetTicket.ts)로 F1h 이어서에 넘긴다. 주소에는 그 표의 흐름 번호만 넣는다.
// 번호 확인이 되면 본인인증 ID 를 화면에 두고, 그 뒤 API-USR-16, 17 만 실패하면 다음 「아이디 찾기」는 문자 없이 API-USR-16 부터 다시 부른다.
// 들어오는 곳: F1a, F1g 「아이디 찾기」, 「비밀번호 재설정」, F1b a4 「비밀번호를 잊었어요」, F10d 「지금 비밀번호가 기억 안 나요」(12.17 결정, F1k 없음).

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { type TextInputInstance, View } from 'react-native';

import { isApiError } from '@/api/client';
import { type FoundAccount, useFindLoginId } from '@/api/auth';
import { dotDateOf, kstDateOf } from '@/domain/dates';
import { canRequestCode, CARRIERS, CODE_LENGTH, type IdentityForm } from '@/domain/identityForm';
import { confirmIdentityCode, sendIdentityCode } from '@/lib/identity';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';
import { useNow } from '@/ui/useNow';

import { A1CodeWrong, A2CodeExpired, A3NoAccount } from './F1hFindAccount.dialogs';
import { styles } from './F1hFindAccount.styles';
import { saveResetTicket } from './hooks/resetTicket';
import { FoundPlate, ResetOfferPlate } from './parts/FoundPlates';
import { IdentityPlate } from './parts/IdentityPlate';

type Stage = 'verify' | 'found' | 'offer';
type Dialog = 'a1' | 'a2' | 'a3' | null;

const STEPS = ['본인인증', '아이디 확인'] as const;
/** 피그마 F1h s2 만세 수달 184 */
const OTTER_FOUND_WIDTH = 184;
const EMPTY_FORM: IdentityForm = { carrier: CARRIERS[0], name: '', birthDate: '', phone: '' };

const errorCode = (error: unknown) => (isApiError(error) ? error.code : undefined);
/** 확인한 본인인증 ID 를 서버가 더 받지 않을 때(번호를 다시 받아야 함) */
const ID_UNUSABLE = new Set(['IDENTITY_NOT_VERIFIED', 'IDENTITY_CODE_EXPIRED', 'VERIFICATION_TOKEN_INVALID']);
const errorText = (error: unknown) => (isApiError(error) ? error.message : '잠시 뒤 다시 해 주세요.');

/** F1g 로그인으로. 스택에 F1g 가 있으면 거기로 돌아가고, 없으면 F1g 를 연다 */
function goLogin() {
  router.dismissTo('/(auth)/login-id');
}

export function F1hFindAccount() {
  const [stage, setStage] = useState<Stage>('verify');
  const [form, setForm] = useState<IdentityForm>(EMPTY_FORM);
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [found, setFound] = useState<FoundAccount | null>(null);
  /** 번호 확인이 끝난 본인인증 ID. 있으면 3분 막대 대신 「본인인증 완료」 */
  const [verifiedId, setVerifiedId] = useState<string | null>(null);
  const [resetFlow, setResetFlow] = useState<string | null>(null);
  const codeRef = useRef<TextInputInstance>(null);
  const once = useSingleFlight();
  const findLoginId = useFindLoginId();

  const now = useNow(1000);
  const sent = expiresAt !== null;
  const leftMs = expiresAt === null ? null : Math.max(0, expiresAt - now);
  const busy = confirming || findLoginId.isPending;

  // 3분이 지나면 a2 (한 번 보낸 번호마다 한 번).
  // 번호를 다시 받는 중이면 기다린다(새 번호가 오면 끝 시각이 바뀌어 뜨지 않고, 실패하면 그때 뜬다).
  // 번호 확인이 끝났으면 막대는 더 쓰지 않는다(조회 중 시간이 지나도 a3 등 결과 알림을 덮지 않게)
  const expiredShown = useRef<number | null>(null);
  useEffect(() => {
    if (stage !== 'verify' || expiresAt === null || leftMs !== 0 || busy || sending || verifiedId !== null) return;
    if (expiredShown.current === expiresAt) return;
    expiredShown.current = expiresAt;
    setDialog('a2');
  }, [stage, expiresAt, leftMs, busy, sending, verifiedId]);

  // 번호를 (다시) 보내면 6칸이 그려진 뒤 커서를 6칸으로
  useEffect(() => {
    if (expiresAt !== null) codeRef.current?.focus();
  }, [expiresAt]);

  const sendCode = () =>
    once((done) => {
      const resend = sent;
      setSending(true);
      sendIdentityCode(form)
        .then((until) => {
          setExpiresAt(until);
          setVerifiedId(null);
          setCode('');
          if (resend) toast('인증번호를 다시 보냈어요');
        })
        .catch((error: unknown) => toast(errorText(error)))
        .finally(() => {
          setSending(false);
          done();
        });
    });

  const canFind = !sending && (verifiedId !== null || (sent && code.length === CODE_LENGTH && (leftMs ?? 0) > 0));

  const find = () => {
    if (!canFind) return;
    once((done) => {
      setConfirming(true);
      // 이미 확인한 ID 가 있으면 문자 확인은 건너뛴다
      const verified = verifiedId
        ? Promise.resolve(verifiedId)
        : confirmIdentityCode(code).then((id) => {
            setVerifiedId(id);
            return id;
          });
      verified
        .then((identityVerificationId) => findLoginId.mutateAsync(identityVerificationId))
        .then((result) => {
          setResetFlow(saveResetTicket(result.passwordResetToken, result.maskedLoginId));
          setFound(result);
          setStage('found');
        })
        .catch((error: unknown) => {
          const failure = errorCode(error);
          if (failure === 'IDENTITY_CODE_WRONG') setDialog('a1');
          else if (failure === 'IDENTITY_CODE_EXPIRED' || ID_UNUSABLE.has(failure ?? '')) {
            // 번호가 끝났거나, 확인한 ID 를 서버가 더 받지 않음: 번호를 비우고 다시 받게 한다(a2 「인증번호 다시 받기」)
            setVerifiedId(null);
            setCode('');
            expiredShown.current = expiresAt;
            setDialog('a2');
          } else if (failure === 'ACCOUNT_NOT_FOUND') setDialog('a3');
          // 그 밖(인터넷 끊김 등): 확인한 ID 는 두고 「아이디 찾기」로 다시 해 볼 수 있다. 확인 전이면 같은 번호로 다시 확인한다
          else toast(errorText(error));
        })
        .finally(() => {
          setConfirming(false);
          done();
        });
    });
  };

  // a1 「다시 입력하기」: 6칸 비우고 s1
  const retype = () => {
    setDialog(null);
    setCode('');
    codeRef.current?.focus();
  };
  const resendFromDialog = () => {
    setDialog(null);
    sendCode();
  };
  // a3 「다시 확인하기」: 본인 정보를 고칠 수 있게 s1 처음으로(넣은 값은 둔다)
  const recheck = () => {
    setDialog(null);
    setExpiresAt(null);
    setVerifiedId(null);
    setCode('');
  };
  const signup = () => {
    setDialog(null);
    router.replace('/(auth)/signup');
  };

  const goBack = () => {
    if (busy) return;
    if (stage === 'offer') {
      setStage('found');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/(auth)/login');
  };

  const footer =
    stage === 'verify' ? (
      <Button label="아이디 찾기" onPress={find} disabled={!canFind} busy={busy} />
    ) : stage === 'found' ? (
      <View style={styles.footer}>
        <Button label="이 아이디로 로그인" onPress={goLogin} />
        <Button label="비밀번호도 재설정" kind="white" onPress={() => setStage('offer')} />
      </View>
    ) : (
      <View style={styles.footer}>
        <Button label="새 비밀번호 설정" onPress={() => router.push({ pathname: '/(auth)/new-password', params: { flow: resetFlow ?? '' } })} />
        <Button label="그냥 로그인할게요" kind="text" onPress={goLogin} />
      </View>
    );

  return (
    <Page title="아이디 찾기" onBack={goBack} progress={<StepProgress steps={STEPS} current={stage === 'verify' ? 0 : 1} />} footer={footer}>
      <View style={styles.body}>
        {stage === 'verify' ? (
          <>
            <BubbleHeader otter="laptopId" title="아이디 찾기" />
            <IdentityPlate
              form={form}
              onForm={setForm}
              canSend={canRequestCode(form, kstDateOf(now))}
              sent={sent}
              sending={sending}
              onSend={sendCode}
              code={code}
              onCode={setCode}
              codeRef={codeRef}
              leftMs={leftMs}
              verified={verifiedId !== null}
              busy={busy}
            />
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
      <A1CodeWrong visible={dialog === 'a1'} onRetype={retype} onResend={resendFromDialog} />
      <A2CodeExpired visible={dialog === 'a2'} onResend={resendFromDialog} onClose={() => setDialog(null)} />
      <A3NoAccount visible={dialog === 'a3'} onSignup={signup} onRecheck={recheck} />
    </Page>
  );
}
