// PIN 같은 비밀을 보내도 되는 주소인지, 주인 탁유진
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/** 내 컴퓨터, 안드로이드 에뮬레이터, 같은 공유기 안 주소(개발 서버). 이런 곳만 http 를 허용한다 */
const LOCAL_HOST = /^(localhost|127(?:\.\d{1,3}){3}|\[::1\]|10\.0\.2\.2|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;

/**
 * PIN 을 실어 보내도 되는 API 주소인지(API-USR-08 가입 완료, PR #37 코드레빗).
 * https 는 된다. http 는 개발용 내 컴퓨터와 같은 공유기 안 주소만 된다(실제 서버 주소를 http 로 잘못 넣으면 보내기 전에 막음)
 */
export function isSecureApiBase(base: string): boolean {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    return false;
  }
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && LOCAL_HOST.test(url.hostname);
}
