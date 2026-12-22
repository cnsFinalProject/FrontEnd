// 서명 전 원문 읽기와 지문 확인(F4c s1 요약, s2 원문), 주인 진성민
// 1) API-DOC-01 로 원문(조건, 원문 글, 서버 지문, PDF 주소)을 읽는다. 만드는 중이면 화면이 보일 때만 3초마다 다시 읽는다.
// 2) READY 가 되면 PDF 바이트를 받아 앱이 SHA-256 을 계산하고 서버 지문과 비교한다(originalState.ts). 서버 지문마다 한 번만 계산한다.
// PDF 주소는 5분짜리라 계산이 실패하면(주소가 끝남 등) 「다시 받기」가 원문부터 다시 읽어 새 주소로 받는다.
// 바이트는 지문을 계산한 뒤 버린다(저장하지 않음). 주소와 지문은 로그에 남기지 않는다.

import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';

import { documentKeys, fetchOriginalBytes, getContractOriginal } from '@/api/document';
import { sha256Hex } from '@/lib/sha256';

import { errorCode } from '../../../connect/shared/connectErrors';
import { ORIGINAL_GENERATING_POLL_MS, originalState } from './originalState';

/** offerId = 상세의 합의한 제안(latestOffer.offerId). 다시 합의하면 새 원문을 읽는다 */
export function useOriginalDocument(contractId: number, offerId: number) {
  const focused = useIsFocused();
  const original = useQuery({
    queryKey: documentKeys.original(contractId, offerId),
    queryFn: () => getContractOriginal(contractId),
    networkMode: 'always',
    retry: false,
    refetchInterval: (query) => {
      if (!focused) return false;
      const generating = query.state.data?.status === 'GENERATING' || errorCode(query.state.error) === 'DOCUMENT_GENERATING';
      return generating ? ORIGINAL_GENERATING_POLL_MS : false;
    },
  });
  const data = original.data;
  const url = data?.status === 'READY' ? data.url : null;
  const docHash = data?.docHash ?? '';
  const hash = useQuery({
    queryKey: documentKeys.originalHash(contractId, docHash),
    queryFn: async () => sha256Hex(await fetchOriginalBytes(contractId, url as string)),
    enabled: url !== null && docHash !== '',
    networkMode: 'always',
    retry: false,
    // 같은 서버 지문이면 다시 계산하지 않는다(문서가 바뀌면 지문도 바뀌어 새 키가 된다)
    staleTime: Infinity,
  });

  const state = originalState({
    original: data,
    originalError: original.error ? { code: errorCode(original.error) } : null,
    computed: hash.data,
    hashFailed: hash.isError,
  });

  return {
    original: data,
    state,
    busy: original.isFetching || hash.isFetching,
    /** 「다시 받기」: 원문부터 다시 읽고(새 주소), 서버 지문이 그대로인데 받기가 실패했거나 지문이 달랐으면 PDF 를 다시 받아 계산한다 */
    reload: async () => {
      const fresh = await original.refetch();
      const sameHash = fresh.data !== undefined && fresh.data.docHash === data?.docHash;
      if (sameHash && (hash.isError || (hash.data !== undefined && hash.data !== fresh.data?.docHash))) void hash.refetch();
    },
  };
}
