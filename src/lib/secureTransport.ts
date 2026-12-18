// PIN 같은 비밀을 보내도 되는 주소인지, 주인 탁유진
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭과 __DEV__ 를 쓰지 않는다(개발 판인지는 부르는 쪽이 넘긴다).

/** 내 컴퓨터, 안드로이드 에뮬레이터, 같은 공유기 안 주소(개발 서버). 개발 판에서만 이런 곳의 http 를 허용한다 */
const LOCAL_HOST = /^(localhost|127(?:\.\d{1,3}){3}|\[::1\]|10\.0\.2\.2|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;

/**
 * PIN 을 실어 보내도 되는 API 주소인지(API-USR-08 가입 완료, PR #37 코드레빗).
 * 실제 판(devBuild false)은 https 만 된다. 같은 공유기 주소라고 개발 서버라는 보장은 없어서다.
 * 개발 판(devBuild true, 앱에서는 __DEV__)만 내 컴퓨터와 같은 공유기 안 주소의 http 를 더 허용한다
 */
export function isSecureApiBase(base: string, devBuild: boolean): boolean {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    return false;
  }
  if (url.protocol === 'https:') return true;
  return devBuild && url.protocol === 'http:' && LOCAL_HOST.test(url.hostname);
}
