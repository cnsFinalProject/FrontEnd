// 카카오 로그인 창 열기, 휴대폰 앱(iOS, Android) 쪽, 주인 탁유진
// 웹은 kakaoSdk.web.ts 가 대신 쓰인다(Expo 가 플랫폼에 맞는 파일을 고름, portone.ts 와 같은 방식). 웹 번들에는 이 패키지가 들어가지 않는다.
// 카카오 네이티브 SDK 를 감싼 @react-native-kakao/core, user 를 쓴다. 개발 빌드에만 있고 Expo Go 에는 없다.
// 패키지는 불러오는 순간 네이티브 부품을 찾고 없으면 오류를 던진다. 그래서 부품이 있는지 먼저 보고, 누른 때에만 불러온다(앱이 켜질 때 죽지 않게).
// login() 은 카카오톡이 있으면 카카오톡, 없으면 카카오계정 화면을 연다. 돌려주는 것 가운데 액세스 토큰만 꺼내고 나머지(갱신 토큰 등)는 넘기지 않는다.
// 카카오 토큰과 오류 원문은 로그, 화면, 저장소에 남기지 않는다(AGENTS.md). 단, SDK 가 제 토큰을 기기에 스스로 보관하는 것은 막을 수 없다(docs/frontend.md 「카카오」).

import { TurboModuleRegistry } from 'react-native';

import { apiError } from '@/api/client';

import { retryOnFail } from './retryOnFail';

/** SDK 가 준 것 가운데 서버와 맞출 때 쓸 값. 화면과 저장소에 두지 않는다 */
export type KakaoSdkLogin = { accessToken: string };

/** 네이티브 앱 키(공개 값). app.config.ts 와 같은 값을 읽는다 */
const nativeAppKey = () => (process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY ?? '').trim();

/** 이 앱에서 카카오 창을 열 수 있는지: 키가 있고, 네이티브 부품이 든 앱(카카오를 넣고 만든 개발 빌드)인지 */
export function canOpenKakao(): boolean {
  return Boolean(nativeAppKey()) && Boolean(TurboModuleRegistry.get('RNCKakaoCore')) && Boolean(TurboModuleRegistry.get('RNCKakaoUser'));
}

/** SDK 를 불러와 한 번만 준비한다. 실패하면 다음 누름에 처음부터 다시 한다 */
const loadSdk = retryOnFail(async () => {
  const { initializeKakaoSDK } = await import('@react-native-kakao/core');
  await initializeKakaoSDK(nativeAppKey());
  return import('@react-native-kakao/user');
});

/**
 * 사용자가 그만둔 것으로 보는 SDK 오류 코드(3.2.0 의 Android, iOS 코드가 카카오 SDK 의 까닭 이름을 그대로 넘김).
 * Cancelled = 창을 닫음이나 뒤로, AccessDenied = 카카오 동의 화면에서 취소
 */
const CANCEL_CODES: unknown[] = ['Cancelled', 'AccessDenied'];

function isCancel(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && CANCEL_CODES.includes(error.code);
}

/** 카카오 로그인 창을 연다. 사용자가 그만두면 null, 그 밖의 실패는 KAKAO_WINDOW_FAILED(앱 안 코드, 카카오 오류 원문은 담지 않음) */
export async function openKakaoLogin(): Promise<KakaoSdkLogin | null> {
  try {
    const { login } = await loadSdk();
    const { accessToken } = await login();
    return { accessToken };
  } catch (error) {
    if (isCancel(error)) return null;
    throw apiError('KAKAO_WINDOW_FAILED', '카카오 로그인을 하지 못했어요. 다시 해 주세요.', 0);
  }
}
