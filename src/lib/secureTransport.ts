// PIN 같은 비밀을 보내도 되는 주소인지, 주인 탁유진
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭과 __DEV__ 를 쓰지 않는다(개발 판인지는 부르는 쪽이 넘긴다).

import { apiError } from '../api/client.ts';

/** 주소가 안전하지 않아 보내기 전에 멈춤. F1d 는 a4(보내지 않았으니 다시 시도해도 안전, finishFailure) */
export const INSECURE_API_BASE = 'INSECURE_API_BASE';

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

/**
 * PIN 을 실어 보내는 요청의 문(API-USR-08 가입 완료, PR #37 코드레빗).
 * 주소가 isSecureApiBase 를 넘지 못하면 send 를 부르지 않고(요청이 나가지 않음) INSECURE_API_BASE 로 멈춘다. 넘으면 send 를 한 번 부른다.
 * send 는 실제 요청(request)을 부르는 함수이고, base 는 그 요청이 쓰는 주소(API_BASE_URL)를 넘긴다
 */
export async function sendToSecureBase<T>(base: string, devBuild: boolean, send: () => Promise<T>): Promise<T> {
  if (!isSecureApiBase(base, devBuild)) throw apiError(INSECURE_API_BASE, 'PIN 은 https 주소로만 보낼 수 있어요. EXPO_PUBLIC_API_BASE_URL 을 확인해 주세요.');
  return send();
}
