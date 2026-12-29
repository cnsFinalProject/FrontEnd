// 카카오 로그인(SDK) 자리, 주인 탁유진
// 카카오 연동(F10c, API-USR-15)과 카카오로 로그인(F1a, API-USR-14) 전에 카카오 로그인 창을 열어 값을 받는다. 둘이 같은 함수를 쓴다.
// 목업 모드는 창 없이 시험 인가 코드를 돌려준다. 실제 모드는 카카오 SDK(@react-native-kakao/core, user, src/lib/kakaoSdk.ts)로 연다.
// 개발 빌드에서만 되고 웹, Expo Go, 키가 없는 앱은 KAKAO_NOT_READY 로 실패한다.
// 서버로 보낼 값이 아직 정해지지 않았다: 명세는 인가 코드(authorizationCode + redirectUri), SDK 는 액세스 토큰(src/api/MISSING.md
// 「카카오 로그인, 연동 요청 값」). 창만 뜨고 실패하면 헷갈리므로 정해질 때까지 KAKAO_LOGIN_ON 을 꺼 둔다. 꺼져 있으면 창을 열지 않고 KAKAO_NOT_READY 다.
// 카카오 토큰과 코드는 로그와 오류 안내에 남기지 않는다(AGENTS.md).

import { apiError, USE_MOCK } from '@/api/client';
import { MOCK_DELAY_MS } from '@/api/mock';
import type { KakaoLinkRequest } from '@/types';

import { canOpenKakao, openKakaoLogin, type KakaoSdkLogin } from './kakaoSdk';
import { oneAtATime } from './oneAtATime';

/**
 * 실제 카카오 창을 여는지. toServerRequest 를 채우는 PR 에서 켠다.
 * 그 전에 휴대폰에서 창만 볼 때는 내 컴퓨터에서만 잠깐 true 로 둔다(창이 끝나면 KAKAO_NOT_READY 안내가 뜨는 것이 맞음)
 */
const KAKAO_LOGIN_ON: boolean = false;

/** 목업 모드의 시험 값(실제 카카오 값 아님) */
const MOCK_KAKAO_AUTH: KakaoLinkRequest = { authorizationCode: 'mock-kakao-code', redirectUri: 'baroborrow://kakao' };

const notReady = () => apiError('KAKAO_NOT_READY', '카카오 연결은 아직 준비 중이에요.', 0);

/** 카카오 창은 앱 전체에서 하나만 연다 */
const kakaoWindow = oneAtATime(openKakaoLogin, notReady);

/**
 * SDK 가 준 값을 서버 요청(API-USR-14, 15)으로 바꾸는 자리.
 * TODO(결정필요): 인가 코드로 보낼지 액세스 토큰으로 보낼지 백엔드와 정한 뒤 채운다. 그때까지는 서버를 부르지 않게 여기서 끝낸다.
 * 액세스 토큰을 authorizationCode 칸에 넣지 않는다
 */
function toServerRequest(_login: KakaoSdkLogin): KakaoLinkRequest {
  throw notReady();
}

/** 실제 카카오 창을 열고 서버 요청으로 바꾼다. 이미 열려 있으면 새로 열지 않고 null(아무 일 없음). 스위치와 상관없이 시험하려고 내보낸다 */
export async function requestWithSdk(): Promise<KakaoLinkRequest | null> {
  if (!canOpenKakao()) throw notReady();
  if (kakaoWindow.isRunning()) return null;
  const login = await kakaoWindow.run();
  return login ? toServerRequest(login) : null;
}

/**
 * 카카오 로그인 창을 열고 인가 값을 받는다. 사용자가 창을 닫으면 null(원래 화면 그대로).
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
