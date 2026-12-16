// 연결(F2) 요청 실패 안내, 주인 진성민
// 화면 그대로 두고 토스트만 띄운다(점검 2절 「NETWORK_ERROR, TIMEOUT, INTERNAL_ERROR, UPSTREAM_UNAVAILABLE」).
// INVALID_STATE 는 훅(src/api/connect.ts)이 상세를 다시 읽어 화면이 구역을 다시 고르므로 안내 글만 띄운다.

import { isApiError } from '@/api/client';
import { toast } from '@/ui/toast';

export const CONNECT_RETRY_MESSAGE = '연결이 불안정해요. 다시 해 주세요';

/** 서버가 준 안내(message)가 있으면 그 글, 없으면 「연결이 불안정해요. 다시 해 주세요」 */
export function toastConnectError(error: unknown): void {
  const message = isApiError(error) && error.message ? error.message : CONNECT_RETRY_MESSAGE;
  toast(message);
}

export function errorCode(error: unknown): string | undefined {
  return isApiError(error) ? error.code : undefined;
}

/** ONBOARDING_INCOMPLETE(403)의 남은 가입 단계(details.nextStep). 없으면 ACCOUNT 로 본다(명세 v0.6.22 는 ACCOUNT 하나) */
export function onboardingStep(error: unknown): string {
  const step = isApiError(error) ? error.details?.nextStep : undefined;
  return typeof step === 'string' ? step : 'ACCOUNT';
}
