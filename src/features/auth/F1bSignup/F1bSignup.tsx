// F1b 가입, 아이디부터 본인인증까지, 피그마 1208 프론트 1648:87(12.10 흰 배경 새 판), 로그인 전 화면(역할 없음), 주인 탁유진
// 기능: F-USR-01 가입, F-USR-05 본인인증(포트원 테스트 채널, 지금은 목업만), F-USR-06 가입 제한, F-USR-07 약관.
// API: API-USR-01 → 02 → 03, 04 → (본인인증 창) → 05 (src/api/auth.ts). 끝나면 가입 대기(PENDING)와 가입 전용 토큰.
// 구역(한 번에 하나): s1 아이디와 비밀번호 → 「약관 동의」 → a1 → s2 약관 → 「본인인증하기」 → s3 안내 → 「휴대폰으로 인증하기」 →
//   s4 본인인증(F1h 와 같은 판) → 「인증 완료」 → s5 인증 완료 → 「주계좌 등록」 → F1c s1.
// 알림창(F1bSignup.dialogs): a1 아이디 확인, a5 쓰는 아이디, a6 비밀번호 규칙, a2 본인인증 못 함(s4 「취소」 포함), a3 만 19세 미만,
//   a4 이미 가입, a7 진행하던 가입, a8 결과 모름. 인증번호 틀림, 3분 지남은 F1h a1, a2(12.18 결정).
// 가입 요청 토큰(30분)은 기기에 저장하지 않고 앱 메모리에만 둔다(signupMemory). 화면을 나갔다 와서 같은 아이디로 「약관 동의」를 누르면
//   새 요청 없이 s2 부터 잇는다(다른 아이디면 새 가입 요청).
// 가입 시간이 지나면 토스트 뒤 s1 처음부터(12.18 결정).
// 본인인증 결과를 모를 때(a8)는 같은 본인인증 ID 로 다시 확인만 한다(새 인증을 시키지 않음, F-USR-05).

import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, type TextInputInstance, View } from 'react-native';

import { agreeSignupTerms, checkLoginId, startSignup, useConfirmSignupIdentity, useSignupTerms } from '@/api/auth';
import { isApiError } from '@/api/client';
import { kstDateOf } from '@/domain/dates';
import { canRequestCode, CARRIERS, CODE_LENGTH, type IdentityForm } from '@/domain/identityForm';
import { isPasswordValid } from '@/domain/passwordRules';
import {
  identityFailure,
  isLoginIdValid,
  LOGIN_ID_MIN,
  LOGIN_ID_RULE_TEXT,
  ONBOARDING_BAR,
  PASSWORD_MISMATCH_TEXT,
  previousStep,
  SIGNUP_EXPIRED_TOAST,
  SIGNUP_STEP_TITLE,
  signupStartFailure,
  type SignupStep,
  termsFailure,
  trimLoginId,
} from '@/domain/signup';
import { A1CodeWrong, A2CodeExpired } from '@/features/auth/F1hFindAccount/F1hFindAccount.dialogs';
import { IdentityPlate } from '@/features/auth/F1hFindAccount/parts/IdentityPlate';
import { confirmIdentityCode, sendIdentityCode } from '@/lib/identity';
import { sessionGeneration } from '@/lib/session';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { SignupIdentityResponse, Terms } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';
import { useNow } from '@/ui/useNow';

import { A1ConfirmId, A2NotVerified, A3Underage, A4AlreadyJoined, A5IdTaken, A6PasswordRule, A7ResumeSignup, A8ResultUnknown } from './F1bSignup.dialogs';
import { styles } from './F1bSignup.styles';
import { forgetSignup, readSavedSignup, saveSignup } from './signupMemory';
import { AccountStep } from './parts/AccountStep';
import { DoneStep } from './parts/DoneStep';
import { GuideStep } from './parts/GuideStep';
import { TermsStep } from './parts/TermsStep';

type Dialog = 'a1' | 'a2' | 'a3' | 'a4' | 'a5' | 'a6' | 'a7' | 'a8' | 'codeWrong' | 'codeExpired' | null;

const EMPTY_FORM: IdentityForm = { carrier: CARRIERS[0], name: '', birthDate: '', phone: '' };

