// 카카오 로그인(SDK) 자리, 주인 탁유진
// 카카오 연동(F10c, API-USR-15)과 카카오로 로그인(F1a, API-USR-14) 전에 카카오 로그인 창을 열어 카카오 액세스 토큰을 받는다. 둘이 같은 함수를 쓴다.
// 목업 모드는 창 없이 시험 토큰을 돌려준다. 실제 모드는 카카오 SDK(@react-native-kakao/core, user, src/lib/kakaoSdk.ts)로 연다.
// 개발 빌드에서만 되고 웹, Expo Go, 키가 없는 앱은 KAKAO_NOT_READY 로 실패한다.
// 서버로 보낼 값은 { accessToken } 으로 정했다(12-30, 백엔드 곽호윤). 서버는 user-service PR #87 전까지 옛 값(authorizationCode + redirectUri)만 받는다(src/api/MISSING.md
// 「카카오 로그인, 연동 요청 값」). 창만 뜨고 실패하면 헷갈리므로 그때까지 KAKAO_LOGIN_ON 을 꺼 둔다. 꺼져 있으면 창을 열지 않고 KAKAO_NOT_READY 다.
// 카카오 토큰은 로그, 저장소, 오류 안내에 남기지 않는다(AGENTS.md).

import { apiError, USE_MOCK } from '@/api/client';
import { MOCK_DELAY_MS } from '@/api/mock';
import type { KakaoLinkRequest } from '@/types';

import { canOpenKakao, openKakaoLogin, type KakaoSdkLogin } from './kakaoSdk';
import { oneAtATime } from './oneAtATime';

/**
 * 실제 카카오 창을 여는지. 셋이 다 되면 켠다(docs/frontend.md 「카카오」).
 * 1. user-service PR #87(accessToken 을 받음)이 머지되고 서버에 올라감
 * 2. 네이티브 앱 키를 넣고 새로 만든 개발 빌드
 * 3. 휴대폰에서 확인. 특히 카카오톡으로 넘어갔다가 로그인하지 않고 앱 전환으로 돌아왔을 때 버튼이 풀리는지
 * 2, 3 을 확인할 때는 내 컴퓨터에서만 잠깐 true 로 둔다(올리지 않음)
 */
const KAKAO_LOGIN_ON: boolean = false;

/** 목업 모드의 시험 값(실제 카카오 값 아님) */
const MOCK_KAKAO_AUTH: KakaoLinkRequest = { accessToken: 'mock-kakao-token' };

const notReady = () => apiError('KAKAO_NOT_READY', '카카오 연결은 아직 준비 중이에요.', 0);

/** 카카오 창은 앱 전체에서 하나만 연다 */
const kakaoWindow = oneAtATime(openKakaoLogin, notReady);

/**
 * SDK 가 준 값을 서버 요청(API-USR-14, 15)으로 바꾼다. 액세스 토큰만 담는다(갱신 토큰, 프로필은 보내지 않음).
 * TODO(결정필요): 서버가 확인한 뒤 SDK logout() 으로 기기에 남은 카카오 토큰을 지울지(먼저 지우면 서버가 확인하지 못함)
 */
function toServerRequest({ accessToken }: KakaoSdkLogin): KakaoLinkRequest {
  return { accessToken };
}

/** 실제 카카오 창을 열고 서버 요청으로 바꾼다. 이미 열려 있으면 새로 열지 않고 null(아무 일 없음). 스위치와 상관없이 시험하려고 내보낸다 */
export async function requestWithSdk(): Promise<KakaoLinkRequest | null> {
  if (!canOpenKakao()) throw notReady();
  if (kakaoWindow.isRunning()) return null;
  const login = await kakaoWindow.run();
  return login ? toServerRequest(login) : null;
}

/**
 * 카카오 로그인 창을 열고 서버에 보낼 값(카카오 액세스 토큰)을 받는다. 사용자가 창을 닫으면 null(원래 화면 그대로).
 * 실패는 ApiError 로 던진다(화면은 토스트)
 */
export async function requestKakaoAuth(): Promise<KakaoLinkRequest | null> {
  if (USE_MOCK) {
    await new Promise<void>((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return { ...MOCK_KAKAO_AUTH };
  }
  if (!KAKAO_LOGIN_ON) throw notReady();
  return requestWithSdk();
}
