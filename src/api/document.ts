// 문서(document) API, 주인 진성민(docs/structure.md 7-1), 4.5.1 약속 상세와 영수증에서 탁유진이 먼저 만듦
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6.41 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-DOC-02 GET /contracts/{contractId}/documents   약속의 문서 목록(차용증 판들, 영수증) + 서명 기록
//   API-DOC-03 GET /documents/{documentId}             문서 하나(내용 + PDF 주소). PDF 를 만드는 중이어도 200
// PDF 주소는 5분짜리라 저장하지 않고, 누를 때 지난 주소면 다시 읽는다(src/features/repay/shared/hooks/useReceiptPdf.ts).

import { type UseQueryOptions, useQuery } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { mockCall, mockFail } from '@/api/mock';
import { isStoryContract } from '@/api/mock/fixtures/contract';
import { documentLists, mockDocumentUrl, receiptContracts, receiptDocuments } from '@/api/mock/fixtures/document';
import { mockDocumentsWithRepays, mockRepayReceipt, mockRepayReceiptContracts } from '@/api/mock/fixtures/repayStory';
import type { DevFlags } from '@/store/devState';
import type { DocumentDetail, DocumentList } from '@/types';

/** 목업 PDF 주소 유효 시간(명세 presigned 5분) */
const MOCK_URL_TTL_MS = 5 * 60_000;

function mockNotParty(contractIds: readonly number[], flags: DevFlags): boolean {
  return flags.notParty && contractIds.some(isStoryContract);
}

/** API-DOC-02 약속의 문서 목록 */
export async function getContractDocuments(contractId: number): Promise<DocumentList> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (mockNotParty([contractId], flags)) return mockFail('NOT_PARTY', '약속을 맺은 두 사람만 볼 수 있어요.', 403);
      // 갚기 이야기 약속의 문서와 이번 세션에 앱으로 갚아 생긴 영수증을 더한다(src/api/mock/fixtures/repayStory.ts)
      return mockDocumentsWithRepays(contractId, documentLists[contractId]) ?? mockFail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
    });
  }
  return request<DocumentList>(`/contracts/${encodeURIComponent(String(contractId))}/documents`);
}

/**
 * API-DOC-03 문서 하나. 목업은 영수증만 있다(완납 확인서, 거래 내역 증명서는 F9c, F9e 를 만들 때 더한다).
 * 스위치: 「영수증 PDF 만드는 중」 → GENERATING, 「영수증 PDF 실패」 → FAILED. 둘 다 url 은 null
 */
export async function getDocument(documentId: number): Promise<DocumentDetail> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      const found = receiptDocuments[documentId] ?? mockRepayReceipt(documentId);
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

export const documentKeys = {
  all: ['documents'] as const,
  list: (contractId: number) => ['documents', 'contract', contractId] as const,
  detail: (documentId: number) => ['documents', 'detail', documentId] as const,
};

export type UseContractDocumentsOptions = Pick<
  UseQueryOptions<DocumentList, Error, DocumentList, ReturnType<typeof documentKeys.list>>,
  'refetchInterval'
>;

/**
 * API-DOC-02. 차용증 판이 바뀌면(새 차용증 서명) 상세 쪽에서 이 키를 무효로 한다.
 * 인터넷이 끊겨도 읽기를 시작해 실패 안내까지 간다(networkMode always, 아래 useDocument 도 같음).
 * options.refetchInterval: 들어옴(F5b, F6e)이 새 영수증이 목록에 생길 때까지 다시 읽는다(실시간 알림 RT-09 전). 기존 호출(인자 없음)은 그대로
 */
export function useContractDocuments(contractId: number | undefined, options: UseContractDocumentsOptions = {}) {
  return useQuery({
    queryKey: documentKeys.list(contractId ?? 0),
    queryFn: () => getContractDocuments(contractId as number),
    enabled: contractId !== undefined,
    refetchInterval: options.refetchInterval,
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
