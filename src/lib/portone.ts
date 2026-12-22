// 포트원 본인인증 창 열기, 휴대폰 앱(iOS, Android) 쪽, 주인 탁유진
// 웹은 portone.web.ts(@portone/browser-sdk/v2)가 대신 쓰인다(Expo 가 플랫폼에 맞는 파일을 고름).
// 앱은 포트원 공식 React Native SDK(@portone/react-native-sdk 의 IdentityVerification)를 쓴다(12.19 결정, src/api/MISSING.md).
// SDK 는 웹뷰(react-native-webview) 안에서 웹과 같은 브라우저 SDK 를 불러 창을 열고, 끝나면 portone://blank?결과 로 가는 것을
// 가로채 결과를 준다. 그래서 앱 밖으로 떠났다 주소로 돌아오는 일(모바일 웹의 null)이 없고, 결과가 늘 프로미스로 온다.
// 창은 화면 전체 창(src/features/auth/parts/PortOneIdentityWindow.tsx)이고, 열고 닫기는 portoneWindow.ts 가 맡는다.
// 상점 ID 와 채널 키는 공개 값이라 EXPO_PUBLIC_ 로 둔다. 포트원 API Secret 은 서버에만 둔다(앱에 넣지 않음).
// 포트원 오류 글과 본인인증 ID 는 화면과 로그에 남기지 않는다(AGENTS.md).

import { apiError } from '@/api/client';

import type { PortOneResult } from './identityReturn';
import { logPortOneEnd, openPortOneWindow } from './portoneWindow';

const STORE_ID = process.env.EXPO_PUBLIC_PORTONE_STORE_ID ?? '';
const CHANNEL_KEY = process.env.EXPO_PUBLIC_PORTONE_CHANNEL_KEY ?? '';

/** 상점 ID 와 채널 키가 다 있어 포트원 창을 열 수 있는지(웹과 같은 규칙). 목업 모드는 없으면 테스트 인증 창을 연다(identity.ts) */
export const PORTONE_READY = Boolean(STORE_ID && CHANNEL_KEY);

/**
 * 포트원 창을 연다. 창이 끝나면 결과(취소, 실패는 failed). 앱은 인증 앱을 다녀와도 웹뷰가 남아 있어 null 로 끝나지 않는다.
 * 키가 없거나 창 자리가 없으면 IDENTITY_NOT_READY, 창을 열지 못하면(SDK 스크립트, 연결) IDENTITY_WINDOW_FAILED
 */
export async function openPortOneIdentity(identityVerificationId: string): Promise<PortOneResult | null> {
  if (!PORTONE_READY) {
    logPortOneEnd({ kind: 'no-keys' });
    throw apiError('IDENTITY_NOT_READY', '본인인증 설정이 아직 없어요.', 0);
  }
  const waiting = openPortOneWindow({ storeId: STORE_ID, channelKey: CHANNEL_KEY, identityVerificationId });
  // 창 자리(app/(auth)/_layout.tsx)가 없는 화면에서 불렀다. 버튼이 잠긴 채 남지 않게 바로 끝낸다
  if (!waiting) {
    logPortOneEnd({ kind: 'no-host' });
    throw apiError('IDENTITY_NOT_READY', '본인인증 창을 열지 못했어요. 다시 해 주세요.', 0);
  }
  const outcome = await waiting;
  if (outcome.kind === 'error') throw apiError('IDENTITY_WINDOW_FAILED', '본인인증 창을 열지 못했어요. 다시 해 주세요.', 0);
  // 닫기, 뒤로, 창 자리가 사라짐은 포트원 창 취소와 같다(identity.ts 가 IDENTITY_FAILED 로 바꿈)
  if (outcome.kind === 'cancel') return { identityVerificationId, failed: true };
  return outcome.result;
}
