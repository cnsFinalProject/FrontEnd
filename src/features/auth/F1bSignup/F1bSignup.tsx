// F1b 가입, 아이디부터 본인인증까지, 피그마 1208 프론트 1648:87(12.10 흰 배경 새 판), 로그인 전 화면(역할 없음), 주인 탁유진
// 기능: F-USR-01 가입, F-USR-05 본인인증(포트원 V2 창, 12.19 결정), F-USR-06 가입 제한, F-USR-07 약관.
// API: API-USR-01 → 02 → 03, 04 → (본인인증 창) → 05 (src/api/auth.ts). 끝나면 가입 대기(PENDING)와 가입 전용 토큰.
// 구역(한 번에 하나): s1 아이디와 비밀번호 → 「약관 동의」 → a1 → s2 약관 → 「본인인증하기」 → s3 안내 → 「휴대폰으로 인증하기」 →
//   s4 본인인증(F1h 와 같은 판) → 「본인인증 하기」(포트원 창, API-USR-04 가 준 ID) → 마치면 바로 API-USR-05 → s5 인증 완료 → 「주계좌 등록」 → F1c s1.
// 알림창(F1bSignup.dialogs): a1 아이디 확인, a5 쓰는 아이디, a6 비밀번호 규칙, a2 본인인증 못 함(창 실패나 취소, s4 「취소」 포함), a3 만 19세 미만,
//   a4 이미 가입, a7 진행하던 가입, a8 결과 모름.
// 모바일 웹은 인증 앱으로 갔다가 이 화면 주소로 돌아온다. 페이지가 새로 열려 메모리의 가입 요청이 없으면 「처음부터」 안내(12.19 결정).
//   목업 모드도 키가 있으면 휴대폰 브라우저 가입에 포트원 창을 열어, 인증 앱을 다녀오면 이 「처음부터」 안내로 끝난다(12.19 사용자 결정).
// 가입 요청 토큰(30분)은 기기에 저장하지 않고 앱 메모리에만 둔다(signupMemory). 화면을 나갔다 와서 같은 아이디로 「약관 동의」를 누르면
//   새 요청 없이 s2 부터 잇는다(다른 아이디면 새 가입 요청).
// 가입 시간이 지나면 토스트 뒤 s1 처음부터(12.18 결정).
// 약관 원문 F1m 에서 읽은 약관은 메모리로만 돌려받아 그 줄을 체크한다(hooks/useTermsReading). 동의를 보내는 것은 그대로 「본인인증하기」 때다.
// 본인인증 결과를 모를 때(a8)는 같은 본인인증 ID 로 다시 확인만 한다(새 인증을 시키지 않음, F-USR-05).

import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, type TextInputInstance, View } from 'react-native';

import { agreeSignupTerms, checkLoginId, startSignup, useConfirmSignupIdentity, useSignupTerms } from '@/api/auth';
import { isApiError } from '@/api/client';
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
import { termsKey } from '@/domain/terms';
import { IdentityPlate } from '@/features/auth/F1hFindAccount/parts/IdentityPlate';
import { acceptReturnedIdentity, CAN_SKIP_IDENTITY, startIdentityVerification, testIdentityId } from '@/lib/identity';
import { isIdentityWindowOpen } from '@/lib/identityWindowOpen';
import { sessionGeneration } from '@/lib/session';
import { useAliveRef } from '@/lib/useAliveRef';
import { useIdentityReturn } from '@/lib/useIdentityReturn';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { SignupIdentityResponse } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';

import { clearTermsReading } from '../hooks/termsReading';
import { useTermsReading } from '../hooks/useTermsReading';
import { A1ConfirmId, A2NotVerified, A3Underage, A4AlreadyJoined, A5IdTaken, A6PasswordRule, A7ResumeSignup, A8ResultUnknown } from './F1bSignup.dialogs';
import { styles } from './F1bSignup.styles';
import { forgetSignup, markSignupUnsure, readSavedSignup, saveSignup } from './signupMemory';
import { AccountStep } from './parts/AccountStep';
import { DoneStep } from './parts/DoneStep';
import { GuideStep } from './parts/GuideStep';
import { TermsStep } from './parts/TermsStep';

type Dialog = 'a1' | 'a2' | 'a3' | 'a4' | 'a5' | 'a6' | 'a7' | 'a8' | null;

/** 모바일 웹에서 인증 앱을 다녀왔는데 페이지가 새로 열려 가입 요청이 메모리에 없을 때 */
const SIGNUP_LOST_TOAST = '가입 정보가 사라졌어요. 처음부터 다시 해 주세요.';

