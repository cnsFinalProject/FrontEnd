// 문서(document) API, 주인 진성민(docs/structure.md 7-1), 4.5.1 약속 상세와 영수증에서 탁유진이 먼저 만듦
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6.41 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-DOC-01 GET /contracts/{contractId}/document?type=ORIGINAL  서명 전 원문(조건, 지문, PDF 주소). F4c(4.4.3, 진성민)
//   API-DOC-02 GET /contracts/{contractId}/documents   약속의 문서 목록(차용증 판들, 영수증) + 서명 기록
//   API-DOC-03 GET /documents/{documentId}             문서 하나(내용 + PDF 주소). PDF 를 만드는 중이어도 200
// PDF 주소는 5분짜리라 저장하지 않고, 누를 때 지난 주소면 다시 읽는다(src/features/repay/shared/hooks/useReceiptPdf.ts).

import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { fetch as expoFetch } from 'expo/fetch';

import { apiError, request, USE_MOCK, type RequestOptions } from '@/api/client';
import { mockCall, mockFail } from '@/api/mock';
import { withMockChangeDocuments } from '@/api/mock/fixtures/change';
import { changeStorySigned } from '@/api/mock/fixtures/changeStory';
import { closedStoryCertificate, closedStoryDocuments, closedStoryPayoff, closedStoryReceipt, closedStorySigned } from '@/api/mock/fixtures/closedStory';
import { isStoryContract } from '@/api/mock/fixtures/contract';
import { documentLists, mockDocumentUrl, receiptContracts, receiptDocuments } from '@/api/mock/fixtures/document';
import { helperStoryDocuments } from '@/api/mock/fixtures/helper';
import { getOriginal, mockOriginalBytes } from '@/api/mock/fixtures/original';
import { mockDocumentsWithRepays, mockRepayCertificate, mockRepayPayoff, mockRepayReceipt, mockRepayReceiptContracts, mockStorySigned } from '@/api/mock/fixtures/repayStory';
import { concludedDocuments, concludedSigned, helperSigned, mockSignedPdf, takeExpired, withMaking } from '@/api/mock/fixtures/signedPaper';
import type { DevFlags } from '@/store/devState';
import type { CertificateDocumentDetail, DocumentDetail, DocumentList, OriginalDocument, PayoffDocumentDetail, SignedDocument } from '@/types';

/** 목업 PDF 주소 유효 시간(명세 presigned 5분) */
const MOCK_URL_TTL_MS = 5 * 60_000;

function mockNotParty(contractIds: readonly number[], flags: DevFlags): boolean {
  return flags.notParty && contractIds.some(isStoryContract);
}

/** API-DOC-02 약속의 문서 목록. timeoutMs 는 회차의 영수증 번호를 채울 때만 짧게 준다(src/api/contract.ts) */
export async function getContractDocuments(contractId: number, options: Pick<RequestOptions, 'timeoutMs'> = {}): Promise<DocumentList> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (mockNotParty([contractId], flags)) return mockFail('NOT_PARTY', '약속을 맺은 두 사람만 볼 수 있어요.', 403);
      // 갚기 이야기 약속의 문서와 이번 세션에 앱으로 갚아 생긴 영수증을 더한다(src/api/mock/fixtures/repayStory.ts)
      // 도우미 이야기 약속(15번), 끝난 약속 목업(13번 F9c, F9e), 서명 흐름으로 체결한 약속(F4n, fixtures/signedPaper.ts)의 문서 목록도 찾고,
      // 수락된 변경 요청의 새 차용증을 얹는다(fixtures/helper.ts, change.ts)
      const base = helperStoryDocuments(contractId) ?? documentLists[contractId] ?? closedStoryDocuments(contractId) ?? concludedDocuments(contractId, flags) ?? undefined;
      const list = mockDocumentsWithRepays(contractId, base);
      return withMockChangeDocuments(contractId, list) ?? mockFail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
    });
  }
  return request<DocumentList>(`/contracts/${encodeURIComponent(String(contractId))}/documents`, options);
}

