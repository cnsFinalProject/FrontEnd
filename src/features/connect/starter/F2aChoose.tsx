// F2a s1 방식 고르기, 피그마 1208 프론트 F2a 1258:23923 (12.10 틀), 시작한 사람 화면, 주인 진성민
// 수달 + 말풍선, 판 머리줄 「방식 고르기 1 / 5」, 「나는 빌려줘요 / 나는 빌려요」, 대면, 비대면 카드(F-CTR-04).
// 카드를 누르면 바로 넘어간다: 대면 + 빌려줘요 → 계약 생성(API-CTR-04, QR) 뒤 /connect/qr (s2),
// 대면 + 빌려요 → /connect/scan (F2d, 찍는 쪽이 스스로 스캐너를 연다. 기능명세 미정 F-CTR-05 가안), 비대면 → /connect/invite (F2b).
// 주계좌가 없으면 a0(F-CTR-03). 법적 효력을 단정하는 말(「만나서 쓰는 게 더 안전해요」 등)은 쓰지 않는다(NFR-07).

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useCreateJoin } from '@/api/connect';
import { useMe } from '@/api/user';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { PartyRole } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Page } from '@/ui/Page';
import { Segmented } from '@/ui/Segmented';
import { StepCard } from '@/ui/StepCard';
import { StepProgress } from '@/ui/StepProgress';

import { A0NoMainAccount } from '../shared/A0NoMainAccount';
import { errorCode, onboardingStep, toastConnectError } from '../shared/connectErrors';
import { CONNECT_STEPS } from '../shared/connectSteps';
import { styles } from './F2aChoose.styles';
import { MethodCard } from './parts/MethodCard';

const ROLE_OPTIONS = [
  { value: 'LENDER', label: '나는 빌려줘요' },
  { value: 'BORROWER', label: '나는 빌려요' },
] as const;

/** 대면 카드 단계 글(줄은 피그마대로 나눔). QR 은 빌려주는 사람이 띄우고 빌리는 사람이 찍는다(F-CTR-05) */
const FACE_STEPS: Record<PartyRole, readonly [string, string, string]> = {
  LENDER: ['내 QR을 상대가\n찍어요', '서로 이름을\n확인해요', '만나서 연결했다는\n기록이 남아요'],
  BORROWER: ['상대 QR을 내가\n찍어요', '서로 이름을\n확인해요', '만나서 연결했다는\n기록이 남아요'],
};
const NON_FACE_STEPS = ['상대 아이디를\n입력해요', '상대방 폰에\n알림이 가요', '3분 안에 초대를\n열어요'] as const;

type Method = 'face' | 'nonFace';

/** openNoAccount: 들어오자마자 a0 을 연다(F2a a1 「새 QR 만들기」가 주계좌 없음으로 실패해 돌아온 경우, 주소 noAccount=1) */
export function F2aChoose({ openNoAccount = false }: { openNoAccount?: boolean } = {}) {
  const router = useRouter();
  const me = useMe();
  const createJoin = useCreateJoin();
  const once = useSingleFlight();
  const navigateOnce = useNavigateOnce();
  const [role, setRole] = useState<PartyRole>('LENDER');
  const [method, setMethod] = useState<Method>('face');
  const [noAccount, setNoAccount] = useState(false);
  // noAccount=1 로 들어오면 a0 을 연다. /connect 가 스택에 이미 있어 같은 화면의 주소 값만 바뀌어도 열리게 값이 켜질 때마다 본다
  // (효과 대신 그리는 중에 이전 값과 비교, React 「이전 값으로 상태 고치기」)
  const [seenOpenSignal, setSeenOpenSignal] = useState(false);
  if (openNoAccount !== seenOpenSignal) {
    setSeenOpenSignal(openNoAccount);
    if (openNoAccount) setNoAccount(true);
  }
  // 신호는 한 번만 쓰고 주소에서 지운다(새로고침하면 a0 이 다시 뜨지 않게)
  useEffect(() => {
    if (openNoAccount) router.setParams({ noAccount: undefined });
  }, [openNoAccount, router]);

  // 내 정보를 못 불러왔으면(불러오는 중, 실패) 앞 검사 없이 진행하고 서버가 다시 판단한다(403 → a0)
  const missingAccount = me.data !== undefined && me.data.primaryAccount === null;

  const pickFace = () => {
    setMethod('face');
    // 앞 검사(F-CTR-03)는 세 갈래 모두 같게: 빌려요 + 대면(QR 찍기, API-CTR-06 도 ONBOARDING_INCOMPLETE)도 주계좌가 있어야 한다
    if (missingAccount) {
      setNoAccount(true);
      return;
    }
    if (role === 'BORROWER') {
      router.push('/connect/scan');
      return;
    }
    once((done) =>
      createJoin.mutate(
        { method: 'QR', myRole: 'LENDER' },
        {
          onSuccess: (join) => {
            router.push({ pathname: '/connect/qr', params: { contractId: String(join.contractId) } });
          },
          onError: (error) => {
            // 가입이 덜 끝남. 명세 v0.6.22 의 남은 단계(details.nextStep)는 ACCOUNT 하나라 a0. 다른 단계가 생기면 그 안내로(지금은 토스트)
            if (errorCode(error) === 'ONBOARDING_INCOMPLETE' && onboardingStep(error) === 'ACCOUNT') setNoAccount(true);
            else toastConnectError(error);
          },
          onSettled: done,
        },
      ),
    );
  };

  const pickNonFace = () => {
    setMethod('nonFace');
    if (missingAccount) {
      setNoAccount(true);
      return;
    }
    navigateOnce(() => router.push({ pathname: '/connect/invite', params: { role } }));
  };

  const name = me.data?.name;
  return (
    <Page title="약속 상대 연결" progress={<StepProgress steps={CONNECT_STEPS} current={0} />}>
      <View style={styles.body}>
        {/* 피그마 F2a 머리 1961:327(12.16 새 규격): 사람 줄 「도 박도윤 님, 편한 방식으로 골라요」, 큰 문장 Jua 21. 이름을 못 불러왔으면 라벨 줄 */}
        <BubbleHeader
          otter="peek"
          lead={name ? { kind: 'person', name, text: '님, 편한 방식으로 골라요' } : { kind: 'note', text: '편한 방식으로 골라요' }}
          title={'상대와 지금\n같이 있나요?'}
        />
        <StepCard header={{ index: 1, total: 5, title: '방식 고르기', done: true }}>
          <Segmented options={ROLE_OPTIONS} value={role} onChange={setRole} accessibilityLabel="역할 고르기" />
          <MethodCard
            kind="face"
            title="대면 계약"
            steps={FACE_STEPS[role]}
            selected={method === 'face'}
            busy={createJoin.isPending}
            onPress={pickFace}
          />
          <MethodCard
            kind="nonFace"
            title="비대면 계약"
            steps={NON_FACE_STEPS}
            selected={method === 'nonFace'}
            disabled={createJoin.isPending}
            onPress={pickNonFace}
          />
          <Text style={styles.note}>두 방식 모두 본인인증과 전자서명을 거쳐요.</Text>
        </StepCard>
      </View>
      <A0NoMainAccount
        visible={noAccount}
        onClose={() => setNoAccount(false)}
        onRegister={() => {
          // Me.nextStep=ACCOUNT(가입 대기)라 F1c 주계좌 고르기(/(auth)/account, #19)로 보낸다. 등록 뒤 돌아오는 길은 F1c 화면이 정한다
          setNoAccount(false);
          router.push('/(auth)/account');
        }}
      />
    </Page>
  );
}