const codeOf = (error: unknown) => (isApiError(error) ? error.code : undefined);
const textOf = (error: unknown) => (isApiError(error) ? error.message : '잠시 뒤 다시 해 주세요.');

/** 가입 요청 하나(API-USR-02 응답). 받은 뒤에는 s1 칸을 잠근다 */
type SignupTicket = { token: string };

function goStart() {
  router.dismissTo('/(auth)/login');
}

export function F1bSignup() {
  const [step, setStep] = useState<SignupStep>('account');
  const [dialog, setDialog] = useState<Dialog>(null);
  const once = useSingleFlight();
  const alive = useAliveRef();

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
  /** 포트원 창을 여는 중 */
  const [opening, setOpening] = useState(false);
  /** 창에서 인증을 마쳤는지. 마쳤으면 「인증 완료」와 a8 「다시 확인하기」는 창 없이 API-USR-05 만 다시 부른다 */
  /** 본인인증을 마친 방법: 포트원 창(window), 개발 모드 「테스트 본인인증 통과」(test), 아직(null) */
  const [verifiedBy, setVerifiedBy] = useState<'window' | 'test' | null>(null);
  const verified = verifiedBy !== null;
  const [maskedLoginId, setMaskedLoginId] = useState<string | undefined>(undefined);
  const confirmIdentity = useConfirmSignupIdentity();
  /** 본인인증 확인(API-USR-05) 결과를 모르는 가입 요청의 토큰. 그 토큰이 만료되면 처음부터가 아니라 로그인으로 잇는다(domain/signup.ts expiredTicket) */
  const unsureTicket = useRef<string | null>(null);

  // s5
  const [result, setResult] = useState<SignupIdentityResponse | null>(null);

  const identityBusy = opening || confirmIdentity.isPending;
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
    clearTermsReading();
    setTicket(null);
    setIdentityId(null);
    setAgreed(new Set());
    setIdCheck(null);
    setVerifiedBy(null);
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
        if (savedForId.unsure) unsureTicket.current = savedForId.token;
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
  // 원문 F1m. 끝까지 읽고 「확인」을 누르면 돌아왔을 때 읽은 줄이 저절로 체크된다(12.18 결정)
  const openTerms = useTermsReading(termsItems, setAgreed);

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
          setIdentityId(response.identityVerificationId);
          setVerifiedBy(null);
          setStep('guide');
        })
        .catch((error: unknown) => {
          const next = termsFailure(codeOf(error), unsureTicket.current === ticket.token);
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
          const failure = identityFailure(codeOf(error), unsureTicket.current === ticket.token);
          // 한 번 모르게 된 결과는 그 뒤 다른 실패(429, 500 등)로 알게 되지 않는다. 새 가입 요청은 토큰이 달라 저절로 풀린다
          if (failure === 'a8') {
            unsureTicket.current = ticket.token;
            markSignupUnsure(ticket.token);
          }
          if (failure === 'a4') {
            const details = isApiError(error) ? error.details : undefined;
            setMaskedLoginId(typeof details?.maskedLoginId === 'string' ? details.maskedLoginId : undefined);
          }
          // 서버가 본인인증을 확인하지 못함(실패, 취소): 창부터 다시
          if (failure === 'a2') setVerifiedBy(null);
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

  // 「본인인증 하기」: API-USR-04 가 준 ID 로 포트원 창 → 마치면 바로 API-USR-05. 창을 마쳤으면 창 없이 API-USR-05 만 다시
  const finishIdentity = () =>
    once((done) => {
      if (busy || !identityId) return done();
      if (verified) return submitIdentity(done);
      setOpening(true);
      const sentIn = sessionGeneration();
      const sentToken = ticket?.token;
      startIdentityVerification(identityId)
        .then((outcome) => {
          setOpening(false);
          // 모바일 웹: 인증 앱으로 떠남. 돌아오면 useIdentityReturn 이 잇는다
          if (outcome.kind === 'away') return done();
          // 창이 열린 채 이 화면을 떠났으면(브라우저 「뒤로」) 모르는 사이 가입 대기 계정이 생기지 않게 API-USR-05 를 보내지 않는다
          if (!alive.current) return done();
          // 창이 열린 사이 가입 요청이 끝났으면(30분 지남, 로그인이나 로그아웃) 지난 토큰으로 API-USR-05 를 보내지 않는다
          if (sessionGeneration() !== sentIn || readSavedSignup()?.token !== sentToken) {
            restart();
            return done();
          }
          setVerifiedBy('window');
          submitIdentity(done);
        })
        .catch((error: unknown) => {
          setOpening(false);
          // 창 실패나 취소는 a2 「다시 인증하기」, 그 밖(앱 준비 중, 창을 못 엶)은 토스트
          if (codeOf(error) === 'IDENTITY_FAILED') setDialog('a2');
          else toast(textOf(error));
          done();
        });
    });

  // 「테스트 본인인증 통과」(개발 모드 + 실제 API): 창 없이 서버가 준 ID 로 API-USR-05
  const skipIdentity = () =>
    once((done) => {
      if (busy || !identityId) return done();
      try {
        testIdentityId(identityId);
      } catch (error) {
        toast(textOf(error));
        return done();
      }
      setVerifiedBy('test');
      submitIdentity(done);
    });

  // 모바일 웹에서 인증 앱을 다녀와 다시 열린 화면. 가입 요청이 메모리에 살아 있으면 잇고, 없으면 처음부터(12.19 결정)
  // 화면에 남은 토큰이 지금 가입 기억과 다르면(그사이 로그인, 로그아웃, 30분 지남) 창 응답 때처럼 잇지 않는다(PR #50 리뷰)
  useIdentityReturn((returned) => {
    if (!ticket || identityId !== returned.identityVerificationId || readSavedSignup()?.token !== ticket.token) {
      toast(SIGNUP_LOST_TOAST);
      return true;
    }
    setStep('identity');
    if (returned.kind === 'failed') {
      setDialog('a2');
      return true;
    }
    // 다른 요청을 보내는 중이라 시작하지 못하면 false(받지 않음): 결과를 버리지 않고 놓아 둔다
    // 목업은 창 응답처럼 목업이 먼저 받는다(「본인인증 창 실패」 스위치면 API-USR-05 를 보내지 않고 a2, PR #54 코드레빗)
    let started = false;
    once((done) => {
      started = true;
      setOpening(true);
      const sentIn = sessionGeneration();
      const sentToken = ticket.token;
      acceptReturnedIdentity(returned.identityVerificationId)
        .then(() => {
          setOpening(false);
          if (!alive.current) return done();
          // 목업이 받는 사이 가입 요청이 끝났으면 창 응답 때처럼 지난 토큰으로 API-USR-05 를 보내지 않는다
          if (sessionGeneration() !== sentIn || readSavedSignup()?.token !== sentToken) {
            restart();
            return done();
          }
          setVerifiedBy('window');
          submitIdentity(done);
        })
        .catch((error: unknown) => {
          setOpening(false);
          if (codeOf(error) === 'IDENTITY_FAILED') setDialog('a2');
          else toast(textOf(error));
          done();
        });
    });
    return started;
  });

  const recheck = () => once((done) => submitIdentity(done));

  // a2 「다시 인증하기」: s4 처음. 서버가 인증을 받지 않은 때는 이미 지웠으므로(a2 갈래) 여기서는 완료 표시를 두어,
  // API-USR-05 만 실패(429, 500)한 뒤에도 마친 같은 ID 로 창을 다시 열지 않고 「본인인증 하기」로 05 만 다시 보낸다(PR #50 리뷰)
  const retryIdentity = () => {
    setDialog(null);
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
        // 본인인증 창이 떠 있으면 그 창이 받는다(취소)
        if (isIdentityWindowOpen()) return false;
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
        <Button label={verified ? '인증 완료' : '본인인증 하기'} onPress={finishIdentity} busy={identityBusy && dialog === null} />
        {CAN_SKIP_IDENTITY && !verified ? <Button label="테스트 본인인증 통과" kind="white" onPress={skipIdentity} disabled={busy} /> : null}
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
          <IdentityPlate header={{ index: 4, total: 5, title: SIGNUP_STEP_TITLE.identity }} verified={verified} test={verifiedBy === 'test'} />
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
      <A4AlreadyJoined visible={dialog === 'a4'} maskedLoginId={maskedLoginId} onLogin={goLoginId} onForgot={goFind} onClose={later} />
      <A7ResumeSignup visible={dialog === 'a7'} loginId={result?.resumeLoginId ?? ''} onResume={goAccount} />
      <A8ResultUnknown visible={dialog === 'a8'} busy={confirmIdentity.isPending} onRecheck={recheck} onLater={later} />
    </Page>
  );
}
