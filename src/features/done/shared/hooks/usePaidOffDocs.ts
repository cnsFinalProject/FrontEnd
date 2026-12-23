// 완납 확인서와 거래 내역 증명서 읽기와 PDF 저장(F9c, F9e), 주인 탁유진(13번)
// 문서 목록(API-DOC-02)에 생긴 문서마다 내용(API-DOC-03)을 읽는다(두 문서는 따로, 없는 쪽은 화면이 기다림 타일).
// PDF 를 만드는 중(GENERATING)이면 이 화면이 보일 때만 3초마다, 한 번에 10번(약 30초)까지 다시 읽고 실패하면 멈춘다(repay/shared/hooks/usePdfMaking,
// 영수증과 같은 규칙). 멈추면 버튼이 「PDF 저장」으로 풀리고, 누르면 다시 읽는다(useClosedPdf).
// 미리보기 값은 domain/closed(payoffView, certificateView)가 서버 내용에서 고른다. 두 사람 아이디는 확인서 내용에 있으면 그것(payoffPeople).
// 미리보기 자리 상태(DocSlot): ready = 내용이 옴, loading = 읽는 중, failed = 목록은 읽혔는데 내용을 읽지 못함
// (「문서를 불러오지 못했어요」 + 「다시 불러오기」, 그 문서 하나만 다시 읽음. 피그마에 없는 상태라 가안, MISSING.md).
// 이미 본 문서도 다시 읽기가 「볼 수 없음」(domain/cannotSee)으로 끝나면 예전 내용과 PDF 주소를 쓰지 않는다(PR #83 코드래빗):
// - 약속 전체를 볼 수 없음(NOT_PARTY, CONTRACT_NOT_FOUND, 코드 없는 403) → blocked. 화면이 a2 「이 약속은⏎볼 수 없어요」를 그린다
// - 그 문서만 없음(DOCUMENT_NOT_FOUND, 코드 없는 404) → 그 자리만 failed, 다른 문서는 그대로
// 그 뒤 다시 읽기가 다른 오류(인터넷 끊김 등)로 끝나도 새 내용을 받기 전에는 a2 를 풀거나 예전 내용을 되살리지 않는다(useSeenRead).
// 거부된 문서의 캐시는 화면을 떠날 때 지워, 곧 돌아와도 예전 내용을 그리지 않는다.
// 처음부터 그 밖의 오류(인터넷 끊김, 5xx)면 예전 내용을 그대로 둔다.

import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';

import { closedDocumentKeys, useCertificateDocument, usePayoffDocument } from '@/api/document';
import { contractCannotSeeError } from '@/domain/cannotSee';
import { certificateView, closedDocsOf, payoffPeople, payoffView, type CertPerson } from '@/domain/closed';
import type { DocumentItem } from '@/types';

import { usePdfMaking } from '../../../repay/shared/hooks/usePdfMaking';
import { watchDenied } from '../../../repay/shared/hooks/watchDenied';
import { CERTIFICATE_PDF_OPENED, PAYOFF_PDF_OPENED, useClosedPdf } from './useClosedPdf';
import { useSeenRead } from './useSeenRead';

/** 미리보기 자리 하나의 상태와 다시 읽기 */
export type DocSlot<V> = { kind: 'ready'; view: V } | { kind: 'loading' } | { kind: 'failed'; retry: () => void; retrying: boolean };

function slotOf<V>(query: UseQueryResult<unknown, Error>, view: V | null): DocSlot<V> {
  if (view) return { kind: 'ready', view };
  if (query.isError) return { kind: 'failed', retry: () => void query.refetch(), retrying: query.isFetching };
  return { kind: 'loading' };
}

export function usePaidOffDocs(contractId: number, items: readonly DocumentItem[] | undefined, people: { lender: CertPerson; borrower: CertPerson }) {
  const client = useQueryClient();
  const focused = useIsFocused();
  const { payoff, certificate } = closedDocsOf(items);
  const payoffKey = closedDocumentKeys.payoff(payoff?.documentId ?? 0);
  const certificateKey = closedDocumentKeys.certificate(certificate?.documentId ?? 0);
  const payoffMaking = usePdfMaking(payoffKey);
  const certificateMaking = usePdfMaking(certificateKey);
  const payoffQuery = usePayoffDocument(payoff?.documentId, { refetchInterval: (q) => payoffMaking.interval(focused, q.state) });
  const certificateQuery = useCertificateDocument(certificate?.documentId, { refetchInterval: (q) => certificateMaking.interval(focused, q.state) });
  const { data: payoffDoc, denied: payoffDenied } = useSeenRead(payoffQuery, payoffKey);
  const { data: certificateDoc, denied: certificateDenied } = useSeenRead(certificateQuery, certificateKey);
  /** 주소를 여는 동안 약속, 회차, 문서 목록, 두 문서를 지켜본다 */
  const watchBlocked = () => watchDenied(client, contractId, [payoffKey, certificateKey]);
  const payoffPdf = useClosedPdf(watchBlocked, payoffKey, payoffQuery, payoffDoc, PAYOFF_PDF_OPENED, payoffMaking);
  const certificatePdf = useClosedPdf(watchBlocked, certificateKey, certificateQuery, certificateDoc, CERTIFICATE_PDF_OPENED, certificateMaking);
  const two = payoffPeople(payoffDoc?.content, people);
  const payoffPreview = payoff && payoffDoc ? payoffView(payoffDoc.content, payoff.docNo, two) : null;
  const certificatePreview = certificate && certificateDoc ? certificateView(certificateDoc.content, certificate.docNo, two) : null;
  return {
    /** 문서를 읽다 약속 전체를 볼 수 없다고 온 오류. 새 내용을 받기 전까지 그대로 두고, 있으면 화면이 a2 를 그린다 */
    blocked: [payoffDenied, certificateDenied].find(contractCannotSeeError) ?? null,
    payoff,
    certificate,
    payoffQuery,
    certificateQuery,
    payoffView: payoffPreview,
    certificateView: certificatePreview,
    payoffSlot: slotOf(payoffQuery, payoffPreview),
    certificateSlot: slotOf(certificateQuery, certificatePreview),
    watchBlocked,
    payoffPdf,
    certificatePdf,
  };
}
