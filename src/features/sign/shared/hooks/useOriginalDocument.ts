// 서명 전 원문 읽기와 지문 확인(F4c s1 요약, s2 원문), 주인 진성민
// 1) API-DOC-01 로 원문(조건, 원문 글, 서버 지문, PDF 주소)을 읽는다. 만드는 중이면(READY 인데 주소가 없을 때도) 화면이 보일 때만 3초마다 다시 읽는다.
//    409 DOCUMENT_GENERATING 은 오류가 아니라 「만드는 중」 값(null)으로 받아, 다시 읽는 사이 「불러오는 중」으로 돌아가지 않게 한다.
//    합의한 제안마다 키를 두고 화면이 없으면 바로 지워(gcTime 0) 다시 합의한 뒤 옛 원문을 그리지 않는다.
// 2) READY 가 되면 PDF 바이트를 받아 앱이 SHA-256 을 계산하고 서버 지문과 비교한다(originalState.ts). 서버 지문마다 한 번만 계산한다.
//    계산은 웹 crypto.subtle, 앱 expo-crypto(기기 계산, src/lib/sha256.ts).
//    받을 때는 그때 저장소에 있는 가장 새 주소를 쓴다. 실패하면(주소가 5분 지나 끝남 등) 원문을 한 번 새로 읽어 새 주소로 한 번 더 받는다.
//    그래도 실패하거나 30초를 넘으면 「원문을 받지 못했어요」와 「다시 받기」.
// 「확인됨」은 받은 PDF 가 서버 원문과 같다는 뜻까지다. 화면 글(content, terms)과 PDF 가 같은지는 서버가 보장해야 한다(MISSING.md 「원문 글」).
// 바이트는 지문을 계산한 뒤 버린다(저장하지 않음). 주소와 지문은 로그에 남기지 않는다.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CryptoDigestAlgorithm, digest } from 'expo-crypto';
import { useIsFocused } from 'expo-router';

import { documentKeys, fetchOriginalBytes, getContractOriginal, throwIfAborted } from '@/api/document';
import { normalizeSha256, type Sha256Digest, sha256HexAsync } from '@/lib/sha256';

import { generatingAsNull, isOriginalGenerating, ORIGINAL_GENERATING_POLL_MS, type OriginalRead, originalState } from './originalState';

/** 앱(crypto.subtle 이 없음)의 지문 계산: expo-crypto 기기 계산 */
const deviceSha256: Sha256Digest = (data) => digest(CryptoDigestAlgorithm.SHA256, data);

/** offerId = 상세의 합의한 제안(latestOffer.offerId). 다시 합의하면 새 원문을 읽는다 */
export function useOriginalDocument(contractId: number, offerId: number) {
  const focused = useIsFocused();
  const queryClient = useQueryClient();
  const originalKey = documentKeys.original(contractId, offerId);
  const original = useQuery<OriginalRead>({
    queryKey: originalKey,
    queryFn: () => getContractOriginal(contractId).catch(generatingAsNull),
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    refetchInterval: (query) => {
      if (!focused) return false;
      return isOriginalGenerating(query.state.data) ? ORIGINAL_GENERATING_POLL_MS : false;
    },
  });
  const data = original.data;
  const serverHash = normalizeSha256(data?.docHash) ?? '';
  const ready = data?.status === 'READY' && data.url !== null;

  /** 저장소에 있는 지금 원문의 주소(같은 서버 지문일 때만) */
  const currentUrl = () => {
    const now = queryClient.getQueryData<OriginalRead>(originalKey);
    return now && normalizeSha256(now.docHash) === serverHash ? now.url : null;
  };
  const hash = useQuery({
    queryKey: documentKeys.originalHash(contractId, serverHash),
    queryFn: async ({ signal }) => {
      const first = currentUrl();
      if (!first) throw new Error('NO_URL');
      try {
        return await sha256HexAsync(await fetchOriginalBytes(contractId, first, signal), deviceSha256);
      } catch (error) {
        if (signal.aborted) throw error;
        // 주소가 끝났을 수 있다. 원문을 새로 읽어 같은 원문의 새 주소로 한 번만 더 받는다
        await queryClient.refetchQueries({ queryKey: originalKey, exact: true });
        // 다시 읽는 사이 화면을 떠났으면 새 주소로 받지 않는다
        throwIfAborted(signal);
        const next = currentUrl();
        if (!next || next === first) throw error;
        return sha256HexAsync(await fetchOriginalBytes(contractId, next, signal), deviceSha256);
      }
    },
    enabled: ready && serverHash !== '',
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    // 같은 서버 지문이면 다시 계산하지 않는다(문서가 바뀌면 지문도 바뀌어 새 키가 된다)
    staleTime: Infinity,
  });

  const state = originalState({
    original: data,
    originalFailed: original.isError,
    computed: hash.data,
    hashFailed: hash.isError,
  });

  return {
    /** 받은 원문. 아직 없거나 만드는 중(409)이면 undefined */
    original: data ?? undefined,
    state,
    /** 서버가 지금 원문이라고 준 지문(소문자). 아직 없거나 지문 모양이 아니면 빈 글. 앱 계산이 끝나기 전에 바뀐 것을 안다 */
    serverHash,
    busy: original.isFetching || hash.isFetching,
    /**
     * 「다시 받기」: 원문부터 다시 읽고(새 주소), 같은 서버 지문이면 PDF 를 다시 받아 계산한다.
     * 지문 계산은 저장소의 새 주소를 읽으므로 이 그리기의 옛 주소를 쓰지 않는다
     */
    reload: async () => {
      const fresh = await original.refetch();
      const freshHash = normalizeSha256(fresh.data?.docHash);
      if (freshHash) await queryClient.refetchQueries({ queryKey: documentKeys.originalHash(contractId, freshHash), exact: true });
    },
  };
}
