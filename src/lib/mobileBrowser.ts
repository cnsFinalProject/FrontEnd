// 휴대폰 브라우저인지(포트원 창이 인증 앱으로 페이지를 떠나는지) 가르기, 주인 탁유진
// 포트원 SDK 는 휴대폰 브라우저에서 본인인증 창을 주소 이동(인증 앱으로 갔다가 redirectUrl 로 돌아옴)으로 연다.
// 목업 가입은 돌아오면 새 문서라 가입 요청 기억이 없어서, 이 값이 참이면 앱 안 테스트 창을 쓴다(identity.ts, PR #54 리뷰).
// 잘못 「휴대폰」으로 보아도 목업 가입이 테스트 창을 쓸 뿐이라, 애매하면 휴대폰으로 본다
// (iPad 의 데스크톱 모드는 Mac 처럼 보이고, 안드로이드 크롬 「PC 버전 사이트」는 Linux PC 처럼 보이지만 터치 지점이 있어 휴대폰 쪽으로 본다).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile|webOS|BlackBerry/i;

export type BrowserHint = {
  /** navigator.userAgent */
  userAgent: string;
  /** navigator.maxTouchPoints(없으면 0) */
  maxTouchPoints: number;
  /** navigator.userAgentData?.mobile(크롬 계열만, 없으면 undefined) */
  uaMobile?: boolean;
};

export function isMobileBrowser({ userAgent, maxTouchPoints, uaMobile }: BrowserHint): boolean {
  if (uaMobile === true) return true;
  if (MOBILE_UA.test(userAgent)) return true;
  return /Macintosh|X11; Linux/.test(userAgent) && maxTouchPoints > 1;
}
