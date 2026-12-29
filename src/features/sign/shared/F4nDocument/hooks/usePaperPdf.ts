// 뷰어(F4n s4)에 그릴 PDF 바이트, 주인 진성민
// 화면이 있는 동안 한 번만 받고(다시 보여도 다시 받지 않음), 떠나면 받기를 끊고 바이트를 지운다(gcTime 0). 「다시 불러오기」는 reload.
// 서명한 원문과 다르다는 답이 오면(stale) 그 전에 받은 바이트를 바로 지운다. 서버가 고친 뒤에는 새로 받은 PDF 만 그린다.
// 받는 순서(만료된 주소 다시 읽기)는 signedPdf.ts.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { fetchSignedBytes, signedPaperKeys } from '@/api/document';

import { withSignedPdf } from './signedPdf';
import { readSignedPaper } from './useSignedPaper';

export function usePaperPdf(contractId: number, version: number, enabled: boolean, stale: boolean) {
  const client = useQueryClient();
  const pdf = useQuery({
    queryKey: signedPaperKeys.pdf(contractId, version),
    queryFn: async ({ signal }) => {
      const result = await withSignedPdf({
        read: (fresh) => readSignedPaper(client, contractId, version, fresh),
        run: (url) => fetchSignedBytes(contractId, version, url, signal),
        signal,
      });
      // 받는 사이 다시 만드는 중이 되면 화면이 「만드는 중」으로 바뀌고, 준비되면 다시 받는다
      if (result.kind !== 'done') throw new Error('PDF_NOT_READY');
      return result.value;
    },
    enabled,
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
    structuralSharing: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  // useQuery 뒤에 둔다. 앞에 두면 받기가 꺼지기 전에 지워져, 지우자마자 차용증을 한 번 더 읽는다
  useEffect(() => {
    if (stale) void client.resetQueries({ queryKey: signedPaperKeys.pdf(contractId, version), exact: true });
  }, [stale, client, contractId, version]);
  return pdf;
}
