// 뷰어(F4n s4)에 그릴 PDF 바이트, 주인 진성민
// 화면이 있는 동안 한 번만 받고(다시 보여도 다시 받지 않음), 떠나면 받기를 끊고 바이트를 지운다(gcTime 0). 「다시 불러오기」는 reload.
// 받는 순서(만료된 주소 다시 읽기)는 signedPdf.ts.

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchSignedBytes, signedPaperKeys } from '@/api/document';

import { withSignedPdf } from './signedPdf';
import { readSignedPaper } from './useSignedPaper';

export function usePaperPdf(contractId: number, version: number, enabled: boolean) {
  const client = useQueryClient();
  return useQuery({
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
}
