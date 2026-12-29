// 새 차용증(2판 이상)의 서명 전 원문 읽기와 지문 확인, 7m s4b. 주인 탁유진(18번)
// 처음 차용증의 useOriginalDocument(sign/shared/hooks, 진성민)와 같은 순서다: 원문을 읽고, 만드는 중이면 3초마다 다시 읽고, PDF 바이트로 앱이 SHA-256 을 계산해
// 서버 지문과 비교한다. 받다가 실패하면 원문을 한 번 새로 읽어 새 주소로 한 번 더 받는다. 다른 점은 키와 주소에 판 번호가 들어가는 것뿐이다.
// 바이트는 계산한 뒤 버린다. 주소와 지문은 로그에 남기지 않는다.

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { CryptoDigestAlgorithm, digest } from 'expo-crypto';
import { useIsFocused } from 'expo-router';

import { changeKeys, fetchChangePaperBytes, getChangePaper } from '@/api/change';
import { throwIfAborted } from '@/api/document';
import {
  generatingAsNull,
  isOriginalGenerating,
  ORIGINAL_GENERATING_POLL_MS,
  originalState,
  type OriginalRead,
} from '@/features/sign/shared/hooks/originalState';
import { normalizeSha256, sha256HexAsync, type Sha256Digest } from '@/lib/sha256';

/** 앱(crypto.subtle 이 없음)의 지문 계산: expo-crypto 기기 계산 */
const deviceSha256: Sha256Digest = (data) => digest(CryptoDigestAlgorithm.SHA256, data);

/**
 * 다시 수락돼 새로 만들어진 장의 원문을 새로 받는다. 판 번호가 같아 키도 같으므로, 받는 동안 옛 원문을 읽지 못하게 먼저 비운다(「원문을 불러오는 중이에요」, 실패하면 「다시 받기」).
 * 지문만 바뀐 때의 「다시 받기」(reload)는 받아 둔 원문을 두고 새로 읽는다
 */
export const renewChangePaper = (client: QueryClient, contractId: number, version: number): void => void client.resetQueries({ queryKey: changeKeys.paper(contractId, version), exact: true });

/** version 이 null 이면 아직 어느 판인지 몰라 읽지 않는다 */
export function useChangePaper(contractId: number, version: number | null) {
  const focused = useIsFocused();
  const client = useQueryClient();
  const known = version ?? 0;
  const paperKey = changeKeys.paper(contractId, known);
  const paper = useQuery<OriginalRead>({
    queryKey: paperKey,
    queryFn: () => getChangePaper(contractId, known).catch(generatingAsNull),
    enabled: version !== null,
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    refetchInterval: (query) => (focused && isOriginalGenerating(query.state.data) ? ORIGINAL_GENERATING_POLL_MS : false),
  });
  const serverHash = normalizeSha256(paper.data?.docHash) ?? '';

  /** 저장소에 있는 지금 원문의 주소(같은 서버 지문일 때만) */
  const currentUrl = () => {
    const now = client.getQueryData<OriginalRead>(paperKey);
    return now && normalizeSha256(now.docHash) === serverHash ? now.url : null;
  };
  const hash = useQuery({
    queryKey: changeKeys.paperHash(contractId, known, serverHash),
    queryFn: async ({ signal }) => {
      const first = currentUrl();
      if (!first) throw new Error('NO_URL');
      try {
        return await sha256HexAsync(await fetchChangePaperBytes(contractId, known, first, signal), deviceSha256);
      } catch (error) {
        if (signal.aborted) throw error;
        // 주소가 끝났을 수 있다(5분). 새 주소로 한 번만 더 받는다
        await client.refetchQueries({ queryKey: paperKey, exact: true });
        throwIfAborted(signal);
        const next = currentUrl();
        if (!next || next === first) throw error;
        return sha256HexAsync(await fetchChangePaperBytes(contractId, known, next, signal), deviceSha256);
      }
    },
    enabled: paper.data?.status === 'READY' && paper.data.url !== null && serverHash !== '',
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    // 문서가 바뀌면 지문도 바뀌어 새 키가 된다
    staleTime: Infinity,
  });

  return {
    /** 받은 원문. 아직 없거나 만드는 중이면 undefined */
    original: paper.data ?? undefined,
    state: originalState({ original: paper.data, originalFailed: paper.isError, computed: hash.data, hashFailed: hash.isError }),
    /** 서버가 지금 원문이라고 준 지문(소문자). 아직 없거나 지문 모양이 아니면 빈 글 */
    serverHash,
    busy: paper.isFetching || hash.isFetching,
    /** 「다시 받기」: 원문부터 다시 읽고(새 주소), 같은 서버 지문이면 PDF 도 다시 받아 계산한다 */
    reload: async () => {
      const fresh = normalizeSha256((await paper.refetch()).data?.docHash);
      if (fresh) await client.refetchQueries({ queryKey: changeKeys.paperHash(contractId, known, fresh), exact: true });
    },
  };
}
