// 받은 변경 요청 주소(/contract/[id]/change/review)의 갈래, 주인 탁유진(18번), 7b 는 진성민
// 볼 요청 = 주소의 requestId(열린 요청이 아니면 변경 이력에서 찾음), 없으면 지금 열린 요청(pendingChange).
// 여러 약속을 함께 바꾸는 요청(batchId 있음)이면 7m, 아니면 7b(아직 자리 표시). 둘 다 받는 사람 화면이라 묶음인데 빌린 사람이면 약속 상세로 보낸다.
// 약속을 새로 읽은 뒤에만 고른다. 캐시의 옛 요청을 붙잡지 않고, 새로 읽지 못하면 다시 불러오게 한다.
// 볼 요청이 없으면(열린 요청 없음, 이력에도 없는 번호, 묶음이 아닌 끝난 요청) 회차까지 새로 읽게 하고 약속 상세로 보낸다. 이미 아래에 열려 있으면 거기로 돌아간다(같은 상세가 겹치지 않게).
// 한 번 7m 으로 고르면 그 요청을 붙잡는다. 끝나서 열린 요청에서 사라져도 7m 이 까닭을 말하고 나간다.

import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { refreshAfterChange, useChangeHistory } from '@/api/change';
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
  const client = useQueryClient();
  const focused = useIsFocused();
  const query = useContract(contractId, { networkMode: 'always', refetchOnMount: 'always' });
  // 들어올 때 캐시에 있던 약속은 쓰지 않는다
  const [cachedAt] = useState(query.dataUpdatedAt);
  const detail = query.dataUpdatedAt === cachedAt ? undefined : query.data;
  /** 이 주소에서 고른 7m 요청 */
  const [bundle, setBundle] = useState<{ detail: Contract; change: ChangeRequest } | null>(null);
  const inHistory = bundle === null && detail !== undefined && requestId !== undefined && detail.pendingChange?.changeId !== requestId;
  const history = useChangeHistory(inHistory ? contractId : undefined);
  const pick = detail
    ? pickChange({ pending: detail.pendingChange, wanted: requestId, history: history.data, reading: history.isFetching })
    : null;
  const picked = pick?.state === 'ready' && pick.change.batchId != null ? pick.change : null;
  const mine = detail?.myRole === 'LENDER';
  if (bundle === null && detail && picked && mine) setBundle({ detail, change: picked });

  const historyError = pick?.state === 'none' && history.isError ? history.error : null;
  /** 묶음이 아닌 끝난 요청(이력에서 찾음). TODO: 7b(진성민)가 나오면 끝났다는 안내를 거기서 맡고, 여기서 상세로 보내지 않는다 */
  const endedSingle = pick?.state === 'ready' && pick.change.batchId == null && pick.change.changeId !== detail?.pendingChange?.changeId;
  /** 여기서 볼 것이 없음: 빌린 사람이 연 묶음 요청, 못 찾은 요청, 묶음이 아닌 끝난 요청 */
  const misplaced = (picked !== null && !mine) || (pick?.state === 'none' && !historyError) || endedSingle;
  /** 상세로 한 번 보냈는지. 아래 새로 읽기로 이 화면 값도 바뀌어 되풀이되지 않게 */
  const sentAway = useRef(false);
  useEffect(() => {
    if (!focused || bundle !== null || !misplaced || contractId === undefined || sentAway.current) return;
    sentAway.current = true;
    // 새 일정으로 바뀌어 요청이 없는 것일 수 있어 회차도 새로 읽는다
    refreshAfterChange(client, contractId);
    router.dismissTo({ pathname: '/contract/[id]', params: { id: String(contractId) } });
  }, [bundle, client, contractId, focused, misplaced]);

  const blocked = query.isError && cannotSeeError(query.error);
  if (contractId !== undefined && bundle && !blocked) return <R7mBundleReceived contractId={contractId} detail={bundle.detail} change={bundle.change} />;

  const missing = contractId === undefined ? NOT_FOUND : null;
  const error = missing ?? (blocked || !detail ? query.error : historyError);
  if (error || pick?.state !== 'ready' || picked || misplaced)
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
