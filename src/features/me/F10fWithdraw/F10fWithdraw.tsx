// F10f 회원 탈퇴(큰 화면), 피그마 1208 프론트 12.10 판 1649:1149(화면 1649:1152), 주인 탁유진
// s1 탈퇴 안내 → (약속 0건) 「확인」 → a1 「정말 탈퇴할까요?」 → s2 본인 확인(API-USR-24, WITHDRAW, 틀리면 a2)
// → s3 보관 동의 → 「동의하고 탈퇴하기」(API-USR-22) → s4 탈퇴 완료 → 「처음으로」(F1a s1).
// 진행 중인 약속이 있으면 s1 에서 막는다. 목록과 금액은 홈과 같은 데이터(API-CTR-01 ACTIVE + API-TR-01)와 같은 셈을 쓴다.
// 서버도 탈퇴할 때 다시 확인한다(WITHDRAWAL_BLOCKED). 그 사이 약속이 생겼으면 s1 으로 돌아가 다시 보여 준다.
// 확인 토큰(5분, 한 번)은 화면 메모리에만 둔다. 하단 탭은 숨긴다(ui/tabBarVisibility).
// 보내는 중에는 안드로이드 뒤로, iOS 밀기로 떠나지 않는다. s4 에서 뒤로는 F1a 로 간다(로그아웃된 채 내 정보로 돌아가지 않게). 웹 브라우저 뒤로는 가로채지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { router, usePreventRemove } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';

import { useWithdraw } from '@/api/auth';
import { isApiError } from '@/api/client';
import { contractKeys } from '@/api/contract';
import { appToday, useHomeData } from '@/api/repay';
import { isResultUnknown, WITHDRAW_STEPS, withdrawGuide, withdrawHeadTitle, withdrawStepIndex, type WithdrawStep } from '@/domain/accountManage';
import { buildHomeCards, type HomeCardView } from '@/domain/homeCards';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';

import { usePasswordCheck } from '../hooks/usePasswordCheck';
import { A1ReallyWithdraw, A2WrongPassword } from './F10fWithdraw.dialogs';
import { styles } from './F10fWithdraw.styles';
import { S1Guide } from './S1Guide';
import { S2Check } from './S2Check';
import { S3Consent } from './S3Consent';
import { S4Done } from './S4Done';

const STEP_LABELS = WITHDRAW_STEPS.map((item) => item.label);

function backToMe() {
  router.dismissTo('/(tabs)/me');
}

