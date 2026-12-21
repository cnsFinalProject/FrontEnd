// PIN API, 주인 탁유진 (12.19 F1i, F1j, F10g)
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6.41(12-19). 앞의 /api/v1 은 client.ts 가 붙인다. 백엔드에는 아직 없다(src/api/MISSING.md).
//   API-USR-09 POST  /me/pin/approvals  PIN 승인. 맞으면 1회용 승인 토큰(용도와 대상에 묶임). F1i, F10g s1
//   API-USR-10 POST  /me/pin/reset      PIN 다시 정하기(API-USR-16 RESET_PIN 확인 토큰, 그 본인인증은 src/api/auth.ts verifyIdentity). F1j
//   API-USR-23 PATCH /me/pin            PIN 바꾸기(CHANGE_PIN 승인 토큰). F10g
// PIN 이 든 요청은 https 로만 보낸다(가입 완료 API-USR-08 과 같음, src/lib/secureTransport).
// 훅에는 본문 대신 sealOnce(본문)을 넘긴다. 요청 함수가 꺼내면 감싼 함수가 본문을 놓아, 요청 기록(variables)에 PIN 이 남지 않는다
// (요청 중에 화면이 가려져도, PR #52 코드레빗). 훅은 gcTime 0 이고 화면은 끝나면 reset() 도 부른다.
// 목업은 요청을 보낸 때의 로그인 계정으로 처리한다(300ms 기다리는 사이 계정이 바뀌어도, PR #52 코드레빗).
// PIN 과 토큰은 로그, 주소, 저장소에 넣지 않는다.

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { verifyIdentity } from '@/api/auth';
import { API_BASE_URL, request, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { mockCurrentLoginId } from '@/api/mock/fixtures/auth';
import { mockApprovePin, mockChangePin, mockResetPin } from '@/api/mock/fixtures/pin';
import { mockBirthDateOf } from '@/api/mock/fixtures/user';
import { userKeys } from '@/api/user';
import type { Sealed } from '@/lib/sealOnce';
import { sendToSecureBase } from '@/lib/secureTransport';
import type { PinApprovalRequest, PinApprovalResponse, PinChangeRequest, PinResetRequest } from '@/types';

/**
 * API-USR-09 PIN 승인. 받은 승인 토큰은 그 용도(purpose)와 대상(targetId)의 다음 요청 한 번에만 쓴다(만료는 expiresAt).
 * PIN_MISMATCH(422, details.remainingAttempts), PIN_LOCKED(423, 5번 틀림), PIN_NOT_SET(403)
 */
export async function approvePin(body: PinApprovalRequest): Promise<PinApprovalResponse> {
  if (USE_MOCK) {
    const owner = mockCurrentLoginId();
    return mockCall((flags) => mockApprovePin(flags, body, undefined, owner));
  }
  return sendToSecureBase(API_BASE_URL, __DEV__, () => request<PinApprovalResponse>('/me/pin/approvals', { method: 'POST', body }));
}

/**
 * API-USR-10 PIN 다시 정하기. 204. 틀린 횟수가 0 이 되고 남아 있던 승인 토큰은 모두 버려진다.
 * VERIFICATION_TOKEN_INVALID(확인 토큰 끝남), PIN_POLICY, PIN_CONFIRM_MISMATCH, PIN_SAME_AS_BEFORE,
 * 목업은 가입 대기 계정이면 PIN_NOT_SET(403, 명세 오류 코드 표의 코드, API-USR-10 에 적혀 있지는 않음, MISSING.md)
 */
export async function resetPin(body: PinResetRequest): Promise<void> {
  if (USE_MOCK) {
    // 계정과 생년월일은 보낸 때 것으로(기다리는 사이 계정이 바뀌어도 보낸 계정으로 본다, PR #52 코드레빗)
    const owner = mockCurrentLoginId();
    const birthDate = mockBirthDateOf(owner);
    return mockCall((flags) => mockResetPin(flags, body, birthDate, undefined, owner));
  }
  await sendToSecureBase(API_BASE_URL, __DEV__, () => request<void>('/me/pin/reset', { method: 'POST', body }));
}

/**
 * API-USR-23 PIN 바꾸기. 204. 남아 있던 다른 승인 토큰은 모두 버려진다.
 * PIN_APPROVAL_INVALID(403, 승인 토큰 끝남), PIN_POLICY, PIN_CONFIRM_MISMATCH, PIN_SAME_AS_BEFORE
 */
export async function changePin(body: PinChangeRequest): Promise<void> {
  if (USE_MOCK) {
    const owner = mockCurrentLoginId();
    const birthDate = mockBirthDateOf(owner);
    return mockCall(() => mockChangePin(body, birthDate, undefined, owner));
  }
  await sendToSecureBase(API_BASE_URL, __DEV__, () => request<void>('/me/pin', { method: 'PATCH', body }));
}

/**
 * PIN 승인 훅(F1i, F10g s1). mutate 에 sealOnce(본문)을 넘긴다. 맞든 틀리든 끝나면 내 정보(틀린 횟수, 잠김)를 다시 읽되 기다리지 않는다.
 * 인터넷이 끊겨도 요청을 시작해 오류 안내를 거치게 always
 */
export function useApprovePin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (take: Sealed<PinApprovalRequest>) => approvePin(take()),
    networkMode: 'always',
    gcTime: 0,
    // 다시 읽기를 기다리지 않는다: 돌려주면 내 정보 응답이 늦을 때 승인 결과도 그만큼 늦게 화면에 온다(PR #52 리뷰)
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.me });
    },
  });
}

/**
 * F1j s1 본인인증: 포트원 창을 마친 본인인증 ID 로 RESET_PIN 확인 토큰(5분, 한 번)을 받는다(API-USR-16, 회원 로그인).
 * 토큰은 화면 메모리에만 두고 API-USR-10 한 번에 쓴다
 */
export function useVerifyResetPin() {
  return useMutation({
    mutationFn: (identityVerificationId: string) => verifyIdentity({ identityVerificationId, purpose: 'RESET_PIN' }),
    networkMode: 'always',
    gcTime: 0,
  });
}

/** PIN 다시 정하기 훅(F1j). mutate 에 sealOnce(본문). 되면 내 정보(잠김 풀림)를 다시 읽는다 */
export function useResetPin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (take: Sealed<PinResetRequest>) => resetPin(take()),
    networkMode: 'always',
    gcTime: 0,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.me });
    },
  });
}

/** PIN 바꾸기 훅(F10g). mutate 에 sealOnce(본문) */
export function useChangePin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (take: Sealed<PinChangeRequest>) => changePin(take()),
    networkMode: 'always',
    gcTime: 0,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.me });
    },
  });
}