/**
 * API-DOC-03 문서 하나. 목업은 영수증만 있다(완납 확인서, 거래 내역 증명서는 F9c, F9e 를 만들 때 더한다).
 * 스위치: 「영수증 PDF 만드는 중」 → GENERATING, 「영수증 PDF 실패」 → FAILED. 둘 다 url 은 null
 */
export async function getDocument(documentId: number): Promise<DocumentDetail> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      // 끝난 약속 목업(13번)의 영수증도 찾는다(완납 확인서, 증명서는 getPayoffDocument, getCertificateDocument)
      const found = receiptDocuments[documentId] ?? mockRepayReceipt(documentId) ?? closedStoryReceipt(documentId);
      if (!found) return mockFail('DOCUMENT_NOT_FOUND', '문서를 찾을 수 없어요.', 404);
      if (mockNotParty(receiptContracts[documentId] ?? mockRepayReceiptContracts(documentId) ?? [], flags)) return mockFail('NOT_PARTY', '약속을 맺은 두 사람만 볼 수 있어요.', 403);
      const status = flags.documentGenerating ? 'GENERATING' : flags.documentFailed ? 'FAILED' : 'READY';
      const ready = status === 'READY';
      return {
        document: { ...found.document, status },
        content: found.content,
        url: ready ? mockDocumentUrl(documentId) : null,
        urlExpiresAt: ready ? new Date(Date.now() + MOCK_URL_TTL_MS).toISOString() : null,
      };
    });
  }
  return request<DocumentDetail>(`/documents/${encodeURIComponent(String(documentId))}`);
}

/**
 * API-DOC-01 서명 전 원문(type=ORIGINAL, 지금 버전). 응답의 content(원문 글)는 앱 가안(src/api/MISSING.md).
 * PDF 를 만드는 중이면 status GENERATING 으로 보고, 옛 오류 코드 DOCUMENT_GENERATING(409)으로 와도 같게 다룬다.
 * 409 는 useOriginalDocument 가 오류가 아니라 「만드는 중」 값으로 받는다(originalState.ts generatingAsNull)
 */
export async function getContractOriginal(contractId: number): Promise<OriginalDocument> {
  if (USE_MOCK) return mockCall((flags) => getOriginal(contractId, flags));
  return request<OriginalDocument>(`/contracts/${encodeURIComponent(String(contractId))}/document?type=ORIGINAL`);
}

/** 끊긴 signal 이면 그 이유로 끝낸다. 앱 JS 엔진의 AbortSignal 에는 throwIfAborted 가 없을 수 있어 직접 본다 */
export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw signal.reason ?? new Error('ABORTED');
}

/** 원문 PDF 받기 시간 제한. 넘으면 끊고 실패로 본다(「확인하고 있어요」에 갇히지 않게) */
export const ORIGINAL_FETCH_TIMEOUT_MS = 30_000;

/**
 * 원문 PDF 바이트를 받는다(지문 계산용). presigned 주소라 로그인 토큰을 싣지 않는다(request 를 쓰지 않음).
 * 앱은 expo/fetch(expo 패키지에 들어 있음)로 arrayBuffer 를 받는다. 웹에서는 브라우저 fetch 와 같다(S3 CORS 는 MISSING.md).
 * signal(화면을 떠나면 TanStack 이 끊음)과 30초 시간 제한 가운데 먼저 오는 것으로 끊는다. 이미 끊긴 signal 이면 받지 않는다.
 * 목업은 주소를 열지 않고 목업 바이트를 준다(src/api/mock/fixtures/original.ts, 스위치 「원문 받기 실패」). 주소와 바이트는 로그에 남기지 않는다
 */
export async function fetchOriginalBytes(contractId: number, url: string, signal?: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  // 이미 끊긴 signal 은 abort 이벤트가 다시 오지 않는다. 받기를 시작하지 않고 바로 끝낸다(원문을 다시 읽는 사이 화면을 떠난 때)
  throwIfAborted(signal);
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (flags.originalFetchFail) return mockFail('NETWORK_ERROR', '원문을 받지 못했어요.', 0);
      return Array.from(mockOriginalBytes(contractId, flags));
    }).then((list) => Uint8Array.from(list));
  }
  return downloadBytes(expoFetch, url, signal);
}

