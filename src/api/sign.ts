// 서명(F4) API, 주인 진성민. 화면은 이 함수(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.59 「API 목록」, 「API 상세」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-CTR-20  POST /contracts/{contractId}/safety-check   서명 전 안전 확인(F4a, F4h s1)
//   API-CTR-19  POST /contracts/{contractId}/end            서명 전 그만두기 QUIT(F4a a2, F4c, F4h a2). 함수는 negotiate.ts endNegotiation
//   API-CTR-21  POST /contracts/{contractId}/reopen         합의를 풀고 다시 협상(F4c a3, F4h a4). 차례는 누른 사람
//   API-CTR-22  POST /contracts/{contractId}/sign           서명 저장(F4c s5, F4h s4, multipart: 손서명 그림, 필수 확인 2개, 지문, 포트원 인증 ID)
// 넷 다 되돌릴 수 없다. 결과를 모르면 다시 보내지 않고 상세(API-CTR-02)부터 다시 읽는다. 그래서 요청이 끝나면(성공, 실패 모두) 상세를 다시 읽고,
// 못 읽었으면 표시(signKeys.unread)를 남긴다. 요청 중인지와 이 표시는 화면이 아니라 쿼리 저장소에 있어, 화면을 나갔다 와도 버튼이 잠겨 있다.
// 안전 확인과 다시 협상은 어느 합의안에 대한 것인지(offerId)를 싣는다. 늦게 처리된 요청이 그사이 새로 맺은 합의에 적용되지 않게 서버가
// 지금 합의안과 다르면 VERSION_CONFLICT 로 거절한다(v0.6.59). 번호는 사용자가 보고 답한 화면이 넘긴 값 그대로 보낸다. 여기서 새로 읽은 값으로 바꾸지 않는다.
// 보낸 뒤 로그아웃이나 다른 계정 로그인이 있었으면(세션 차례 번호가 다름) 늦게 온 응답을 버린다. 안전 확인에서 멈춘 것이 다음 사람에게 보이면 안 된다(F-CTR-15).

import { hashKey, type QueryClient, skipToken, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetch as expoFetch } from 'expo/fetch';

import { API_BASE_URL, apiError, isApiError, request, USE_MOCK } from '@/api/client';
import { unreadSince } from '@/api/connectRefresh';
import { contractKeys } from '@/api/contract';
import { mockCall } from '@/api/mock';
import { mockMyParty } from '@/api/mock/fixtures/original';
import * as store from '@/api/mock/fixtures/sign';
import { isBatchPaperContract, mockSignBatchPaper } from '@/api/mock/fixtures/batchPaper';
import { mockSignChangePaper, RECEIVED_CONTRACT_ID } from '@/api/mock/fixtures/bundleReceived';
import { isChangeStory, mockStorySign } from '@/api/mock/fixtures/changeStory';
import { isHelperPaper, mockHelperSign } from '@/api/mock/fixtures/helperPaper';
import { endNegotiation, negotiateKeys } from '@/api/negotiate';
import { useMe } from '@/api/user';
import type { SavedPaper } from '@/domain/changeSigned';
import { buildMultipart } from '@/lib/multipart';
import { INSECURE_API_BASE, isSecureApiBase } from '@/lib/secureTransport';
import type { Sealed } from '@/lib/sealOnce';
import { sessionGeneration } from '@/lib/session';
import type { Contract, PartyRole, ReopenRequest, ReopenResult, SafetyAnswer, SafetyCheckRequest, SafetyCheckResult, SignRequest, SignResult } from '@/types';

/** API-CTR-20 안전 확인. SAFETY_ALREADY_ANSWERED(409), INVALID_STATE(409), VERSION_CONFLICT(409, 합의안이 바뀜) */
export async function submitSafetyCheck(contractId: number, body: SafetyCheckRequest): Promise<SafetyCheckResult> {
  if (USE_MOCK) return mockCall((flags) => store.safetyCheck(contractId, body, flags));
  return request<SafetyCheckResult>(`/contracts/${encodeURIComponent(String(contractId))}/safety-check`, { method: 'POST', body });
}

