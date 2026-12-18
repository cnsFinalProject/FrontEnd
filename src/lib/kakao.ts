// 카카오 로그인(SDK) 자리, 주인 탁유진
// 카카오 연동(F10c, API-USR-15)과 카카오로 로그인(F1a, API-USR-14) 전에 카카오 로그인 창을 열어 값을 받는다.
// 목업 모드는 창 없이 시험 인가 코드를 돌려준다. 실제 SDK(@react-native-seoul/kakao-login 등)는 개발 빌드에서만 돌아
// Expo Go 와 웹에서는 쓸 수 없고, 명세는 인가 코드(authorizationCode + redirectUri)를, SDK 는 액세스 토큰을 줘서
// 백엔드와 맞춘 뒤 붙인다(src/api/MISSING.md 「카카오 로그인, 연동 요청 값」). 그때까지 실제 모드는 KAKAO_NOT_READY 로 실패한다.
// 카카오 토큰과 코드는 로그와 오류 안내에 남기지 않는다(AGENTS.md).

import { apiError, USE_MOCK } from '@/api/client';
import { MOCK_DELAY_MS } from '@/api/mock';
import type { KakaoLinkRequest } from '@/types';

/** 목업 모드의 시험 값(실제 카카오 값 아님) */
const MOCK_KAKAO_AUTH: KakaoLinkRequest = { authorizationCode: 'mock-kakao-code', redirectUri: 'baroborrow://kakao' };

/**
 * 카카오 로그인 창을 열고 인가 값을 받는다. 사용자가 창을 닫으면 null(원래 화면 그대로).
 * 실패는 ApiError 로 던진다(화면은 토스트)
 */
export async function requestKakaoAuth(): Promise<KakaoLinkRequest | null> {
  if (USE_MOCK) {
    await new Promise<void>((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return { ...MOCK_KAKAO_AUTH };
  }
  throw apiError('KAKAO_NOT_READY', '카카오 연결은 아직 준비 중이에요.', 0);
}
