// 완납 확인서와 거래 내역 증명서 읽기와 PDF 저장(F9c, F9e), 주인 탁유진(13번)
// 문서 목록(API-DOC-02)에 생긴 문서마다 내용(API-DOC-03)을 읽는다(두 문서는 따로, 없는 쪽은 화면이 기다림 타일). PDF 를 만드는 중(GENERATING)이면 이 화면이 보일 때만 3초마다 다시 읽는다.
// 미리보기 값은 domain/closed(payoffView, certificateView)가 서버 내용에서 고른다. 두 사람 아이디는 확인서 내용에 있으면 그것(payoffPeople).
// 미리보기 자리 상태(DocSlot): ready = 내용이 옴, loading = 읽는 중, failed = 목록은 읽혔는데 내용을 읽지 못함
// (「문서를 불러오지 못했어요」 + 「다시 불러오기」, 그 문서 하나만 다시 읽음. 피그마에 없는 상태라 가안, MISSING.md).

import type { UseQueryResult } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';

import { useCertificateDocument, usePayoffDocument } from '@/api/document';
import { certificateView, closedDocsOf, payoffPeople, payoffView, type CertPerson } from '@/domain/closed';
import type { DocumentItem } from '@/types';

import { GENERATING_POLL_MS } from '../../../repay/shared/hooks/useReceiptPdf';
import { CERTIFICATE_PDF_OPENED, PAYOFF_PDF_OPENED, useClosedPdf } from './useClosedPdf';

/** 미리보기 자리 하나의 상태와 다시 읽기 */
export type DocSlot<V> = { kind: 'ready'; view: V } | { kind: 'loading' } | { kind: 'failed'; retry: () => void; retrying: boolean };

function slotOf<V>(query: UseQueryResult<unknown, Error>, view: V | null): DocSlot<V> {
  if (view) return { kind: 'ready', view };
  if (query.isError) return { kind: 'failed', retry: () => void query.refetch(), retrying: query.isFetching };
  return { kind: 'loading' };
}

export function usePaidOffDocs(items: readonly DocumentItem[] | undefined, people: { lender: CertPerson; borrower: CertPerson }) {
  const focused = useIsFocused();
  const { payoff, certificate } = closedDocsOf(items);
  const payoffQuery = usePayoffDocument(payoff?.documentId, {
    refetchInterval: (q) => (focused && q.state.data?.document.status === 'GENERATING' ? GENERATING_POLL_MS : false),
  });
  const certificateQuery = useCertificateDocument(certificate?.documentId, {
    refetchInterval: (q) => (focused && q.state.data?.document.status === 'GENERATING' ? GENERATING_POLL_MS : false),
  });
  const payoffPdf = useClosedPdf(payoffQuery, PAYOFF_PDF_OPENED);
  const certificatePdf = useClosedPdf(certificateQuery, CERTIFICATE_PDF_OPENED);
  const two = payoffPeople(payoffQuery.data?.content, people);
  const payoffPreview = payoff && payoffQuery.data ? payoffView(payoffQuery.data.content, payoff.docNo, two) : null;
  const certificatePreview = certificate && certificateQuery.data ? certificateView(certificateQuery.data.content, certificate.docNo, two) : null;
  return {
    payoff,
    certificate,
    payoffQuery,
    certificateQuery,
    payoffView: payoffPreview,
    certificateView: certificatePreview,
    payoffSlot: slotOf(payoffQuery, payoffPreview),
    certificateSlot: slotOf(certificateQuery, certificatePreview),
    payoffPdf,
    certificatePdf,
  };
}