/** 받기에 쓰는 fetch 모양(expo/fetch, 시험의 가짜) */
export type BytesFetch = (url: string, init: { signal: AbortSignal }) => Promise<{ ok: boolean; status: number; arrayBuffer: () => Promise<ArrayBuffer> }>;

/**
 * 실제 받기: signal 과 시간 제한(timeoutMs) 가운데 먼저 오는 것으로 끊고, 2xx 가 아니면 DOCUMENT_FETCH_FAILED(응답 코드).
 * 끝나면(성공, 실패 모두) 타이머와 abort 듣기를 지운다. fetchOriginalBytes 에서 떼어 시험이 가짜 fetch 로 돌린다
 */
export async function downloadBytes(fetcher: BytesFetch, url: string, signal?: AbortSignal, timeoutMs = ORIGINAL_FETCH_TIMEOUT_MS): Promise<Uint8Array<ArrayBuffer>> {
  throwIfAborted(signal);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const stop = () => controller.abort();
  signal?.addEventListener('abort', stop);
  try {
    const response = await fetcher(url, { signal: controller.signal });
    if (!response.ok) throw apiError('DOCUMENT_FETCH_FAILED', '원문을 받지 못했어요.', response.status);
    return new Uint8Array(await response.arrayBuffer());
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

export const documentKeys = {
  all: ['documents'] as const,
  /** API-DOC-01 서명 전 원문. 합의한 제안(offerId)마다 따로 두고, 화면이 없으면 바로 지운다(gcTime 0). 다시 합의한 뒤 옛 원문을 잠깐이라도 그리지 않게 */
  original: (contractId: number, offerId: number) => ['documents', 'original', contractId, offerId] as const,
  /** 원문 PDF 로 앱이 계산한 지문. 서버 지문(docHash)마다 한 번 계산한다 */
  originalHash: (contractId: number, docHash: string) => ['documents', 'originalHash', contractId, docHash] as const,
  list: (contractId: number) => ['documents', 'contract', contractId] as const,
  detail: (documentId: number) => ['documents', 'detail', documentId] as const,
};

export type UseContractDocumentsOptions = Pick<
  UseQueryOptions<DocumentList, Error, DocumentList, ReturnType<typeof documentKeys.list>>,
  'refetchInterval' | 'refetchOnMount'
>;

/**
 * API-DOC-02. 차용증 판이 바뀌면(새 차용증 서명) 상세 쪽에서 이 키를 무효로 한다.
 * 인터넷이 끊겨도 읽기를 시작해 실패 안내까지 간다(networkMode always, 아래 useDocument 도 같음).
 * options.refetchInterval: 들어옴(F5b, F6e)이 새 영수증이 목록에 생길 때까지 다시 읽는다(실시간 알림 RT-09 전). 기존 호출(인자 없음)은 그대로.
 * refetchOnMount 'always' 는 들어올 때 캐시가 새것이어도 꼭 다시 읽는다(차용증 보기 F4n 이 바뀐 새 차용증을 보게)
 */
export function useContractDocuments(contractId: number | undefined, options: UseContractDocumentsOptions = {}) {
  return useQuery({
    queryKey: documentKeys.list(contractId ?? 0),
    queryFn: () => getContractDocuments(contractId as number),
    enabled: contractId !== undefined,
    refetchInterval: options.refetchInterval,
    refetchOnMount: options.refetchOnMount,
    networkMode: 'always',
  });
}

export type UseDocumentOptions = Pick<UseQueryOptions<DocumentDetail, Error, DocumentDetail, ReturnType<typeof documentKeys.detail>>, 'refetchInterval'>;

/**
 * API-DOC-03. PDF 를 만드는 중이면 options.refetchInterval 로 다시 읽는다(실시간 알림 RT-09 DOCUMENT_READY 가 붙기 전).
 * 주소가 5분 뒤 끝나므로 캐시는 짧게 둔다
 */
export function useDocument(documentId: number | undefined, options: UseDocumentOptions = {}) {
  return useQuery({
    queryKey: documentKeys.detail(documentId ?? 0),
    queryFn: () => getDocument(documentId as number),
    enabled: documentId !== undefined,
    staleTime: 0,
    refetchInterval: options.refetchInterval,
    networkMode: 'always',
  });
}

// ─── 끝난 약속 문서 (F9c 완납, F9e 끝난 약속 상세, 탁유진 13번) ──────
// 완납 확인서, 거래 내역 증명서는 API-DOC-03 같은 주소에 content 모양만 다르다(명세 v0.6.41). 서명한 차용증은 API-DOC-01 type=SIGNED.
// 목업은 src/api/mock/fixtures/closedStory.ts(상황은 src/api/contract.ts setClosedDevState)와, 앱으로 다 갚아 완납된 갚기 이야기 약속(repayStory.ts). PDF 주소는 5분짜리라 저장하지 않는다.

/** API-DOC-03 완납 확인서(kind PAYOFF_CONFIRMATION). PDF 를 만드는 중이어도 200 으로 내용을 준다 */
export async function getPayoffDocument(documentId: number): Promise<PayoffDocumentDetail> {
  if (USE_MOCK) {
    return mockCall(() => closedStoryPayoff(documentId, mockDocumentUrl) ?? mockRepayPayoff(documentId, mockDocumentUrl) ?? mockFail('DOCUMENT_NOT_FOUND', '문서를 찾을 수 없어요.', 404));
  }
  return request<PayoffDocumentDetail>(`/documents/${encodeURIComponent(String(documentId))}`);
}

/** API-DOC-03 거래 내역 증명서(kind TRANSACTION_CERTIFICATE) */
export async function getCertificateDocument(documentId: number): Promise<CertificateDocumentDetail> {
  if (USE_MOCK) {
    return mockCall(() => closedStoryCertificate(documentId, mockDocumentUrl) ?? mockRepayCertificate(documentId, mockDocumentUrl) ?? mockFail('DOCUMENT_NOT_FOUND', '문서를 찾을 수 없어요.', 404));
  }
  return request<CertificateDocumentDetail>(`/documents/${encodeURIComponent(String(documentId))}`);
}

function mockSigned(contractId: number, version: number, flags: DevFlags): SignedDocument {
  return (
    closedStorySigned(contractId, version, mockDocumentUrl) ??
    mockStorySigned(contractId, version, mockDocumentUrl) ??
    changeStorySigned(contractId, version, mockDocumentUrl) ??
    helperSigned(contractId, version, mockDocumentUrl) ??
    concludedSigned(contractId, version, mockDocumentUrl, flags) ??
    mockFail('DOCUMENT_NOT_FOUND', '그 차용증을 찾을 수 없어요.', 404)
  );
}

/**
 * API-DOC-01 서명한 차용증 한 판(type=SIGNED, version). 대체된 예전 판도 같은 주소로 연다(F9e 「예전 차용증」).
 * downloadable 이 false 면(송금 전에 취소) 보기만 한다. 오류: DOCUMENT_NOT_FOUND(404, 없는 판이거나 체결 전),
 * DOCUMENT_INTEGRITY_FAILED(500, 보관한 PDF 가 서명한 원문과 다름. 다시 읽어도 같음), UPSTREAM_UNAVAILABLE(503).
 * 옛 이름 VERSION_NOT_FOUND 와 DOCUMENT_GENERATING(409)도 받는다. 스위치 「차용증 PDF가 원문과 다름」 → DOCUMENT_INTEGRITY_FAILED
 */
export async function getSignedDocument(contractId: number, version: number): Promise<SignedDocument> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      const doc = mockSigned(contractId, version, flags);
      if (flags.signedPdfBroken) return mockFail('DOCUMENT_INTEGRITY_FAILED', '차용증을 확인하지 못했어요.', 500);
      return withMaking(doc, flags);
    });
  }
  return request<SignedDocument>(`/contracts/${encodeURIComponent(String(contractId))}/document`, { query: { type: 'SIGNED', version } });
}