export function F10fWithdraw() {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<WithdrawStep>('guide');
  const withdraw = useWithdraw();
  // 탈퇴가 되면 훅이 토큰과 캐시를 지운다. 그 뒤로는 목록을 다시 읽지 않는다(지운 토큰으로 부르면 401)
  const { list, summary } = useHomeData(false, !withdraw.isSuccess && step !== 'done');
  const verify = usePasswordCheck('WITHDRAW');
  const once = useSingleFlight();
  const [askOpen, setAskOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  /** 서버가 탈퇴를 막았다(WITHDRAWAL_BLOCKED). 목록을 다시 읽는 동안 옛 「0건」을 보이지 않는다 */
  const [recheck, setRecheck] = useState(false);

  const today = appToday();
  const views = useMemo<HomeCardView[]>(
    () => (list.data && summary.data ? buildHomeCards(list.data.items, summary.data, today) : []),
    [list.data, summary.data, today],
  );
  const guide = withdrawGuide({
    pending: list.isPending || summary.isPending,
    // 들어올 때 새로 읽는 중이나 WITHDRAWAL_BLOCKED 뒤 다시 읽는 중에는 옛 「0건」으로 열지 않는다
    refreshing: recheck || list.isFetching || summary.isFetching,
    failed: list.isError || summary.isError,
    activeCount: views.length,
  });
  const busy = verify.checking || withdraw.isPending;
  // a1 을 연 뒤 앱에 돌아와 목록을 다시 읽는 등으로 탈퇴가 열린 상태가 아니게 되면 a1 을 닫는다(그리는 중에 맞춤, F2e 와 같은 방식)
  if (askOpen && guide !== 'open') setAskOpen(false);

  // 보내는 중에는 막기만 하고, s4 에서는 F1a 로 보낸다. 스스로 떠날 때는 막기를 끄고 옮긴다(usePreventRemove 규칙)
  const [leaving, setLeaving] = useState(false);
  const disablePrevention = usePreventRemove(Platform.OS !== 'web' && !leaving && (busy || step === 'done'), () => {
    if (step === 'done') goStart();
  });

  function goStart() {
    setLeaving(true);
    disablePrevention();
    router.replace('/(auth)/login');
  }

  const reload = () => {
    void list.refetch();
    void summary.refetch();
  };

  const openContract = (view: HomeCardView) => {
    if (view.open === 'connectQr') router.push({ pathname: '/connect/qr', params: { contractId: String(view.contractId) } });
    else if (view.open === 'connectScan') router.push({ pathname: '/connect/scan', params: { contractId: String(view.contractId) } });
    else router.push({ pathname: '/contract/[id]', params: { id: String(view.contractId) } });
  };

  const startCheck = () => {
    setAskOpen(false);
    // 지금도 탈퇴가 열린 상태일 때만 본인 확인으로 넘어간다
    if (guide !== 'open') return;
    setPassword('');
    setStep('check');
  };

  const checkPassword = () =>
    verify.check(password, () => {
      setPassword('');
      setAgreed(false);
      setStep('consent');
    });

  const retryPassword = () => {
    verify.closeWrong();
    setPassword('');
  };

  // 확인 토큰을 더 못 쓰면 본인 확인부터 다시
  const checkAgain = (title: string) => {
    verify.forget();
    setPassword('');
    setStep('check');
    toast(title, { sub: '비밀번호를 다시 입력해 주세요' });
  };

  const submit = () =>
    once((done) => {
      if (busy || !agreed) return done();
      const pass = verify.take();
      if (!pass) {
        checkAgain('확인한 지 오래됐어요');
        return done();
      }
      withdraw.mutate(
        { verificationToken: pass.token, retentionConsent: true },
        {
          onSuccess: () => setStep('done'),
          onError: (error) => {
            const code = isApiError(error) ? error.code : undefined;
            if (code === 'VERIFICATION_TOKEN_INVALID') checkAgain('확인한 지 오래됐어요');
            else if (code === 'WITHDRAWAL_BLOCKED') {
              // 그 사이 약속이 생겼다. 목록을 다시 읽고 s1 에서 보여 준다
              verify.forget();
              setRecheck(true);
              void queryClient.invalidateQueries({ queryKey: contractKeys.all }).finally(() => setRecheck(false));
              setStep('guide');
              toast('아직 진행 중인 약속이 있어요', { sub: '약속을 모두 끝내면 탈퇴할 수 있어요' });
            } else if (isResultUnknown(code)) {
              // 탈퇴됐을 수도 있다(끊김, 시간 넘김, Gateway 504). 같은 토큰으로 다시 보내지 않고 본인 확인부터 다시 하게 한다
              checkAgain('탈퇴됐는지 확인하지 못했어요');
            } else toast(isApiError(error) ? error.message : '잠시 뒤 다시 해 주세요.');
          },
          onSettled: () => done(),
        },
      );
    });

  const goBack = () => {
    if (busy) return;
    if (step === 'done') goStart();
    else if (step === 'consent') {
      // 동의 화면에서 뒤로 가면 받은 확인을 버리고 본인 확인부터
      verify.forget();
      setStep('check');
    }
    else if (step === 'check') setStep('guide');
    else backToMe();
  };

  return (
    <Page title="회원 탈퇴" onBack={goBack} progress={<StepProgress steps={STEP_LABELS} current={withdrawStepIndex(step)} />}>
      <View style={styles.head}>
        <BubbleHeader otter="peek" lead={{ kind: 'note', text: '내 정보' }} title={withdrawHeadTitle(step, guide)} />
      </View>
      <View style={styles.body}>
        {step === 'guide' ? (
          <S1Guide guide={guide} views={views} onOpen={openContract} onReload={reload} onConfirm={() => setAskOpen(true)} onKeep={backToMe} />
        ) : null}
        {step === 'check' ? <S2Check password={password} onChange={setPassword} checking={verify.checking} onCheck={checkPassword} /> : null}
        {step === 'consent' ? <S3Consent agreed={agreed} onToggle={() => setAgreed((on) => !on)} busy={withdraw.isPending} onWithdraw={submit} /> : null}
        {step === 'done' ? <S4Done onStart={goStart} /> : null}
      </View>
      <A1ReallyWithdraw visible={askOpen} onWithdraw={startCheck} onKeep={backToMe} onClose={() => setAskOpen(false)} />
      <A2WrongPassword visible={verify.wrong} onRetry={retryPassword} />
    </Page>
  );
}