/** API-CTR-21 다시 협상. INVALID_STATE(409, 서명 단계가 아님), VERSION_CONFLICT(409, 합의안이 바뀜) */
export async function reopenSigning(contractId: number, body: ReopenRequest): Promise<ReopenResult> {
  if (USE_MOCK) return mockCall((flags) => store.reopen(contractId, body, flags));
  return request<ReopenResult>(`/contracts/${encodeURIComponent(String(contractId))}/reopen`, { method: 'POST', body });
}

/**
 * 서명 응답을 기다리는 시간 20초(team-hub 업무 「[앱] F4c, F4h 서명 저장 실패 알림창 추가」, 이우진 12.22). 둘째 서명은 서버가 차용증 PDF 를
 * 만든 뒤 답하므로(API-CTR-22, v0.6.51) 기본 10초보다 길다. 넘으면 결과를 모르는 것으로 보고 저절로 다시 보내지 않는다
 */
export const SIGN_TIMEOUT_MS = 20_000;

/**
 * API-CTR-22 multipart 칸. 글 칸은 문자열, consents 는 JSON 글.
 * 처음 차용증(version 1)만 손서명 그림과 필수 확인을 싣는다. 변경 새 차용증(version 2 이상, 7번)은 version, docHash, identityVerificationId 만(API 상세)
 */
export function signRequestBody(input: SignRequest): { data: Uint8Array; contentType: string } {
  const first = input.version === 1;
  return buildMultipart([
    { name: 'version', value: String(input.version) },
    ...(first ? [{ name: 'signImage', fileName: 'sign.png', contentType: 'image/png', data: input.signImage }] : []),
    { name: 'docHash', value: input.docHash },
    ...(first ? [{ name: 'consents', value: JSON.stringify({ readAll: input.consents.readAll, eSignAgree: input.consents.eSignAgree }) }] : []),
    { name: 'identityVerificationId', value: input.identityVerificationId },
  ]);
}

/**
 * API-CTR-22 서명. INVALID_STATE(안전 확인 전, 이미 서명함, 상대가 먼저 서명할 차례도), HASH_MISMATCH, REQUEST_IN_PROGRESS(409),
 * CONSENT_REQUIRED(422), IDENTITY_MISMATCH(403), UPSTREAM_UNAVAILABLE(503, 저장 안 함, 같은 인증 ID 로 다시 보낼 수 있음).
 * 멱등 키가 없다. 두 번 저장되지 않는 것은 서버가 이미 서명한 것을 INVALID_STATE 로 거절하는 것과 「인증 한 건은 서명 한 번」 규칙이 막는다
 */
