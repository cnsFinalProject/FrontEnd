// 차용증 보기(F4n)와 PDF 뷰어가 읽는 것, 주인 진성민
// 서명한 차용증 한 판(API-DOC-01 SIGNED): 만드는 중(GENERATING, 409)이면 화면이 보일 때만 3초마다 다시 읽는다(실시간 알림 RT-09 전, F4c 원문과 같음).
// 송금이 끝나기를 기다리는 동안(내려받기 잠김)은 보일 때 5초마다 차용증과 약속을 다시 읽어, 뷰어를 연 채로도 풀린다.
// 화면으로 돌아오면 약속, 문서 목록과 함께 다시 읽는다(useReadOnReturn). 그사이 송금, 취소, 새 차용증 서명이 있었을 수 있다. 주소가 든 값이라 화면이 없으면 바로 지운다(gcTime 0).

import { hashKey, type Query, type QueryClient, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';

import { changeKeys } from '@/api/change';
import { contractKeys, useContract } from '@/api/contract';
import { documentKeys, getSignedDocument, signedPaperKeys } from '@/api/document';
import { fundKeys } from '@/api/fund';
import { cannotSeeError, contractCannotSeeError } from '@/domain/cannotSee';
import { awaitsMoney, isMaking, type PaperStop, paperStop } from '@/domain/signedPaper';
import type { ContractDetail, ContractStatus, DocumentList } from '@/types';

import { CONFIRMING_POLL_MS } from '../../../../contract/shared/hooks/detailPoll';
import { useSeenRead } from '../../../../done/shared/hooks/useSeenRead';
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

/**
 * version null 이면(목록을 아직 모름) 읽지 않는다. status 는 약속 상태(취소된 약속은 풀리기를 기다리지 않음).
 * 서명한 원문과 다른 판은 다시 읽어도 같아(명세 v0.6.82) 읽기를 꺼 둔다. 몇 초마다, 돌아왔을 때, 앱이 앞으로 왔을 때, 무효화됐을 때 모두 읽지 않는다.
 * 서버가 고친 뒤에는 차용증을 그리는 화면을 모두 닫고(뷰어 아래 깔린 차용증 보기도) 새로 열면 읽는다(gcTime 0 이라 닫으면 오류도 지워짐)
 */
export function useSignedPaper(contractId: number | undefined, version: number | null, status: ContractStatus | undefined) {
  const focused = useIsFocused();
  const enabled = contractId !== undefined && version !== null;
  return useQuery({
    ...paperQuery(contractId ?? 0, version ?? 0),
    enabled: (q) => enabled && !heldBroken(q),
    staleTime: FRESH_MS,
    refetchInterval: (q) => {
      // 연결이 끊겨 실패해도 이어 읽고, 그 판만 없음이나 볼 수 없음이면 멈춘다(약속 상세 detailPoll 과 같음)
      if (!focused || cannotSeeError(q.state.error) || paperStop(q.state.error)) return false;
      if (isMaking(q.state.data)) return ORIGINAL_GENERATING_POLL_MS;
      return awaitsMoney(status, q.state.data) ? CONFIRMING_POLL_MS : false;
    },
  });
}

type PaperReads = { contract: UseQueryResult<ContractDetail, Error>; documents: UseQueryResult<DocumentList, Error>; paper: UseQueryResult<SignedRead, Error> };

/** 차용증 보기나 뷰어가 본 볼 수 없음(그 판만 없음, 서명한 원문과 다름도): 캐시의 읽기마다 그 오류와, 그때 갖고 있던 내용을 받은 때. 캐시에서 지워지면 같이 없어진다 */
const refusals = new WeakMap<Query, { at: number; error: Error }>();

/** 이 읽기가 서명한 원문과 다름으로 끝났고 그 뒤 새로 성공한 적이 없는지 */
function heldBroken(query: Pick<Query<SignedRead>, 'state'>): boolean {
  const kept = refusals.get(query as Query);
  return paperStop(query.state.error) === 'broken' || (kept?.at === query.state.dataUpdatedAt && paperStop(kept.error) === 'broken');
}

/**
 * useSeenRead 의 거부를 F4n 의 두 화면이 나눠 쓴다. useSeenRead 는 그 화면이 본 것만 기억해, 거부 뒤 통신 오류가 온 다음 새로 연 뷰어
 * (준비 토스트의 「PDF 보기」)는 아래 깔린 차용증 보기가 붙들고 있는 옛 내용을 그린다. 새로 성공하면 받은 때가 달라 풀린다.
 * 그 판만의 문제(paperStop)도 같이 붙들되, 약속 전체를 볼 수 없다는 답이 먼저 왔으면 그것을 바꾸지 않는다
 */
function useSharedDenied<T>(query: UseQueryResult<T, Error>, queryKey: readonly unknown[]): Error | null {
  const cached = useQueryClient().getQueryCache().get(hashKey(queryKey));
  const seen = useSeenRead(query, queryKey);
  const at = query.dataUpdatedAt;
  const saved = cached ? refusals.get(cached) : undefined;
  const kept = saved?.at === at ? saved.error : null;
  const whole = [seen.denied, kept].find(contractCannotSeeError);
  const denied = whole ?? (paperStop(query.error) ? query.error : (seen.denied ?? kept));
  useEffect(() => {
    if (cached && denied) refusals.set(cached, { at, error: denied });
  }, [cached, denied, at]);
  return denied;
}

/**
 * denied 세 읽기 가운데 약속을 볼 수 없음으로 끝난 것(화면 전체 a2), stop 약속은 볼 수 있지만 이 판만 보여 줄 수 없음(그 판의 내용과 PDF 만 감춤).
 * 그 뒤 다른 오류(인터넷 끊김 등)로 끝나도 그 읽기가 새로 성공할 때까지 그대로다(F9e 와 같은 useSeenRead)
 */
export function usePaperBlock(contractId: number | undefined, version: number | null, { contract, documents, paper }: PaperReads): { denied: Error | null; stop: PaperStop | null } {
  const id = contractId ?? 0;
  const noContract = useSharedDenied(contract, contractKeys.detail(id));
  const noList = useSharedDenied(documents, documentKeys.list(id));
  const noSigned = useSharedDenied(paper, signedPaperKeys.detail(id, version ?? 0));
  const stop = paperStop(noSigned);
  return { denied: noContract ?? noList ?? (stop ? null : noSigned), stop };
}

/** 화면으로 돌아오면 약속(API-CTR-02), 문서 목록(API-DOC-02), 송금 기록(API-TR-06), 차용증(API-DOC-01), 7n 이면(changed) 변경 이력과 회차를 같이 다시 읽는다. 처음 들어올 때는 각 훅이 읽는다. 서명한 원문과 다른 판은 읽기가 꺼져 있어 빠진다(useSignedPaper) */
export function useReadOnReturn(contractId: number | undefined, version: number | null, changed = false) {
  const focused = useIsFocused();
  const client = useQueryClient();
  const seen = useRef(focused);
  useEffect(() => {
    if (focused && !seen.current && contractId !== undefined) {
      const keys = [contractKeys.detail(contractId), documentKeys.list(contractId), fundKeys.transfers(contractId), ...(version === null ? [] : [signedPaperKeys.detail(contractId, version)]), ...(changed ? [changeKeys.history(contractId), contractKeys.installments(contractId)] : [])];
      for (const queryKey of keys) void client.refetchQueries({ queryKey, exact: true });
    }
    seen.current = focused;
  }, [focused, client, contractId, version, changed]);
}

/** 보는 사이 송금이 도착해 상환 중이 되면 송금 기록(API-TR-06)을 한 번 다시 읽는다. 들어올 때 보낸 송금이 없었으면 스스로 다시 읽지 않는다 */
export function useReadOnArrival(contractId: number | undefined, status: ContractStatus | undefined) {
  const client = useQueryClient();
  const seen = useRef(status);
  useEffect(() => {
    const before = seen.current;
    seen.current = status;
    if (contractId === undefined || status !== 'REPAYING' || (before !== 'CONCLUDED' && before !== 'DISBURSING')) return;
    void client.refetchQueries({ queryKey: fundKeys.transfers(contractId), exact: true });
  }, [client, contractId, status]);
}
