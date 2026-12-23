// F4e 서명 진행(비대면 계약), 피그마 「1208 프론트」 F4e 1258:4534(긴 화면 1258:31631), 빌려주는 사람(박도윤), 주인 진성민
// F4c 에서 서명을 저장한 뒤 들어온다. 판과 흐름은 대면 계약(F4c s3, s4, F4cSigned)과 같고 앱바 제목과 a1 글만 다르다.
// SignRoute 가 상세로 고른다: 내 서명만 있으면(WAIT_PEER_SIGN) s1 상대 서명 기다림, 이 화면을 보는 동안 상대가 서명하면(CONCLUDED) s2 차용증을 만들었어요.
// s1 「홈에서 기다리기」 → 홈, 「약속 취소」 → a1(1258:31741) → API-CTR-19 QUIT. s2 「30만 원 보내러 가기」 → /contract/[id]/fund(F4f, 4.4.5).
// 취소하지 못했고 그사이 상대가 서명해 s2 가 뜨면, 왜 취소되지 않았는지 토스트로 알린다. 실패한 바로 뒤 상세를 다시 읽지 못했으면
// 기억했다가 다음에 읽은 상세가 체결일 때 알린다. 아직 서명 단계면 잊는다(나중 서명을 취소 탓으로 알리지 않게).
// 토스트는 앱 전체에 떠서, 이 화면이 보일 때만 알린다: 다른 화면에 가려졌으면 돌아올 때까지 미루고, 화면을 나갔으면 알리지 않는다(PR #91 코드래빗).
// 기억은 이 화면에만 있어 화면을 나가면 사라지고(요청 중에 나갔다 다시 열어도 앞의 취소는 알리지 않는다), 계정이 바뀌면(세션 차례 번호) 쓰지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useReducer, useRef } from 'react';

import { contractKeys } from '@/api/contract';
import { sessionGeneration } from '@/lib/session';
import type { Contract } from '@/types';
import { toast } from '@/ui/toast';

import type { QuitFailure } from '../shared/hooks/useSafetyFlow';
import { cancelAfterSignCopy } from '../shared/parts/SignDialogs';
import type { SignScreenProps } from '../shared/signScreen';
import { F4cSigned } from './F4cReadAndSign/F4cSigned';

export function F4eSignProgress(props: SignScreenProps & { phase: 'wait' | 'done' }) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const detailKey = contractKeys.detail(props.contractId);
  /** 아직 알리지 않은 취소 실패: 이 시각보다 뒤에 받은 상세로 까닭을 가린다(null = 이미 체결로 읽음), 그때의 세션 */
  const failedQuit = useRef<{ readAt: number | null; generation: number } | null>(null);
  const [, check] = useReducer((count: number) => count + 1, 0);

  // 화면을 나간 뒤에도 불린다(useSignMutation). 여기서는 적어 두고 다시 그리기만 해서, 나간 화면은 아래 효과가 돌지 않아 알리지 않는다
  const onQuitFailed = (found: QuitFailure) => {
    const readAt = found === 'concluded' ? null : (queryClient.getQueryState(detailKey)?.dataUpdatedAt ?? 0);
    failedQuit.current = { readAt, generation: sessionGeneration() };
    check();
  };
  // 새 상세를 받으면 SignRoute 가 다시 그리므로 그릴 때마다 본다. 기억이 없으면 하는 일이 없다
  useEffect(() => {
    const quit = failedQuit.current;
    if (!quit) return;
    const read = queryClient.getQueryState<Contract>(detailKey);
    const sameSession = quit.generation === sessionGeneration();
    if (sameSession && quit.readAt !== null && (read?.dataUpdatedAt ?? 0) <= quit.readAt) return;
    const tooLate = sameSession && read?.data?.status === 'CONCLUDED';
    if (tooLate && !focused) return;
    failedQuit.current = null;
    if (tooLate) toast('약속을 취소하지 못했어요', { sub: '그사이 상대가 서명했어요' });
  });

  return <F4cSigned {...props} title="서명 진행" cancelCopy={cancelAfterSignCopy} onQuitFailed={onQuitFailed} />;
}
