// 계좌 등록(trade) API, 주인 탁유진. 명세 v0.6.35(12-18) API-TR-11, 12
// 경로 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-TR-11 POST /openbanking/registrations   계좌 등록 시작. F10b 「주계좌 바꾸기」(CHANGE), F1c 가입(SIGNUP, 등록된 계좌가 없을 때)
//   API-TR-12 GET  /openbanking/callback        테스트베드에서 금융결제원이 돌려보내는 주소(서버가 받고 baroborrow://openbanking/result?result=SUCCESS|FAILED 로 302). 앱은 부르지 않는다
// 앱 순서(명세): F10b 는 API-TR-11(CHANGE) → API-USR-06(CHANGE) → API-USR-07. 등록이 끝나야 새 계좌가 후보에 생긴다.
//   F1c 는 API-USR-06(SIGNUP)을 먼저 읽고, 0개일 때만 API-TR-11(SIGNUP) → API-USR-06(SIGNUP). 가입 완료(API-USR-08)는 F1d(12.28, 4.2.2).
// 응답의 authorizeUrl 이 없으면(MOCK) 바로 후보로 가고, 있으면(TESTBED) 시스템 브라우저(openAuthSessionAsync)로 연 뒤 딥링크 결과를 받아 후보로 간다.
// TESTBED 면 registered=false 이고, MOCK 이면 registered=true 다(TESTBED 에 true 는 오지 않음, 백엔드 답 12-18).
// 같은 purpose 로 몇 번 불러도 결과가 같다(서버 MOCK 구현 약속). 그래도 화면은 버튼을 잠가 한 번만 보낸다.

import { useMutation } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { mockCurrentLoginId } from '@/api/mock/fixtures/auth';
import { mockRegisterAccount } from '@/api/mock/fixtures/user';
import type { AccountRegistrationRequest, AccountRegistrationResponse } from '@/types';

/** API-TR-11 계좌 등록 시작. 업무 오류는 UPSTREAM_UNAVAILABLE(503) 하나, 나머지는 공통 규칙(domain/me.ts registerFailure) */
export async function registerAccount(body: AccountRegistrationRequest): Promise<AccountRegistrationResponse> {
  // 목업은 보낸 때 로그인한 계정을 적어 두고 그 계정에만 등록을 남긴다(기다리는 사이 다른 계정으로 바뀌어도, PR #39 코드레빗)
  if (USE_MOCK) {
    const sentBy = mockCurrentLoginId();
    return mockCall((flags) => mockRegisterAccount(flags, body, sentBy));
  }
  return request<AccountRegistrationResponse>('/openbanking/registrations', { method: 'POST', body });
}

/** 계좌 등록 시작. 인터넷이 끊겨도 요청을 시작해 10초 제한과 오류 안내를 거치게 한다(networkMode always, 주계좌 바꾸기와 같음) */
export function useRegisterAccount() {
  return useMutation({ mutationFn: registerAccount, networkMode: 'always' });
}