export async function submitSignature(contractId: number, input: SignRequest): Promise<SignResult> {
  if (USE_MOCK) {
    // 갚는 중 변경의 새 차용증(7a, 7b, 도우미가 보낸 1071)과 묶음 조정의 새 차용증(7m)은 그 목업이 맡는다. 실제와 같이 세 칸만 넘긴다
    if (isChangeStory(contractId)) {
      const { version, docHash, identityVerificationId } = input;
      return mockCall((flags) => mockStorySign(contractId, { version, docHash, identityVerificationId }, flags));
    }
    // 빌린 사람이 보낸 묶음의 새 차용증(27번). 같은 1071 이라도 하나만 보낸 요청은 아래 도우미 목업이 맡는다
    if (isBatchPaperContract(contractId)) {
      const { version, docHash, identityVerificationId } = input;
      return mockCall((flags) => mockSignBatchPaper(contractId, { version, docHash, identityVerificationId }, flags));
    }
    if (isHelperPaper(contractId)) {
      const { version, docHash, identityVerificationId } = input;
      return mockCall((flags) => mockHelperSign(contractId, { version, docHash, identityVerificationId }, flags));
    }
    if (contractId === RECEIVED_CONTRACT_ID) {
      const { version, docHash, identityVerificationId } = input;
      return mockCall((flags) => mockSignChangePaper(contractId, { version, docHash, identityVerificationId }, flags));
    }
    return mockCall((flags) =>
      store.sign(
        contractId,
        {
          version: input.version,
          signImageBytes: input.signImage.length,
          docHash: input.docHash,
          consents: input.consents,
          identityVerificationId: input.identityVerificationId,
        },
        flags,
      ),
    );
  }
  // 손서명 그림, 포트원 인증 ID, 로그인 토큰이 실리므로 PIN 과 같은 https 문을 지난다(PR #79 코드래빗, lib/secureTransport.ts).
  // 주소가 http 면 요청을 만들기 전에 멈춘다(보내지 않았으니 서명은 저장되지 않음). 개발 판(__DEV__)만 내 컴퓨터, 같은 공유기 주소의 http 를 허용한다
  if (!isSecureApiBase(API_BASE_URL, __DEV__)) throw apiError(INSECURE_API_BASE, '서명은 https 주소로만 보낼 수 있어요. EXPO_PUBLIC_API_BASE_URL 을 확인해 주세요.');
  return request<SignResult>(`/contracts/${encodeURIComponent(String(contractId))}/sign`, {
    method: 'POST',
    rawBody: signRequestBody(input),
    fetcher: expoFetch as unknown as NonNullable<Parameters<typeof request>[1]>['fetcher'],
    timeoutMs: SIGN_TIMEOUT_MS,
  });
}

export const signKeys = {
  all: ['sign'] as const,
  /** 서명 단계에서 보내는 요청(안전 확인, 그만두기, 다시 협상)의 mutationKey */
  request: (contractId: number) => ['sign', 'request', contractId] as const,
  /** 요청 뒤 상세를 다시 읽지 못했으면 그때 남은 상세를 받은 시각, 읽었으면 null */
  unread: (contractId: number) => ['sign', 'unread', contractId] as const,
  /** 갚는 중 새 차용증의 서명이 저장된 것을 이 기기가 안 판(domain/changeSigned SavedPaper). 상세가 늦게 따라와도 또 보내지 않는다 */
  saved: (contractId: number) => ['sign', 'saved', contractId] as const,
  /** STOPPED 응답. 상세에는 도움받을 곳이 없어 F4b, F4m 이 이 값을 쓴다 */
  stopped: (contractId: number) => ['sign', 'stopped', contractId] as const,
  /** 이 기기에서 다시 협상(API-CTR-21)을 보낸 합의안의 제안 번호. 합의를 누가 풀었는지 SignRoute 가 이것으로 가린다 */
  reopenSent: (contractId: number) => ['sign', 'reopenSent', contractId] as const,
};

type SignMutationOptions<TVariables, TResult> = {
  /** 성공 응답을 받은 바로 그때 */
  onResult?: (result: TResult) => void;
  /** 실패하고 상세를 다시 읽은(또는 읽지 못한) 뒤. mutate 의 콜백과 달리 그사이 화면이 바뀌어 사라져도 불린다 */
  onFailed?: (error: unknown, variables: TVariables) => void;
};

function useSignMutation<TVariables, TResult>(
  contractId: number,
  mutationFn: (variables: TVariables) => Promise<TResult>,
  { onResult, onFailed }: SignMutationOptions<TVariables, TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: signKeys.request(contractId),
    mutationFn,
    networkMode: 'always',
    onMutate: () => ({ generation: sessionGeneration() }),
    onSuccess: (result, _variables, sent) => {
      if (sent.generation === sessionGeneration()) onResult?.(result);
    },
    onSettled: async (_data, error, variables, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      const settledAt = Date.now();
      await refreshDetailAfterSign(queryClient, contractId);
      if (sent.generation !== sessionGeneration()) return;
      queryClient.setQueryData<number | null>(signKeys.unread(contractId), unreadSince(queryClient, contractKeys.detail(contractId), settledAt));
      if (error) onFailed?.(error, variables);
    },
  });
}