/** 끝난 약속 문서 쿼리 키. 'documents' 아래라 문서 무효화(documentKeys.all)에 같이 걸린다 */
export const closedDocumentKeys = {
  payoff: (documentId: number) => ['documents', 'payoff', documentId] as const,
  certificate: (documentId: number) => ['documents', 'certificate', documentId] as const,
  signed: (contractId: number, version: number) => ['documents', 'signed', contractId, version] as const,
};

export type UsePayoffDocumentOptions = Pick<
  UseQueryOptions<PayoffDocumentDetail, Error, PayoffDocumentDetail, ReturnType<typeof closedDocumentKeys.payoff>>,
  'refetchInterval'
>;

/** API-DOC-03 완납 확인서. 주소가 5분 뒤 끝나므로 캐시는 짧게. 만드는 중이면 options.refetchInterval 로 다시 읽는다 */
export function usePayoffDocument(documentId: number | undefined, options: UsePayoffDocumentOptions = {}) {
  return useQuery({
    queryKey: closedDocumentKeys.payoff(documentId ?? 0),
    queryFn: () => getPayoffDocument(documentId as number),
    enabled: documentId !== undefined,
    staleTime: 0,
    refetchInterval: options.refetchInterval,
    networkMode: 'always',
  });
}

export type UseCertificateDocumentOptions = Pick<
  UseQueryOptions<CertificateDocumentDetail, Error, CertificateDocumentDetail, ReturnType<typeof closedDocumentKeys.certificate>>,
  'refetchInterval'
