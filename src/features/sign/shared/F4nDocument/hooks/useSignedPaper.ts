// 차용증 보기(F4n)와 PDF 뷰어가 읽는 것, 주인 진성민
// 서명한 차용증 한 판(API-DOC-01 SIGNED): 만드는 중(GENERATING, 409)이면 화면이 보일 때만 3초마다 다시 읽는다(실시간 알림 RT-09 전, F4c 원문과 같음).
// 송금이 끝나기를 기다리는 동안(내려받기 잠김)은 보일 때 5초마다 차용증과 약속을 다시 읽어, 뷰어를 연 채로도 풀린다.
// 화면으로 돌아오면 약속, 문서 목록과 함께 다시 읽는다(useReadOnReturn). 그사이 송금, 취소, 새 차용증 서명이 있었을 수 있다. 주소가 든 값이라 화면이 없으면 바로 지운다(gcTime 0).

import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';

import { contractKeys, useContract } from '@/api/contract';
import { documentKeys, getSignedDocument, signedPaperKeys } from '@/api/document';
import { cannotSeeError } from '@/domain/cannotSee';
import { awaitsMoney, isMaking } from '@/domain/signedPaper';
import type { ContractStatus } from '@/types';

import { CONFIRMING_POLL_MS } from '../../../../contract/shared/hooks/detailPoll';
import { generatingAsNull, ORIGINAL_GENERATING_POLL_MS } from '../../hooks/originalState';
import type { SignedRead } from './signedPdf';

/** 갓 읽은 값은 1분 동안 다시 쓴다(주소는 5분짜리). 끝난 주소면 403 으로 새로 읽는다 */
const FRESH_MS = 60_000;

const paperQuery = (contractId: number, version: number) => ({
  queryKey: signedPaperKeys.detail(contractId, version),
  queryFn: (): Promise<SignedRead> => getSignedDocument(contractId, version).catch(generatingAsNull),
  networkMode: 'always' as const,
  retry: false,
  gcTime: 0,
});

/** 저장소를 거쳐 한 번 읽는다. 읽은 값은 화면(잠김, 만드는 중)에도 바로 보인다 */
export function readSignedPaper(client: QueryClient, contractId: number, version: number, fresh: boolean): Promise<SignedRead> {
  return client.fetchQuery({ ...paperQuery(contractId, version), staleTime: fresh ? 0 : FRESH_MS });
}

/** 약속(API-CTR-02). 들어올 때 꼭 읽고, 송금이 끝나기 전이면 보일 때 5초마다 다시 읽는다(송금, 취소) */
export function usePaperContract(contractId: number | undefined) {
  const focused = useIsFocused();
  return useContract(contractId, {
    networkMode: 'always',
    refetchOnMount: 'always',
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return focused && !cannotSeeError(q.state.error) && (status === 'CONCLUDED' || status === 'DISBURSING') ? CONFIRMING_POLL_MS : false;
    },
  });
}

/** version null 이면(목록을 아직 모름) 읽지 않는다. status 는 약속 상태(취소된 약속은 풀리기를 기다리지 않음) */
export function useSignedPaper(contractId: number | undefined, version: number | null, status: ContractStatus | undefined) {
  const focused = useIsFocused();
  const enabled = contractId !== undefined && version !== null;
  return useQuery({
    ...paperQuery(contractId ?? 0, version ?? 0),
    enabled,
    staleTime: FRESH_MS,
    refetchInterval: (q) => {
      // 연결이 끊겨 실패해도 이어 읽고, 볼 수 없음이면 멈춘다(약속 상세 detailPoll 과 같음)
      if (!focused || cannotSeeError(q.state.error)) return false;
      if (isMaking(q.state.data)) return ORIGINAL_GENERATING_POLL_MS;
      return awaitsMoney(status, q.state.data) ? CONFIRMING_POLL_MS : false;
    },
  });
}

/** 화면으로 돌아오면 약속(API-CTR-02), 문서 목록(API-DOC-02), 차용증(API-DOC-01)을 같이 다시 읽는다. 처음 들어올 때는 각 훅이 읽는다 */
export function useReadOnReturn(contractId: number | undefined, version: number | null) {
  const focused = useIsFocused();
  const client = useQueryClient();
  const seen = useRef(focused);
  useEffect(() => {
    if (focused && !seen.current && contractId !== undefined) {
      const keys = [contractKeys.detail(contractId), documentKeys.list(contractId), ...(version === null ? [] : [signedPaperKeys.detail(contractId, version)])];
      for (const queryKey of keys) void client.refetchQueries({ queryKey, exact: true });
    }
    seen.current = focused;
  }, [focused, client, contractId, version]);
}
