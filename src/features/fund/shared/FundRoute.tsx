// 송금 주소 /contract/[id]/fund 의 화면 고르기, 주인 진성민(4.4.5)
// 약속 상세(API-CTR-02)로 고른다. 빌려주는 사람은 F4f, 빌리는 사람은 F4i(도착하면 F4i 가 F4j 를 그린다, 4.4.7, 4.4.8).
// 새로 열었을 때 이미 도착했거나(REPAYING), 취소됐거나, 서명 전이면 약속 상세 주소로 넘긴다(그 주소가 F5a, F9e, 서명 화면을 고른다).
// 보는 도중 도착하거나 취소되면 넘기지 않고 F4f 는 s4, F4i 는 F4j, 둘 다 취소 안내를 보인다. 빌려주는 사람은 앞서 떠난 화면의 시도가 남아 있어도 F4f 가 그 결과를 보인다.
// 시도 기억은 계정별이라 내 정보(API-USR-19)까지 읽어야 F4f 를 연다. 못 읽으면 보낼 수 없게 「다시 불러오기」만 둔다.

import { useQuery } from '@tanstack/react-query';
import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { contractKeys, useContract } from '@/api/contract';
import { getMe, userKeys } from '@/api/user';
import { cannotSeeError } from '@/domain/cannotSee';
import { openFundAttempt } from '@/store/fundAttempts';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';

import { useEntryGate } from '../../connect/shared/useEntryGate';
import { useSeenRead } from '../../done/shared/hooks/useSeenRead';
import { styles } from '../../sign/shared/SignRoute.styles';
import { F4iWaitMoney } from '../borrower/F4iWaitMoney';
import { F4fSendMoney, FUND_TITLE } from '../lender/F4fSendMoney/F4fSendMoney';
import { FUND_REFETCH_MS, fundStage, isLiveFundStage } from './hooks/fundStage';
import { FundProgress, RECEIVE_TITLE } from './parts/FundTiles';

export function FundRoute({ contractId }: { contractId: number | undefined }) {
  const router = useRouter();
  const focused = useIsFocused();
  const contract = useContract(contractId, {
    refetchInterval: (query) => {
      const { data, error } = query.state;
      return focused && data && !cannotSeeError(error) && isLiveFundStage(fundStage(data)) ? FUND_REFETCH_MS : false;
    },
    networkMode: 'always',
  });
  const me = useQuery({ queryKey: userKeys.me, queryFn: getMe, networkMode: 'always' });
  const gate = useEntryGate(contractId, contract);
  // 볼 수 없음이 한 번 오면 그 뒤 다시 읽기가 통신 오류로 끝나도 새로 읽힐 때까지 그대로다(F9e, F4n 과 같음)
  const { denied } = useSeenRead(contract, contractKeys.detail(contractId ?? 0));
  const missing = contractId === undefined || denied !== null;
  /** F4f 나 F4i 를 한 번이라도 열었는지. 연 뒤에는 첫 다시 읽기가 실패해도 내리지 않는다(F4f 는 보내는 중이면 결과 확인과 한 번 다시 보내기가 끊긴다) */
  const [opened, setOpened] = useState(false);
  const detail = gate === 'open' || opened ? contract.data : undefined;
  const lender = detail?.myRole === 'LENDER';
  const stage = detail ? fundStage(detail) : null;

  const live = stage !== null && isLiveFundStage(stage);
  const opens = lender ? me.data !== undefined && (live || openFundAttempt(me.data.userId, detail.contractId) !== null) : live;
  if (opens && !opened) setOpened(true);
  const leaves = !missing && stage !== null && (stage === 'elsewhere' || (!live && !opened && !opens && (!lender || me.data !== undefined)));
  useEffect(() => {
    if (focused && leaves) router.replace({ pathname: '/contract/[id]', params: { id: String(contractId) } });
  }, [focused, leaves, contractId, router]);

  const title = contract.data?.myRole === 'BORROWER' ? RECEIVE_TITLE : FUND_TITLE;
  const goHome = () => router.dismissTo('/(tabs)/home');
  if (missing) {
    return (
      <Page title={title} progress={<FundProgress />} onBack={goHome}>
        <View style={styles.message}>
          <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
          <Button label="홈으로" onPress={goHome} />
        </View>
      </Page>
    );
  }
  if (detail && !lender && !leaves) {
    return (
      <F4iWaitMoney
        contractId={detail.contractId}
        detail={detail}
        updatedAt={contract.dataUpdatedAt}
        reloading={contract.isFetching}
        stale={contract.isError}
        onReload={() => void contract.refetch()}
        onHome={goHome}
      />
    );
  }
  if (detail && me.data && !leaves && (opened || opens)) {
    return (
      <F4fSendMoney
        contractId={detail.contractId}
        detail={detail}
        me={me.data}
        updatedAt={contract.dataUpdatedAt}
        reloading={contract.isFetching}
        onReload={() => void contract.refetch()}
        onHome={goHome}
      />
    );
  }
  const failed = !leaves && (contract.data ? gate === 'failed' : contract.isError);
  const meFailed = !leaves && !me.data && me.isError;
  const reload = () => {
    if (failed) void contract.refetch();
    if (meFailed) void me.refetch();
  };
  return (
    <Page title={title} progress={<FundProgress />} onBack={goHome}>
      <View style={styles.message}>
        {failed || meFailed ? (
          <>
            <Text style={styles.messageTitle}>불러오지 못했어요</Text>
            <Button label="다시 불러오기" onPress={reload} busy={contract.isFetching || me.isFetching} />
          </>
        ) : (
          <Text style={styles.messageText}>불러오는 중이에요</Text>
        )}
      </View>
    </Page>
  );
}