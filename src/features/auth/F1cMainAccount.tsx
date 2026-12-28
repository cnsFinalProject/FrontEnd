// F1c 주계좌 등록, 피그마 1208 프론트 1648:445(화면 1648:448, 12.10 흰 배경 새 판), 로그인 전 가입 대기(PENDING), 주인 탁유진
// 기능: F-USR-08-1 주계좌와 오픈뱅킹 동의(모의 구현), F-TR-16 모의 오픈뱅킹 등록 계좌 조회.
// 구역(한 번에 하나): 계좌 등록(화면 없음, 후보가 없을 때만) → s1 주계좌 불러오기(1 / 2) → 「주계좌 등록」 → s4 주계좌 등록 끝(2 / 2) → 「PIN 설정」 → F1d s1.
// 알림창(F1cMainAccount.dialogs): a2 은행 답이 늦어요, a3 계좌를 등록하지 못했어요.
// API: 주계좌 후보 API-USR-06 purpose=SIGNUP(src/api/user.ts), 계좌 등록 API-TR-11 purpose=SIGNUP(src/api/account.ts), 동의 목록 API-USR-03 scope=OPENBANKING(src/api/auth.ts).
// 계좌 등록(12-18 결정, F10b 와 같은 방식, hooks/useSignupRegistration): 들어오면 후보부터 읽고, 0개일 때만 저절로 한 번 보낸 뒤 후보를 다시 읽는다.
//   이미 등록한 사람(다시 로그인해 이어 하는 사람)에게 은행 화면을 또 열지 않으려고 후보부터 본다. 그래도 0개면 계좌 자리에 「계좌 등록」 버튼이 남는다.
//   「계좌 등록」, a3 「다시 하기」도 후보부터 다시 읽고 0개일 때만 보낸다.
// 가입 중에는 주계좌를 서버에 따로 저장하지 않는다(API-USR-07 은 ACTIVE 만). 「주계좌 등록」은 후보를 한 번 더 읽어 그 계좌가
// 아직 있는지만 보고, 고른 계좌와 동의를 메모리 표(hooks/signupDraft)에 두어 F1d 의 가입 완료(API-USR-08)에 같이 보낸다.
// 은행이 늦게 답하면(503, 연결 끊김) a2, 「다시 하기」는 다시 읽는다. 들어오는 곳: F1b s5, F1b a7, F1g(가입 대기 로그인), F1d a4.

import { router, Stack, useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Text, View } from 'react-native';

import { useTerms } from '@/api/auth';
import { isApiError, USE_MOCK } from '@/api/client';
import { useAccountCandidates } from '@/api/user';
import { ACCOUNT_AGAIN_TOAST, accountDialog, accountLoadFailure, accountSpot, ONBOARDING_BAR } from '@/domain/signup';
import { termsKey } from '@/domain/terms';
import { sessionGeneration } from '@/lib/session';
import { leaveEndedSession } from '@/lib/sessionEnd';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { AccountView } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { StepProgress } from '@/ui/StepProgress';
import { colors } from '@/ui/theme';
import { toast } from '@/ui/toast';

import { A2BankSlow, A3RegisterFailed } from './F1cMainAccount.dialogs';
import { styles } from './F1cMainAccount.styles';
import { leaveExpired, leaveLost } from './hooks/leaveSignup';
import { clearSignupDraft, readSignupDraft, saveSignupDraft } from './hooks/signupDraft';
import { useSignupRegistration } from './hooks/useSignupRegistration';
import { useTermsReading } from './hooks/useTermsReading';
import { BankConsentTile } from './parts/BankConsentTile';
import { SignupAccountTile } from './parts/SignupAccountTile';
import { styles as parts } from './parts/SignupFinishParts.styles';

type Step = 'pick' | 'done';

const codeOf = (error: unknown) => (isApiError(error) ? error.code : undefined);
const textOf = (error: unknown) => (isApiError(error) ? error.message : '잠시 뒤 다시 해 주세요.');