/**
 * 상세, 목록, 협상 기록을 다시 읽되 이 약속의 상세만 기다린다. 화면 아래에 떠 있는 홈 목록이 늦어도 잠금과 안내가 늦지 않게.
 * 변경 요청의 답(src/api/change.ts useChangeAnswer)도 같이 쓴다. 목록을 무효화할 때 상세는 뺀다. 겹쳐 무효화하면 먼저 시작한 상세 읽기를 취소하고 다시 불러 요청이 한 번 더 나간다
 */
export async function refreshDetailAfterSign(queryClient: QueryClient, contractId: number): Promise<void> {
  const detailKey = contractKeys.detail(contractId);
  const detailHash = hashKey(detailKey);
  // 받아 둔 값이 없는 조회는 하던 요청을 그대로 기다리므로 먼저 멈춘다(connectRefresh.ts refreshAfterConnectChange 와 같음)
  await Promise.all([contractKeys.all, negotiateKeys.all].map((queryKey) => queryClient.cancelQueries({ queryKey })));
  void queryClient.invalidateQueries({ queryKey: contractKeys.all, predicate: (query) => query.queryHash !== detailHash });
  void queryClient.invalidateQueries({ queryKey: negotiateKeys.all });
  await queryClient.invalidateQueries({ queryKey: detailKey, exact: true });
}

/** answers 는 sealOnce(답)으로 감싸 요청 기록(variables)에 남지 않게 한다. 처음 맺는 약속이 아니면 null */
export type SafetyCheckInput = {
  /** 답한 합의안(화면에 보이던 latestOffer) */
  offerId: number;
  answers: Sealed<SafetyAnswer[] | null>;
  /** a1 「멈추기」로 보냄. 실패했을 때 안내를 고른다 */
  stopping: boolean;
};

/** F4a 「서명하기」, a1 「멈추기」 */
export function useSafetyCheck(contractId: number, onFailed: (error: unknown, input: SafetyCheckInput) => void) {
  const queryClient = useQueryClient();
  return useSignMutation(
    contractId,
    (input: SafetyCheckInput) => {
      const answers = input.answers();
      return submitSafetyCheck(contractId, answers ? { offerId: input.offerId, answers } : { offerId: input.offerId });
    },
    {
      onResult: (result) => {
        if (result.result === 'STOPPED') queryClient.setQueryData<SafetyCheckResult>(signKeys.stopped(contractId), result);
      },
      onFailed,
    },
  );
}

/** F4a a2 「약속 취소」: 서명 전 그만두기. version 은 REJECTED 에만 싣는다 */
export const useQuitSigning = (contractId: number, onFailed: (error: unknown) => void) =>
  useSignMutation(contractId, (_input: void) => endNegotiation(contractId, { reason: 'QUIT' }), { onFailed });

/**
 * F4c a3 「고쳐서 다시 보내기」: 합의를 풀고 다시 협상(API-CTR-21). 다음 화면(협상)은 다시 읽은 상세로 SignRoute 가 넘긴다.
 * offerId = 푸는 합의안(상세의 latestOffer). 보내기 전에 signKeys.reopenSent 에 남겨, 응답을 못 받아도 내가 푼 것으로 본다.
 * INVALID_STATE(이미 서명 단계가 아님), VERSION_CONFLICT(합의안이 바뀜)면 내 요청이 푼 것이 아니라 지운다.
 * 다른 실패(연결 끊김, 시간 초과)라도 다시 읽은 상세가 아직 그 합의안의 서명 단계면 요청이 닿지 않은 것이라 지운다.
 * 남겨 두면 그 뒤 상대가 같은 합의를 풀었을 때 「합의를 풀었어요」 없이 넘어간다. 상세를 다시 읽지 못했으면 모르니 남긴다
 */
