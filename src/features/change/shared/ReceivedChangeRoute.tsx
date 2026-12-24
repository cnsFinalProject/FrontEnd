// 받은 변경 요청 주소(/contract/[id]/change/review)의 갈래, 주인 탁유진(18번), 7b 는 진성민
// 볼 요청 = 주소의 requestId(열린 요청이 아니면 변경 이력에서 찾음), 없으면 지금 열린 요청(pendingChange).
// 여러 약속을 함께 바꾸는 요청(batchId 있음)이면 7m, 아니면 7b(아직 자리 표시). 둘 다 받는 사람 화면이라 묶음인데 빌린 사람이면 약속 상세로 보낸다.
// 한 번 7m 으로 고르면 그 요청을 붙잡는다. 끝나서 열린 요청에서 사라져도 7m 이 까닭을 말하고 나간다.

import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useChangeHistory } from '@/api/change';
import { apiError } from '@/api/client';
import { useContract } from '@/api/contract';
import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { pickChange } from '@/domain/bundleReceived';
import { cannotSeeError } from '@/domain/cannotSee';
import { DetailFallback } from '@/features/contract/shared/DetailFallback';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { R7mBundleReceived } from '@/features/helper/lender/R7mBundleReceived/R7mBundleReceived';
import type { ChangeRequest, Contract } from '@/types';
import { colors, typography } from '@/ui/theme';

const TITLE = '일정 바꾸기 요청';
const NOT_FOUND = apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);

type Props = { contractId: number | undefined; requestId: number | undefined };

export function ReceivedChangeRoute({ contractId, requestId }: Props) {
  const focused = useIsFocused();
  const query = useContract(contractId, { networkMode: 'always', refetchOnMount: 'always' });
  const { data: detail } = query;
  /** 이 주소에서 고른 7m 요청 */
  const [bundle, setBundle] = useState<{ detail: Contract; change: ChangeRequest } | null>(null);
  const inHistory = bundle === null && detail !== undefined && requestId !== undefined && detail.pendingChange?.changeId !== requestId;
  const history = useChangeHistory(inHistory ? contractId : undefined);
  const pick = detail
    ? pickChange({ pending: detail.pendingChange, wanted: requestId, history: history.data, reading: history.isFetching })
    : null;
  // 들어올 때 약속을 꼭 새로 읽는다. 캐시의 옛 약속에 요청이 없거나 역할이 달라도, 다 읽기 전에는 정하지 않는다
  const settled = query.isFetchedAfterMount;
  const picked = pick?.state === 'ready' && pick.change.batchId != null ? pick.change : null;
  const mine = detail?.myRole === 'LENDER';
  if (bundle === null && detail && picked && mine) setBundle({ detail, change: picked });

  const misplaced = picked !== null && !mine && settled;
  useEffect(() => {
    if (focused && misplaced && contractId !== undefined) router.replace({ pathname: '/contract/[id]', params: { id: String(contractId) } });
  }, [contractId, focused, misplaced]);

  const blocked = query.isError && cannotSeeError(query.error);
  if (contractId !== undefined && bundle && !blocked) return <R7mBundleReceived contractId={contractId} detail={bundle.detail} change={bundle.change} />;

  const missing = contractId === undefined ? NOT_FOUND : null;
  const historyError = inHistory && pick?.state !== 'ready' && history.isError ? history.error : null;
  const error = missing ?? (blocked || !detail ? query.error : historyError);
  if (error || pick === null || pick.state === 'loading' || (pick.state === 'none' && !settled) || picked)
    return (
      <DetailFallback
        title={TITLE}
        error={error}
        retrying={query.isFetching || history.isFetching}
        onBack={() => (router.canGoBack() ? router.back() : goHome())}
        onRetry={() => void (historyError && !blocked ? history.refetch() : query.refetch())}
      />
    );

  // TODO(결정필요): 7b 받은 변경 제안에 답하기(진성민)가 나오면 여기에 그린다
  return (
    <ScreenPlaceholder title="7b 받은 변경 제안에 답하기" owner="진성민">
      <Text style={styles.meta}>{`id=${contractId}${requestId ? ` requestId=${requestId}` : ''}`}</Text>
    </ScreenPlaceholder>
  );
}

const styles = StyleSheet.create({
  meta: { ...typography.caption, color: colors.muted },
});
