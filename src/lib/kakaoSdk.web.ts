// 카카오 로그인 창 열기, 웹 쪽, 주인 탁유진
// 카카오는 네이티브 SDK 라 웹에서는 열지 않는다(docs/frontend.md 「카카오」). kakao.ts 가 KAKAO_NOT_READY 로 끝낸다.

/** 웹에서는 카카오 창을 열 수 없다 */
export const canOpenKakao = (): boolean => false;

/** 웹에서는 불리지 않는다(위에서 먼저 거름) */
export const openKakaoLogin = async (): Promise<null> => null;