const codeOf = (error: unknown) => (isApiError(error) ? error.code : undefined);
const textOf = (error: unknown) => (isApiError(error) ? error.message : '잠시 뒤 다시 해 주세요.');

/** 가입 요청 하나(API-USR-02 응답). 받은 뒤에는 s1 칸을 잠근다 */
type SignupTicket = { token: string };

function goStart() {
  router.dismissTo('/(auth)/login');
}

/** 약관 하나의 동의 키. 버전이 바뀐 약관은 다시 골라야 한다(PR #36 리뷰) */
const termsKey = (item: Pick<Terms, 'termsId' | 'version'>) => `${item.termsId}@${item.version}`;

export function F1bSignup() {
  const [step, setStep] = useState<SignupStep>('account');
  const [dialog, setDialog] = useState<Dialog>(null);
  const once = useSingleFlight();

  // s1
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [tried, setTried] = useState(false);
  /** API-USR-01 결과. 이 아이디일 때만 믿는다 */
  const [idCheck, setIdCheck] = useState<{ loginId: string; available: boolean } | null>(null);
  const [starting, setStarting] = useState(false);
  const [ticket, setTicket] = useState<SignupTicket | null>(null);
  const loginIdRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  // s2
  const terms = useSignupTerms(step === 'terms');
  /** 고른 약관(termsKey: 약관 ID 와 버전) */
  const [agreed, setAgreed] = useState<ReadonlySet<string>>(new Set());
  const [agreeing, setAgreeing] = useState(false);
  /** API-USR-04 가 준 본인인증 ID. 본인인증 창과 API-USR-05 에 쓴다 */
  const [identityId, setIdentityId] = useState<string | null>(null);

  // s4
  const [form, setForm] = useState<IdentityForm>(EMPTY_FORM);
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [checkingCode, setCheckingCode] = useState(false);
  /** 문자 확인을 마쳤는지. 마쳤으면 a8 「다시 확인하기」는 문자 없이 API-USR-05 만 다시 부른다 */
  const [verified, setVerified] = useState(false);
  const [maskedLoginId, setMaskedLoginId] = useState<string | undefined>(undefined);
  const codeRef = useRef<TextInputInstance>(null);
  const confirmIdentity = useConfirmSignupIdentity();

  // s5
  const [result, setResult] = useState<SignupIdentityResponse | null>(null);

  const now = useNow(1000);
  const sent = expiresAt !== null;
  const leftMs = expiresAt === null ? null : Math.max(0, expiresAt - now);
  const identityBusy = checkingCode || confirmIdentity.isPending;
  const busy = starting || agreeing || identityBusy;

  const id = trimLoginId(loginId);
  const idValid = isLoginIdValid(id);
  // 4자를 넘게 쓰거나 「약관 동의」를 누른 뒤에만 규칙 글을 보인다(쓰는 중에 바로 빨갛게 하지 않게)
  const idError = (tried || id.length >= LOGIN_ID_MIN) && !idValid ? LOGIN_ID_RULE_TEXT : undefined;
  const idOk = idValid && idCheck?.loginId === id && idCheck.available;
  /** 앞서 이 아이디로 받아 둔 가입 요청(화면을 나갔다 옴, 30분 안) */
  const savedForId = (() => {
    const saved = readSavedSignup();
    return saved && saved.loginId === id ? saved : null;
  })();
  const confirmWrong = confirm.length > 0 && confirm !== password && (tried || confirm.length >= password.length);
  const confirmOk = confirm.length > 0 && confirm === password && isPasswordValid(password);

  // ─── 처음부터(가입 시간 지남) ───
  const restart = () => {
    toast(SIGNUP_EXPIRED_TOAST);
    forgetSignup();
    setTicket(null);
    setIdentityId(null);
    setAgreed(new Set());
    setIdCheck(null);
    setExpiresAt(null);
    setVerified(false);
    setCode('');
    setDialog(null);
    setStep('account');
  };

  // ─── s1 ───
  const editLoginId = (value: string) => {
    setLoginId(value);
    setTried(false);
  };
  const editPassword = (value: string) => {
    setPassword(value);
    setTried(false);
  };
  const editConfirm = (value: string) => {
    setConfirm(value);
    setTried(false);
  };

  /** 아이디를 쓸 수 있는지 미리 본다(칸에서 나갈 때). 결과는 그 아이디일 때만 초록 글 */
  const lookupId = (target: string) =>
    checkLoginId(target).then((answer) => {
      setIdCheck({ loginId: target, available: answer.available });
      return answer.available;
    });
  // 쓸 수 있다는 결과만 다시 쓴다. 쓰는 중이었던 아이디는 다시 물어본다(그사이 풀렸을 수 있다)
  const checkOnBlur = () => {
    if (!idValid || ticket || savedForId || (idCheck?.loginId === id && idCheck.available)) return;
    lookupId(id).catch(() => undefined);
  };

  const submitAccount = () =>
    once((done) => {
      if (busy) return done();
      if (!idValid) {
        setTried(true);
        loginIdRef.current?.focus();
        return done();
      }
      if (!isPasswordValid(password)) {
        setDialog('a6');
        return done();
      }
      if (confirm !== password) {
        setTried(true);
        return done();
      }
      // 가입 요청을 받아 두었으면 바로 s2(뒤로 왔다가 다시 누름, 칸은 잠겨 있음)
      if (ticket) {
        setStep('terms');
        return done();
      }
      // 나갔다 와서 같은 아이디: 내 앞 요청이 잡은 아이디라 a5 가 뜨지 않게, 그 요청으로 s2 부터 잇는다(PR #36 리뷰)
      if (savedForId) {
        if (savedForId.password !== password) {
          // 처음 요청은 그 비밀번호로 잡혀 있다. 다른 비밀번호로 이으면 가입 대기 계정이 처음 비밀번호로 생긴다
          toast('이 아이디로 처음 정한 비밀번호를 넣어 주세요');
          passwordRef.current?.focus();
          return done();
        }
        setTicket({ token: savedForId.token });
        setIdentityId(null);
        setStep('terms');
        return done();
      }
      setStarting(true);
      const known = idCheck?.loginId === id && idCheck.available ? Promise.resolve(true) : lookupId(id);
      known
        .then((available) => setDialog(available ? 'a1' : 'a5'))
        .catch((error: unknown) => toast(textOf(error)))
        .finally(() => {
          setStarting(false);
          done();
        });
    });

  // a1 「이 아이디로 정하기」 → API-USR-02 → s2
  const startRequest = () =>
    once((done) => {
      setStarting(true);
      // 보낸 뒤 로그인이나 로그아웃으로 세션이 바뀌면 가입 기억(signupMemory)은 지워진다. 늦게 온 응답으로 토큰과 비밀번호를 다시 적지 않는다(PR #37 코드레빗)
      const sentIn = sessionGeneration();
      startSignup({ loginId: id, password, passwordConfirm: confirm })
        .then((response) => {
          if (sessionGeneration() !== sentIn) {
            setDialog(null);
            return;
          }
          setTicket({ token: response.tokens.accessToken });
          saveSignup({ loginId: id, password, token: response.tokens.accessToken, startedAt: Date.now() });
          setIdentityId(null);
          setDialog(null);
          setStep('terms');
        })
        .catch((error: unknown) => {
          const next = signupStartFailure(codeOf(error));
          if (next === 'a5') {
            setIdCheck({ loginId: id, available: false });
            setDialog('a5');
          } else if (next === 'a6') setDialog('a6');
          else {
            setDialog(null);
            if (next === 'confirm') setTried(true);
            else toast(textOf(error));
          }
        })
        .finally(() => {
          setStarting(false);
          done();
        });
    });

  const retryId = () => {
    forgetSignup();
    setDialog(null);
    setStep('account');
    setTicket(null);
    loginIdRef.current?.focus();
  };
  const retryPassword = () => {
    setDialog(null);
    setPassword('');
    setConfirm('');
    passwordRef.current?.focus();
  };

  // ─── s2 ───
  // 약관을 다시 받는 중(버전이 바뀜)에는 고르지 못하게 막는다(TermsStep disabled)
  const termsBusy = terms.isFetching;
  const termsItems = terms.data?.items ?? [];
  /** 지금 목록 버전으로 고른 약관 ID. TermsStep 은 약관 ID 로 체크를 그린다 */
  const agreedIds: ReadonlySet<string> = new Set(termsItems.filter((item) => agreed.has(termsKey(item))).map((item) => item.termsId));
  const toggleTerms = (termsId: string) => {
    const item = termsItems.find((one) => one.termsId === termsId);
    if (!item || termsBusy) return;
    setAgreed((before) => {
      const next = new Set(before);
      const key = termsKey(item);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const toggleAll = () => {
    if (termsBusy) return;
    const allOn = termsItems.length > 0 && termsItems.every((item) => agreed.has(termsKey(item)));
    setAgreed(allOn ? new Set() : new Set(termsItems.map(termsKey)));
  };
  const openTerms = (item: Terms) => router.push({ pathname: '/(auth)/terms', params: { code: item.code } });

  const requiredItems = termsItems.filter((item) => item.required);
  const canAgree = !termsBusy && requiredItems.length > 0 && requiredItems.every((item) => agreed.has(termsKey(item)));

  const submitTerms = () =>
    once((done) => {
      if (busy || !ticket || !terms.data || !canAgree) return done();
      setAgreeing(true);
      const agreements = terms.data.items
        .filter((item) => agreed.has(termsKey(item)))
        .map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
      agreeSignupTerms(ticket.token, { agreements })
        .then((response) => {
          // 새 본인인증 ID 면 앞 문자(번호, 남은 시간)는 버린다(새 ID 는 문자를 새로 받아야 함)
          if (response.identityVerificationId !== identityId) {
            setExpiresAt(null);
            setCode('');
          }
          setIdentityId(response.identityVerificationId);
          setVerified(false);
          setStep('guide');
        })
        .catch((error: unknown) => {
          const next = termsFailure(codeOf(error));
          if (next === 'expired') restart();
          else if (next === 'lost') leaveToLogin(error);
          else {
            toast(textOf(error));
            if (next === 'reload') {
              // 버전이 같은 약관은 고른 채로 두고, 바뀐 약관만 다시 고르게 된다(키에 버전이 있음)
              void terms.refetch();
            }
          }
        })
        .finally(() => {
          setAgreeing(false);
          done();
        });
    });

  // ─── s4 ───
  // 3분이 지나면 F1h a2 (보낸 번호마다 한 번). 번호를 다시 받는 중이거나 확인 중, 확인을 마쳤으면 띄우지 않는다
  const expiredShown = useRef<number | null>(null);
  useEffect(() => {
    if (step !== 'identity' || expiresAt === null || leftMs !== 0 || identityBusy || sending || verified || dialog !== null) return;
    if (expiredShown.current === expiresAt) return;
    expiredShown.current = expiresAt;
    setDialog('codeExpired');
  }, [step, expiresAt, leftMs, identityBusy, sending, verified, dialog]);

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
          setVerified(false);
          setCode('');
          if (resend) toast('인증번호를 다시 보냈어요');
        })
        .catch((error: unknown) => toast(textOf(error)))
        .finally(() => {
          setSending(false);
          done();
        });
    });

  /**
   * 앞 요청이 이미 성공했을 수 있다(가입 요청 토큰이 끝남, 401), 또는 성공했는데 앱이 저장하지 못함(SESSION_SAVE_FAILED).
   * 같은 요청을 다시 보내지 않고, 로그인하면 가입 대기 계정이 주계좌 선택부터 잇는다(API-USR-04, 05 같이 씀)
   */
  function leaveToLogin(error: unknown) {
    forgetSignup();
    setTicket(null);
    setDialog(null);
    toast(codeOf(error) === 'SESSION_SAVE_FAILED' ? textOf(error) : '가입 정보를 확인하지 못했어요, 로그인해서 이어 주세요');
    router.replace('/(auth)/login-id');
  }

  /** API-USR-05 결과를 화면으로 옮긴다(s4 「인증 완료」와 a8 「다시 확인하기」가 같이 씀) */
  const submitIdentity = (done: () => void) => {
    if (!ticket || !identityId) return done();
    confirmIdentity.mutate(
      { signupToken: ticket.token, identityVerificationId: identityId },
      {
        onSuccess: (response) => {
          forgetSignup();
          setResult(response);
          setTicket(null);
          if (response.resumeLoginId) setDialog('a7');
          else {
            setDialog(null);
            setStep('done');
          }
        },
        onError: (error) => {
          const failure = identityFailure(codeOf(error));
          if (failure === 'a4') {
            const details = isApiError(error) ? error.details : undefined;
            setMaskedLoginId(typeof details?.maskedLoginId === 'string' ? details.maskedLoginId : undefined);
          }
          if (failure === 'a2') {
            // 서버가 본인인증을 확인하지 못함: 문자부터 다시
            setVerified(false);
            setExpiresAt(null);
            setCode('');
          }
          // 이 가입 요청으로는 더 갈 수 없다(만 19세 미만, 이미 가입, 아이디를 다른 사람이 씀)
          if (failure === 'a3' || failure === 'a4' || failure === 'a5') forgetSignup();
          if (failure === 'expired') restart();
          else if (failure === 'lost') leaveToLogin(error);
          else if (failure === 'terms') {
            setDialog(null);
            setAgreed(new Set());
            setStep('terms');
            toast(textOf(error));
          } else if (failure === 'toast') {
            setDialog(null);
            toast(textOf(error));
          } else setDialog(failure);
        },
        onSettled: () => done(),
      },
    );
  };

  const canFinish = !sending && (verified || (sent && code.length === CODE_LENGTH && (leftMs ?? 0) > 0));

  const finishIdentity = () =>
    once((done) => {
      if (!canFinish || busy || !identityId) return done();
      if (verified) return submitIdentity(done);
      setCheckingCode(true);
      confirmIdentityCode(code, identityId)
        .then(() => {
          setVerified(true);
          setCheckingCode(false);
          submitIdentity(done);
        })
        .catch((error: unknown) => {
          setCheckingCode(false);
          const failure = codeOf(error);
          if (failure === 'IDENTITY_CODE_WRONG') setDialog('codeWrong');
          else if (failure === 'IDENTITY_CODE_EXPIRED') {
            setCode('');
            expiredShown.current = expiresAt;
            setDialog('codeExpired');
          } else toast(textOf(error));
          done();
        });
    });

  const recheck = () => once((done) => submitIdentity(done));

  const retypeCode = () => {
    setDialog(null);
    setCode('');
    codeRef.current?.focus();
  };
  const resendFromDialog = () => {
    setDialog(null);
    sendCode();
  };
  // a2 「다시 인증하기」: s4 처음(본인 정보는 두고 번호를 다시 받는다)
  const retryIdentity = () => {
    setDialog(null);
    setVerified(false);
    setExpiresAt(null);
    setCode('');
    setStep('identity');
  };

  // ─── 이동 ───
  const goAccount = () => {
    setDialog(null);
    router.replace('/(auth)/account');
  };
  const goLoginId = () => {
    setDialog(null);
    router.replace('/(auth)/login-id');
  };
  const goFind = () => {
    setDialog(null);
    router.replace('/(auth)/find');
  };
  const later = () => {
    setDialog(null);
    goStart();
  };

  const goBack = () => {
    if (busy) return;
    const before = previousStep(step);
    if (before) {
      setStep(before);
      return;
    }
    if (step === 'done') goStart();
    else if (router.canGoBack()) router.back();
    else router.replace('/(auth)/login');
  };

  // 안드로이드 뒤로 키는 앞 단계로(처리 중에는 막음). s1 에서는 화면을 나간다.
  // 이 화면이 앞에 있을 때만 듣는다(약관 원문 F1m 이 위에 열려 있으면 그 화면이 닫히게, PR #36 리뷰)
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (busy) return true;
        if (previousStep(step) || step === 'done') {
          goBack();
          return true;
        }
        return false;
      });
      return () => sub.remove();
      // goBack 은 busy 와 step 만 읽는다
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [busy, step]),
  );

  const footer =
    step === 'account' ? (
      <Button label="약관 동의" onPress={submitAccount} busy={starting && dialog === null} disabled={id.length === 0 || password.length === 0 || confirm.length === 0} />
    ) : step === 'terms' ? (
      <Button label="본인인증하기" onPress={submitTerms} busy={agreeing} disabled={!canAgree} />
    ) : step === 'guide' ? (
      <Button label="휴대폰으로 인증하기" onPress={() => setStep('identity')} />
    ) : step === 'identity' ? (
      <View style={styles.footer}>
        <Button label="인증 완료" onPress={finishIdentity} busy={identityBusy && dialog === null} disabled={!canFinish} />
        <Button label="취소" kind="text" onPress={() => !busy && setDialog('a2')} disabled={busy} />
      </View>
    ) : (
      <Button label="주계좌 등록" onPress={goAccount} />
    );

  return (
    <Page title="회원 가입" onBack={goBack} progress={<StepProgress steps={ONBOARDING_BAR} current={0} />} footer={footer}>
      <Stack.Screen options={{ gestureEnabled: step === 'account' && !busy }} />
      <View style={styles.body}>
        {step === 'account' ? <BubbleHeader otter="wave" lead={{ kind: 'note', text: '가입' }} title={'아이디와 비밀번호를\n정해 주세요'} /> : null}
        {step === 'account' ? (
          <AccountStep
            loginId={loginId}
            onLoginId={editLoginId}
            onLoginIdBlur={checkOnBlur}
            loginIdError={idError}
            loginIdOk={idOk}
            loginIdLocked={ticket !== null || (idValid && savedForId !== null)}
            password={password}
            onPassword={editPassword}
            confirm={confirm}
            onConfirm={editConfirm}
            confirmError={confirmWrong ? PASSWORD_MISMATCH_TEXT : undefined}
            confirmOk={confirmOk}
            onSubmit={submitAccount}
            // 가입 요청(API-USR-02)이 아이디를 잡은 뒤에는 칸을 잠근다. 바꾸면 내 요청이 잡은 아이디 때문에 a5 가 뜨고,
            // 잡은 아이디를 풀 API 가 없다(src/api/MISSING.md). 다른 아이디로 하려면 가입을 처음부터 연다
            disabled={busy || ticket !== null}
            loginIdRef={loginIdRef}
            passwordRef={passwordRef}
            confirmRef={confirmRef}
          />
        ) : null}
        {step === 'terms' ? (
          <TermsStep
            terms={terms.data?.items}
            loading={terms.isPending}
            failed={terms.isError}
            onReload={() => void terms.refetch()}
            agreed={agreedIds}
            onToggle={toggleTerms}
            onToggleAll={toggleAll}
            onOpen={openTerms}
            disabled={busy || termsBusy}
          />
        ) : null}
        {step === 'guide' ? <GuideStep /> : null}
        {step === 'identity' ? (
          <IdentityPlate
            header={{ index: 4, total: 5, title: SIGNUP_STEP_TITLE.identity }}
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
            verified={verified}
            busy={identityBusy}
          />
        ) : null}
        {step === 'done' && result ? (
          <DoneStep name={result.name} loginId={id} birthDateMasked={result.birthDateMasked} phoneMasked={result.phoneMasked} />
        ) : null}
      </View>

      <A1ConfirmId visible={dialog === 'a1'} loginId={id} busy={starting} onConfirm={startRequest} onClose={() => setDialog(null)} />
      <A5IdTaken visible={dialog === 'a5'} onRetry={retryId} />
      <A6PasswordRule visible={dialog === 'a6'} onRetry={retryPassword} />
      <A2NotVerified visible={dialog === 'a2'} onRetry={retryIdentity} onClose={() => setDialog(null)} />
      <A3Underage visible={dialog === 'a3'} onClose={later} />
      <A4AlreadyJoined visible={dialog === 'a4'} maskedLoginId={maskedLoginId} onLogin={goLoginId} onForgot={goFind} onClose={() => setDialog(null)} />
      <A7ResumeSignup visible={dialog === 'a7'} loginId={result?.resumeLoginId ?? ''} onResume={goAccount} />
      <A8ResultUnknown visible={dialog === 'a8'} busy={confirmIdentity.isPending} onRecheck={recheck} onLater={later} />
      <A1CodeWrong visible={dialog === 'codeWrong'} onRetype={retypeCode} onResend={resendFromDialog} />
      <A2CodeExpired visible={dialog === 'codeExpired'} onResend={resendFromDialog} onClose={() => setDialog(null)} />
    </Page>
  );
}
