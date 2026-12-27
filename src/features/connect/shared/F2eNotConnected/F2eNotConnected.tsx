// F2e 연결 안 됨, 피그마 1208 프론트 F2e 1258:14970 (12.16 A2, 3구역과 변형, 알림창 없음), 두 사람 모두, 주인 진성민
// API 를 부르지 않는다(WBS 4.3.9). 들어오는 화면(F2a, F2d)이 넘긴 주소 값 reason(endReason), by(끝낸 사람)로 구역을 고르고(hooks/notConnectedView.ts),
// 상대 이름은 그 화면이 이미 읽은 계약 상세 캐시에서 꺼낸다. 캐시가 없으면(새로고침, 다른 기기) 이름 없는 라벨 줄(사용자 12.17 결정 4).
// 버튼: 「다시 연결하기」 → 방식 고르기(F2a s1), 「다시 초대하기」 → 아이디를 채운 F2b s1(읽어 둔 상세가 없으면 방식 고르기), 「홈으로」 → 홈.
// 앱 뒤로 = 홈으로(끝난 연결 화면으로 돌아가지 않게): 앱 뒤로 버튼, 앱의 안드로이드 뒤로와 iOS 밀기 모두(usePreventRemove). 웹 브라우저 뒤로는 가로채지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { contractKeys } from '@/api/contract';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { usePreventRemove } from '@/lib/usePreventRemove';
import type { Contract } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { LockMark } from '@/ui/Marks';
import { Page } from '@/ui/Page';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';
import { StepProgress } from '@/ui/StepProgress';
import { colors, size } from '@/ui/theme';

import DocumentIcon from '../../../../../assets/icons/icon-document.svg';
import { CONNECT_STEPS } from '../connectSteps';
import { BellIcon } from '../parts/ConnectIcons';
import { styles } from './F2eNotConnected.styles';
import { type EndedBy, type NotConnectedAction, type NotConnectedReason, type NotConnectedRow, notConnectedView } from './hooks/notConnectedView';

type Props = {
  contractId: number | undefined;
  reason: NotConnectedReason | null;
  by: EndedBy;
  /** QR 을 찍은 뒤 3분 지남(주소 값 scanned=1) */
  scanned: boolean;
};

const ACTION_LABEL: Record<NotConnectedAction, string> = { reconnect: '다시 연결하기', reinvite: '다시 초대하기', home: '홈으로' };

function RowIcon({ rowKey }: { rowKey: NotConnectedRow['key'] }) {
  if (rowKey === 'noContract') return <DocumentIcon width={size.icon} height={size.icon} />;
  if (rowKey === 'notified') return <BellIcon size={size.icon} color={colors.inkStrong} />;
  return <LockMark size={size.icon - 4} color={colors.inkStrong} />;
}

export function F2eNotConnected({ contractId, reason, by, scanned }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const navigateOnce = useNavigateOnce();
  // 새로 부르지 않고 들어오는 화면이 읽어 둔 상세만 본다
  const cached = contractId === undefined ? undefined : queryClient.getQueryData<Contract>(contractKeys.detail(contractId));
  const view = notConnectedView(reason, by, cached?.peer?.name ?? null, scanned);

  // 앱의 하드웨어 뒤로와 밀기도 홈으로(이슈 완료 기준 「앱 뒤로 → 홈」). 화면이 스스로 떠날 때는 가로채기를 끄고 옮긴다
  const [leaving, setLeaving] = useState(false);
  // 떠난 줄 알았는데 이 화면이 다시 보이면(스택에 /connect 가 없어 「다시 연결하기」가 위에 새로 쌓은 뒤 돌아옴 등) 가로채기를 다시 켠다.
  // 효과 대신 그리는 중에 맞춘다(React 「이전 값으로 상태 고치기」)
  const focused = useIsFocused();
  const [wasFocused, setWasFocused] = useState(focused);
  if (focused !== wasFocused) {
    setWasFocused(focused);
    if (focused && leaving) setLeaving(false);
  }
  const disablePrevention = usePreventRemove(Platform.OS !== 'web' && !leaving, () => goHome());
  const leave = (navigate: () => void) =>
    navigateOnce(() => {
      setLeaving(true);
      disablePrevention();
      navigate();
    });

  function goHome() {
    leave(() => router.dismissTo('/(tabs)/home'));
  }

  const go: Record<NotConnectedAction, () => void> = {
    reconnect: () => leave(() => router.dismissTo('/connect')),
    // 읽어 둔 상세가 있으면 그 역할과 앞 계약 번호로 아이디를 채운 F2b s1, 없으면(새로고침) 역할을 몰라 방식 고르기부터
    reinvite: () =>
      leave(() =>
        cached && contractId !== undefined
          ? router.replace({ pathname: '/connect/invite', params: { role: cached.myRole, again: String(contractId) } })
          : router.dismissTo('/connect'),
      ),
    home: () => goHome(),
  };

  return (
    <Page title="연결 안 됨" progress={<StepProgress steps={CONNECT_STEPS} current={0} />} onBack={go.home}>
      <View style={styles.body}>
        <BubbleHeader otter="peekSweat" lead={view.lead} title={view.title} />
        <StepCard>
          {view.rows.map((row) => (
            <Card key={row.key}>
              <Row title={row.title} sub={row.sub} icon={<RowIcon rowKey={row.key} />} />
            </Card>
          ))}
        </StepCard>
        {view.note ? <Text style={styles.note}>{view.note}</Text> : null}
        <View style={styles.actions}>
          <Button label={ACTION_LABEL[view.primary]} onPress={go[view.primary]} />
          <Button kind="text" label={ACTION_LABEL[view.secondary]} onPress={go[view.secondary]} />
        </View>
      </View>
    </Page>
  );
}
