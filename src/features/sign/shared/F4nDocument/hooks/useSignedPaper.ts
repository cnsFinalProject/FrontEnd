// 차용증 보기(F4n)와 PDF 뷰어가 읽는 것, 주인 진성민
// 서명한 차용증 한 판(API-DOC-01 SIGNED): 만드는 중(GENERATING, 409)이면 화면이 보일 때만 3초마다 다시 읽는다(실시간 알림 RT-09 전, F4c 원문과 같음).
// 화면으로 돌아오면 다시 읽는다(송금이 끝나 내려받기가 열렸을 수 있음). 주소가 든 값이라 화면이 없으면 바로 지운다(gcTime 0).

import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';

import { getSignedDocument, signedPaperKeys } from '@/api/document';
import { isMaking } from '@/domain/signedPaper';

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

/** version null 이면(목록을 아직 모름) 읽지 않는다 */
export function useSignedPaper(contractId: number | undefined, version: number | null) {
  const focused = useIsFocused();
  const client = useQueryClient();
  const enabled = contractId !== undefined && version !== null;
  const query = useQuery({
    ...paperQuery(contractId ?? 0, version ?? 0),
    enabled,
    staleTime: FRESH_MS,
    refetchInterval: (q) => (focused && isMaking(q.state.data) ? ORIGINAL_GENERATING_POLL_MS : false),
  });
  const seen = useRef(focused);
  useEffect(() => {
    if (focused && !seen.current && enabled) void client.refetchQueries({ queryKey: signedPaperKeys.detail(contractId, version), exact: true });
    seen.current = focused;
  }, [focused, enabled, client, contractId, version]);
  return query;
}
