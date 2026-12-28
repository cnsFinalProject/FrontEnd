// 비밀을 보내도 되는 주소인지, 주인 탁유진. 문이 둘이다: 모든 요청(isSafeApiBase, client.ts 의 request)과 더 엄한 PIN, 서명, 갚기(isSecureApiBase)
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭과 __DEV__ 를 쓰지 않는다(개발 판인지는 부르는 쪽이 넘긴다).

// client.ts 가 이 파일을 부르므로 여기서는 client.ts 를 부르지 않는다(타입만).

import type { ApiError } from '../types/index.ts';

/** 주소가 안전하지 않아 보내기 전에 멈춤. F1d 는 a4(보내지 않았으니 다시 시도해도 안전, finishFailure) */
export const INSECURE_API_BASE = 'INSECURE_API_BASE';

/** 이 앱이 도는 기기 자신. 요청이 기기 밖으로 나가지 않는다 */
const LOOPBACK_HOST = /^(localhost|127(?:\.\d{1,3}){3}|\[::1\])$/;

/** 내 컴퓨터, 안드로이드 에뮬레이터, 같은 공유기 안 주소(개발 서버). 개발 판에서만 이런 곳의 http 를 허용한다 */
const LOCAL_HOST = /^(localhost|127(?:\.\d{1,3}){3}|\[::1\]|10\.0\.2\.2|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;

/**
 * PIN 을 실어 보내도 되는 API 주소인지(API-USR-08 가입 완료, PR #37 코드레빗).
 * 실제 판(devBuild false)은 https 만 된다. 같은 공유기 주소라고 개발 서버라는 보장은 없어서다.
 * 개발 판(devBuild true, 앱에서는 __DEV__)만 내 컴퓨터와 같은 공유기 안 주소의 http 를 더 허용한다
 */
export function isSecureApiBase(base: string, devBuild: boolean): boolean {
  return isHttpsOr(base, devBuild ? LOCAL_HOST : null);
}

/**
 * 요청을 보내도 되는 API 주소인지. 모든 실제 요청이 지난다(client.ts request, PR #114 코드래빗).
 * isSecureApiBase 와 같고, 실제 판에서도 이 기기 자신(localhost, 127.x, [::1])의 http 는 더 허용한다. 웹 빌드를 내 컴퓨터의 가짜 서버에 붙여 시험하기 때문이다
 */
export function isSafeApiBase(base: string, devBuild: boolean): boolean {
  return isHttpsOr(base, devBuild ? LOCAL_HOST : LOOPBACK_HOST);
}

/** https 주소거나, http 여도 되는 곳(httpHost)인지. 주소가 아니면 false */
function isHttpsOr(base: string, httpHost: RegExp | null): boolean {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    return false;
  }
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && httpHost !== null && httpHost.test(url.hostname);
}

/**
 * PIN 을 실어 보내는 요청의 문(API-USR-08 가입 완료, PR #37 코드레빗).
 * 주소가 isSecureApiBase 를 넘지 못하면 send 를 부르지 않고(요청이 나가지 않음) INSECURE_API_BASE 로 멈춘다. 넘으면 send 를 한 번 부른다.
 * send 는 실제 요청(request)을 부르는 함수이고, base 는 그 요청이 쓰는 주소(API_BASE_URL)를 넘긴다
 */
export async function sendToSecureBase<T>(base: string, devBuild: boolean, send: () => Promise<T>): Promise<T> {
  if (!isSecureApiBase(base, devBuild)) {
    throw { code: INSECURE_API_BASE, message: 'PIN 은 https 주소로만 보낼 수 있어요. EXPO_PUBLIC_API_BASE_URL 을 확인해 주세요.', status: 0 } satisfies ApiError;
  }
  return send();
}