export function F1cMainAccount() {
  const [openedIn] = useState(sessionGeneration);
  const [step, setStep] = useState<Step>('pick');
  /** a2 를 닫은 오류(그 오류의 시각). 다시 읽다가 또 실패하면 a2 가 다시 뜬다 */
  const [dismissedErrorAt, setDismissedErrorAt] = useState(0);
  const [agreed, setAgreed] = useState<ReadonlySet<string>>(new Set());
  const [registering, setRegistering] = useState(false);
  const once = useSingleFlight();
  const go = useNavigateOnce();
  const candidates = useAccountCandidates('SIGNUP');
  const terms = useTerms('OPENBANKING');

  const count = candidates.data?.items.length ?? 0;
  const account: AccountView | undefined = candidates.data?.items[0];
  const loaded = candidates.isSuccess && candidates.isFetchedAfterMount && !candidates.isFetching;
  const readAgain = () => candidates.refetch().then((result) => (result.isError ? null : (result.data?.items.length ?? 0)));
  const bank = useSignupRegistration({ openedIn, loaded, count, readAgain, once });
  /** 요청이 도는 중(「주계좌 등록」, 계좌 등록): 뒤로 가기, 동의 체크, 버튼을 잠근다 */
  const busy = registering || bank.registering;
  const spot = accountSpot({ count, registering: bank.waiting, reading: candidates.isPending || candidates.isFetching, failed: candidates.isError });
  const termsItems = terms.data?.items ?? [];
  const requiredTerms = termsItems.filter((item) => item.required);
  // 약관을 다시 읽다 실패하면 옛 버전 동의로 보내지 않게 막는다(PR #37 코드레빗)
  const allAgreed = !terms.isFetching && !terms.isError && requiredTerms.length > 0 && requiredTerms.every((item) => agreed.has(termsKey(item)));
  /** 체크 줄에 넘기는 값(약관 ID). 지금 버전으로 고른 것만 */
  const agreedIds: ReadonlySet<string> = new Set(termsItems.filter((item) => agreed.has(termsKey(item))).map((item) => item.termsId));

  // 후보 읽기(처음, 「주계좌 등록」 때 다시)가 실패하면 까닭대로 나눈다: 은행 늦음은 a2(그리는 값), 기한 지남, 토큰 끝남은 화면을 떠남
  // 이 화면이 앞에 있을 때만 알린다. 위에 F1d 가 열려 있는 동안 뒤에서 다시 읽다 실패해도 PIN 화면 위에 a2, 토스트를 띄우지 않고,
  // F1c 로 돌아왔을 때 띄운다(PR #37 리뷰)
  const focused = useIsFocused();
  const loadError = focused && candidates.isError && !candidates.isFetching ? candidates.error : null;
  const loadFailure = loadError ? accountLoadFailure(codeOf(loadError)) : null;
  const slow = loadFailure === 'a2' && candidates.errorUpdatedAt !== dismissedErrorAt;
  const dialog = accountDialog({ registering: bank.registering, registerFailed: focused && bank.failed, slow });
  /** 이미 알린 실패(그 실패의 시각). 약관 보기나 F1d 에 갔다 돌아와 같은 실패를 다시 알리지 않게 한다 */
  const notifiedErrorAt = useRef(0);
  const errorAt = candidates.errorUpdatedAt;
  useEffect(() => {
    if (!loadError || errorAt === notifiedErrorAt.current) return;
    notifiedErrorAt.current = errorAt;
    const failure = accountLoadFailure(codeOf(loadError));
    if (failure === 'expired') leaveExpired(openedIn);
    else if (failure === 'lost') leaveLost();
    else if (failure === 'replaced') leaveEndedSession({ generation: openedIn, replaced: true });
    else if (failure === 'toast') toast(textOf(loadError));
  }, [loadError, errorAt, openedIn]);

  // F1d 에서 표를 지우고 돌아오면(a4 「계좌부터 다시 고르기」, 계좌나 약관이 바뀜) s1 부터. 약관이 바뀌었을 수 있어 동의 목록도 다시 받는다
  const refetchTerms = terms.refetch;
  useFocusEffect(
    useCallback(() => {
      if (step === 'done' && !readSignupDraft()) {
        setStep('pick');
        void refetchTerms();
      }
    }, [step, refetchTerms]),
  );

  const toggle = (termsId: string) => {
    const item = termsItems.find((one) => one.termsId === termsId);
    if (!item || terms.isFetching) return;
    const key = termsKey(item);
    setAgreed((before) => {
      const next = new Set(before);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const toggleAll = () => {
    if (terms.isFetching) return;
    const allOn = termsItems.length > 0 && termsItems.every((item) => agreed.has(termsKey(item)));
    setAgreed(allOn ? new Set() : new Set(termsItems.map(termsKey)));
  };
  // 원문 F1m 의 4번. 「확인」을 누르면 돌아왔을 때 두 줄이 저절로 체크된다(12.18 결정)
  const openTerms = useTermsReading(termsItems, setAgreed);

  // 「주계좌 등록」: 후보를 다시 읽어 고른 계좌가 아직 있으면 표에 두고 s4
  const register = () =>
    once((done) => {
      if (!account || !allAgreed) {
        done();
        return;
      }
      const picked = account;
      const consents = requiredTerms.map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
      // 다시 읽는 사이 세션이 바뀌면(로그아웃, 다른 계정 로그인) 늦게 온 결과로 표를 다시 만들지 않는다(PR #37 코드레빗)
      const startedIn = sessionGeneration();
      setRegistering(true);
      void candidates
        .refetch()
        .then((result) => {
          // 실패는 위 loadError 가 나눈다(a2, 떠나기, 토스트)
          if (result.isError) return;
          const items = result.data?.items ?? [];
          const still = items.find((item) => item.accountRef === picked.accountRef);
          if (!still) {
            // 다른 계좌가 남았을 때만 다시 고르라고 한다. 하나도 없으면 계좌 자리가 「계좌 등록」 버튼으로 바뀐다
            if (items.length > 0) toast(ACCOUNT_AGAIN_TOAST);
            return;
          }
          if (!saveSignupDraft({ account: still, consents }, startedIn)) return;
          setStep('done');
        })
        .finally(() => {
          setRegistering(false);
          done();
        });
    });

  // a2 「다시 하기」: 피그마 「s1 주계좌 등록 다시」. 계좌와 동의가 갖춰졌으면 「주계좌 등록」을 다시, 아니면 후보만 다시 읽는다
  const retrySlow = () => {
    setDismissedErrorAt(candidates.errorUpdatedAt);
    if (account && allAgreed) register();
    else void candidates.refetch();
  };

  // a3 을 닫으면 창만 닫고 계좌 자리에 「계좌 등록」이 남는다. 그 아래 가려져 있던 a2(뒤에서 다시 읽다 실패)도 이어서 뜨지 않게 같이 닫는다
  const closeFailed = () => {
    bank.close();
    setDismissedErrorAt(candidates.errorUpdatedAt);
  };

  const goBack = () => {
    if (busy) return;
    if (step === 'done') {
      clearSignupDraft();
      setStep('pick');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/(auth)/login');
  };

  // 안드로이드 뒤로 키는 이 화면이 앞에 있을 때만 듣는다(위에 F1d 가 열려 있으면 F1d 가 받음, PR #37 리뷰)
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (busy) return true;
        if (step === 'done') {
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
    step === 'pick' ? (
      <Button label="주계좌 등록" onPress={register} busy={registering} disabled={!account || !allAgreed || bank.registering} />
    ) : (
      <Button label="PIN 설정" onPress={() => go(() => router.push('/(auth)/pin'))} />
    );

  const draft = step === 'done' ? readSignupDraft() : null;

  return (
    <Page title="주계좌 등록" onBack={goBack} progress={<StepProgress steps={ONBOARDING_BAR} current={1} />} footer={footer}>
      <Stack.Screen options={{ gestureEnabled: step === 'pick' && !busy }} />
      <View style={styles.body}>
        {step === 'pick' ? (
          <>
            <BubbleHeader otter="bankbook" lead={{ kind: 'note', text: '거의 다 왔어요' }} title={'이 계좌를 주계좌로\n등록할까요?'} />
            <StepCard header={{ index: 1, total: 2, title: '주계좌 불러오기' }}>
              {USE_MOCK ? <Text style={parts.testNote}>모의 은행 계좌예요, 실제 은행과 연결하지 않아요</Text> : null}
              {account ? (
                <SignupAccountTile account={account} chip="owner" />
              ) : spot === 'loading' ? (
                <View style={styles.loading}>
                  <ActivityIndicator color={colors.action} />
                </View>
              ) : (
                <View style={[styles.empty, spot === 'none' && styles.emptyAccount]}>
                  <Text style={parts.note}>{spot === 'loadFailed' ? '계좌를 불러오지 못했어요' : '불러올 본인 명의 계좌가 없어요'}</Text>
                  {spot === 'loadFailed' ? (
                    <Button label="다시 불러오기" kind="text" onPress={() => void candidates.refetch()} />
                  ) : (
                    <Button label="계좌 등록" kind="white" onPress={bank.retry} />
                  )}
                </View>
              )}
              {terms.isError ? (
                <View style={styles.empty}>
                  <Text style={parts.note}>동의 목록을 불러오지 못했어요</Text>
                  <Button label="다시 불러오기" kind="text" onPress={() => void terms.refetch()} />
                </View>
              ) : (
                <BankConsentTile items={termsItems} agreed={agreedIds} onToggle={toggle} onToggleAll={toggleAll} onOpen={openTerms} disabled={busy || terms.isFetching} />
              )}
            </StepCard>
          </>
        ) : null}
        {step === 'done' && draft ? (
          <StepCard header={{ index: 2, total: 2, title: '주계좌 등록 끝' }} title="주계좌를 등록했어요">
            <SignupAccountTile account={draft.account} chip="main" />
            <Text style={parts.note}>주계좌는 내 정보의 계좌 관리에서 바꿀 수 있어요</Text>
          </StepCard>
        ) : null}
      </View>

      <A2BankSlow visible={dialog === 'a2'} onRetry={retrySlow} onClose={() => setDismissedErrorAt(candidates.errorUpdatedAt)} />
      <A3RegisterFailed visible={dialog === 'a3'} onRetry={bank.retry} onClose={closeFailed} />
    </Page>
  );
}
