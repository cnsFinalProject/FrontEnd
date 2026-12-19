// 포트원 본인인증 창 열기, 웹(PC, 모바일 웹) 쪽, 주인 탁유진
// PC 는 화면 위 창(팝업이나 iframe)으로 열고, 결과가 프로미스로 온다.
// 모바일 웹은 PASS 같은 인증 앱으로 갔다가 redirectUrl(지금 화면 주소)로 돌아온다. 이때 이 프로미스는 끝나지 않고
// 돌아온 화면이 주소의 결과를 읽는다(identityReturn.ts, useIdentityReturn.ts).
// 상점 ID 와 채널 키는 공개 값이라 EXPO_PUBLIC_ 로 둔다. 포트원 API Secret 은 서버에만 둔다(앱에 넣지 않음).

import * as PortOne from '@portone/browser-sdk/v2';

import { apiError } from '@/api/client';

import type { PortOneResult } from './identityReturn';

const STORE_ID = process.env.EXPO_PUBLIC_PORTONE_STORE_ID ?? '';
const CHANNEL_KEY = process.env.EXPO_PUBLIC_PORTONE_CHANNEL_KEY ?? '';

/** 돌아올 곳: 지금 화면 주소. 앞서 붙은 결과 값(쿼리)과 # 은 뺀다 */
function currentPageUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

/** 포트원 창을 연다. 창이 끝나면 결과, 모바일 웹처럼 인증 앱으로 떠나면 null */
export async function openPortOneIdentity(identityVerificationId: string): Promise<PortOneResult | null> {
  if (!STORE_ID || !CHANNEL_KEY) throw apiError('IDENTITY_NOT_READY', '본인인증 설정이 아직 없어요.', 0);
  let response: Awaited<ReturnType<typeof PortOne.requestIdentityVerification>>;
  try {
    response = await PortOne.requestIdentityVerification({
      storeId: STORE_ID,
      channelKey: CHANNEL_KEY,
      identityVerificationId,
      redirectUrl: currentPageUrl(),
    });
  } catch {
    // 창을 열기 전에 난 오류(설정, 연결). 포트원 오류 글은 보이지 않는다
    throw apiError('IDENTITY_WINDOW_FAILED', '본인인증 창을 열지 못했어요. 다시 해 주세요.', 0);
  }
  if (!response) return null;
  return { identityVerificationId: response.identityVerificationId, failed: Boolean(response.code) };
}