export function useReopenSigning(contractId: number, onFailed: (error: unknown) => void) {
  const queryClient = useQueryClient();
  return useSignMutation(
    contractId,
    async (offerId: number) => {
      queryClient.setQueryData<number>(signKeys.reopenSent(contractId), offerId);
      try {
        return await reopenSigning(contractId, { offerId });
      } catch (error) {
        if (isApiError(error) && (error.code === 'INVALID_STATE' || error.code === 'VERSION_CONFLICT')) queryClient.removeQueries({ queryKey: signKeys.reopenSent(contractId), exact: true });
        throw error;
      }
    },
    {
      onFailed: (error, offerId) => {
        if (reopenDidNotLand(queryClient, contractId, offerId)) queryClient.removeQueries({ queryKey: signKeys.reopenSent(contractId), exact: true });
        onFailed(error);
      },
    },
  );
}

/**
 * F4c s5 「본인 확인하기」 뒤 서명 저장(API-CTR-22). 다음 화면(상대 서명 기다림 s3, 체결 s4)은 다시 읽은 상세로 SignRoute 가 고른다.
 * input 은 sealOnce 로 감싸 손서명 그림과 인증 ID 가 요청 기록(variables)에 남지 않게 한다.
 * 실패는 onFailed 가 상세를 다시 읽은 뒤 나눈다(src/features/sign/shared/hooks/useSignSubmit.ts)
 */
export function useSubmitSignature(contractId: number, onFailed: (error: unknown) => void) {
  return useSignMutation(contractId, (input: Sealed<SignRequest>) => submitSignature(contractId, input()), {
    onFailed: (error) => onFailed(error),
  });
}

/** 실패한 다시 협상이 서버에 닿지 않았는지: 요청 뒤 새로 읽은 상세가 아직 그 합의안의 서명 단계 */
function reopenDidNotLand(queryClient: QueryClient, contractId: number, offerId: number): boolean {
  if (queryClient.getQueryData<number | null>(signKeys.unread(contractId)) != null) return false;
  const fresh = queryClient.getQueryData<Contract>(contractKeys.detail(contractId));
  return fresh?.status === 'SIGNING' && fresh.latestOffer?.offerId === offerId;
}

/** 이 기기에서 다시 협상을 보낸 합의안의 제안 번호. 없으면 undefined */
export function useReopenSent(contractId: number): number | undefined {
  return useQuery<number>({ queryKey: signKeys.reopenSent(contractId), queryFn: skipToken, staleTime: Infinity }).data;
}

/** 이 약속의 서명 단계 요청이 도는 중인지(끝나고 상세를 다시 읽을 때까지). 보낸 화면을 나갔다 다시 열어도 참 */
export function useSignSending(contractId: number): boolean {
  return useIsMutating({ mutationKey: signKeys.request(contractId) }) > 0;
}

/** 요청 뒤 다시 읽지 못한 상세가 아직 그대로인지. 새 상세를 받으면(updatedAt 이 커지면) 풀린다 */
export function useSignUnread(contractId: number, updatedAt: number): boolean {
  const { data } = useQuery<number | null>({ queryKey: signKeys.unread(contractId), queryFn: skipToken });
  return data != null && updatedAt <= data;
}

/** 이 기기가 서명이 저장된 것을 안 갚는 중 새 차용증의 판. 없으면 undefined */
export function useSavedPaper(contractId: number): SavedPaper | undefined {
  return useQuery<SavedPaper>({ queryKey: signKeys.saved(contractId), queryFn: skipToken, staleTime: Infinity }).data;
}

/**
 * 서명 줄에 적는 내 이름. 내 정보(API-USR-19)에서 읽고, 아직 없으면 「나」.
 * 목업의 내 정보는 늘 박도윤이라, 빌리는 사람 쪽 약속(상대가 박도윤)에서는 목업 원문과 같은 이하린으로 둔다
 */
export function useMyName(myRole: PartyRole): string {
  const me = useMe();
  if (USE_MOCK && myRole === 'BORROWER') return mockMyParty(myRole).name;
  return me.data?.name ?? '나';
}

/** 이 기기에서 받은 STOPPED 응답. 없으면 undefined */
export function useStoppedResult(contractId: number): SafetyCheckResult | undefined {
  return useQuery<SafetyCheckResult>({ queryKey: signKeys.stopped(contractId), queryFn: skipToken, staleTime: Infinity }).data;
}