>;

/** API-DOC-03 거래 내역 증명서. usePayoffDocument 와 같다 */
export function useCertificateDocument(documentId: number | undefined, options: UseCertificateDocumentOptions = {}) {
  return useQuery({
    queryKey: closedDocumentKeys.certificate(documentId ?? 0),
    queryFn: () => getCertificateDocument(documentId as number),
    enabled: documentId !== undefined,
    staleTime: 0,
    refetchInterval: options.refetchInterval,
    networkMode: 'always',
  });
}

// ─── 차용증 보기 (F4n, 4.4.10) ──────────────────────────

/** 차용증 보기의 쿼리 키. 끝난 약속(closedDocumentKeys.signed)과 값 모양이 달라 따로 둔다(만드는 중 409 는 null) */
export const signedPaperKeys = {
  detail: (contractId: number, version: number) => ['documents', 'paper', contractId, version] as const,
  pdf: (contractId: number, version: number) => ['documents', 'paperPdf', contractId, version] as const,
};

/**
 * 서명한 차용증 PDF 바이트를 받는다. fetchOriginalBytes 와 같은 규칙(로그인 토큰을 싣지 않음, 30초, signal).
 * 목업은 주소를 열지 않고 목업 PDF 를 준다. 스위치 「차용증 PDF 받기 실패」, 「차용증 PDF 주소 만료」(첫 받기만 403)
 */
export async function fetchSignedBytes(contractId: number, version: number, url: string, signal?: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  throwIfAborted(signal);
  if (USE_MOCK) {
    const list = await mockCall((flags) => {
      throwIfAborted(signal); // 끊긴 받기가 「첫 받기만 403」을 쓰지 않게
      if (flags.signedPdfFail) return mockFail('NETWORK_ERROR', 'PDF를 받지 못했어요.', 0);
      if (takeExpired(flags)) return mockFail('DOCUMENT_FETCH_FAILED', 'PDF를 받지 못했어요.', 403);
      return Array.from(mockSignedPdf(mockSigned(contractId, version, flags)));
    });
    throwIfAborted(signal);
    return Uint8Array.from(list);
  }
  return downloadBytes(expoFetch, url, signal);
}
