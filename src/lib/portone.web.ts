// 포트원 본인인증 창 열기, 웹(PC, 모바일 웹) 쪽, 주인 탁유진
// PC 는 화면 위 창(팝업이나 iframe)으로 열고, 결과가 프로미스로 온다.
// 모바일 웹은 PASS 같은 인증 앱으로 갔다가 redirectUrl(지금 화면 주소)로 돌아온다. 이때 이 프로미스는 끝나지 않고
// 돌아온 화면이 주소의 결과를 읽는다(identityReturn.ts, useIdentityReturn.ts).
// 상점 ID 와 채널 키는 공개 값이라 EXPO_PUBLIC_ 로 둔다. 포트원 API Secret 은 서버에만 둔다(앱에 넣지 않음).
// SDK 스크립트는 여기서 먼저 읽는다(loadSdk). SDK 0.2.3 은 스크립트 읽기 실패도 기억해 두어 다시 눌러도 창이 열리지 않으므로,
// 실패하면 기억을 지우고 다음 누름에 새로 읽는다(retryOnFail). 읽힌 뒤에는 SDK 가 window.PortOne 을 바로 쓴다.
// 모바일 웹에서 인증 앱으로 갔다가 인증하지 않고 브라우저 「뒤로」로 오면, 브라우저가 화면을 그대로 되살려(bfcache)
// 창 프로미스가 끝나지 않고 버튼이 잠긴 채 남는다. 그때(pageshow 의 persisted) 떠난 것(null)으로 끝낸다(PR #50 리뷰).

import * as PortOne from '@portone/browser-sdk/v2';

import { apiError } from '@/api/client';

import type { PortOneResult } from './identityReturn';
import { isMobileBrowser } from './mobileBrowser';
import { retryOnFail } from './retryOnFail';

const STORE_ID = process.env.EXPO_PUBLIC_PORTONE_STORE_ID ?? '';
const CHANNEL_KEY = process.env.EXPO_PUBLIC_PORTONE_CHANNEL_KEY ?? '';

/** 상점 ID 와 채널 키가 다 있어 포트원 창을 열 수 있는지. 목업 모드는 없으면 테스트 인증 창을 연다(identity.ts) */
export const PORTONE_READY = Boolean(STORE_ID && CHANNEL_KEY);

/**
 * 이 브라우저에서 포트원 창이 인증 앱으로 페이지를 떠나는지(휴대폰 브라우저). 떠나면 돌아올 때 새 문서라 메모리가 비어 있다.
 * 목업 가입은 이때 앱 안 테스트 창을 쓴다(identity.ts)
 */
export function portoneLeavesPage(): boolean {
  if (typeof navigator === 'undefined') return false;
  const uaMobile = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile;
  return isMobileBrowser({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints ?? 0, uaMobile });
}

/** SDK 0.2.3 이 읽는 스크립트 주소(node_modules/@portone/browser-sdk/dist/v2.js 와 같은 값) */
const SDK_URL = 'https://cdn.portone.io/v2/browser-sdk.js';

type WindowWithPortOne = Window & { PortOne?: unknown };

/** 스크립트를 한 번 읽는다. 실패한 옛 스크립트 태그는 지우고 새로 붙인다 */
function injectSdk(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as WindowWithPortOne).PortOne) return resolve();
    document.querySelectorAll(`script[src="${SDK_URL}"]`).forEach((old) => old.remove());
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.addEventListener('load', () => ((window as WindowWithPortOne).PortOne ? resolve() : reject(new Error('PORTONE_SDK_MISSING'))));
    script.addEventListener('error', () => reject(new Error('PORTONE_SDK_LOAD_FAILED')));
    (document.head ?? document.body).appendChild(script);
  });
}

const loadSdk = retryOnFail(injectSdk);

/** 브라우저가 이 화면을 그대로 되살리면(bfcache) undefined 로 끝나는 프로미스. 다 쓰면 stop() */
function untilPageRestored(): { restored: Promise<undefined>; wasRestored: () => boolean; stop: () => void } {
  let stop = () => {};
  let restoredNow = false;
  const restored = new Promise<undefined>((resolve) => {
    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      restoredNow = true;
      resolve(undefined);
    };
    window.addEventListener('pageshow', onShow);
    stop = () => window.removeEventListener('pageshow', onShow);
  });
  return { restored, wasRestored: () => restoredNow, stop };
}

/** 돌아올 곳: 지금 화면 주소. 앞서 붙은 결과 값(쿼리)과 # 은 뺀다 */
function currentPageUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

/** 포트원 창을 연다. 창이 끝나면 결과, 모바일 웹처럼 인증 앱으로 떠나면 null */
export async function openPortOneIdentity(identityVerificationId: string): Promise<PortOneResult | null> {
  if (!STORE_ID || !CHANNEL_KEY) throw apiError('IDENTITY_NOT_READY', '본인인증 설정이 아직 없어요.', 0);
  let response: Awaited<ReturnType<typeof PortOne.requestIdentityVerification>>;
  const page = untilPageRestored();
  try {
    await loadSdk();
    // SDK 를 읽는 사이 화면이 되살아났으면 창을 새로 열지 않는다(PR #50 리뷰)
    if (page.wasRestored()) return null;
    response = await Promise.race([
      PortOne.requestIdentityVerification({
        storeId: STORE_ID,
        channelKey: CHANNEL_KEY,
        identityVerificationId,
        redirectUrl: currentPageUrl(),
      }),
      page.restored,
    ]);
  } catch {
    // 창을 열기 전에 난 오류(설정, 연결). 포트원 오류 글은 보이지 않는다
    throw apiError('IDENTITY_WINDOW_FAILED', '본인인증 창을 열지 못했어요. 다시 해 주세요.', 0);
  } finally {
    page.stop();
  }
  if (!response) return null;
  return { identityVerificationId: response.identityVerificationId, failed: Boolean(response.code) };
}
