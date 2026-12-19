// 아이디 찾기(F1h)의 두 번째 단계 API-USR-17 실패 나누기, 주인 탁유진
// API-USR-16 이 준 1회용 확인 토큰은 API-USR-17 이 실패하거나 응답을 못 받으면 이미 쓰였을 수 있다.
// 그래서 같은 본인인증 ID 로 API-USR-16 부터 다시 부르지 않고 본인인증부터 새로 하게 한다(12.19 곽호윤 답).
// 복구 방법은 user 구현과 맞출 때까지 이렇게 둔다(src/api/MISSING.md 「아이디 찾기 결과 응답 유실」).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError, isApiError } from './client.ts';

/** API-USR-17 결과를 모름: 화면은 본인인증 ID 를 버리고 창부터 새로 */
export const FIND_RESULT_UNKNOWN = 'FIND_RESULT_UNKNOWN';

/** 요청이 너무 많음(429). 다시 인증해도 바로 또 막힐 수 있어 잠시 뒤에 하라고 알린다 */
export const FIND_RATE_LIMITED_TEXT = '요청이 많아요. 잠시 뒤 본인인증부터 다시 해 주세요.';

/**
 * API-USR-17 을 부른다. ACCOUNT_NOT_FOUND(가입한 아이디 없음, F1h a3)만 그대로, 그 밖 실패는 FIND_RESULT_UNKNOWN 으로 바꿔 던진다.
 * RATE_LIMITED(429)도 확인 토큰이 쓰였는지 몰라 같은 ID 로 다시 부르지 않되, 글은 「잠시 뒤」로 한다(PR #50 리뷰, 토큰은 곽호윤님 확인 중)
 */
export async function runFindStep<T>(find: () => Promise<T>): Promise<T> {
  try {
    return await find();
  } catch (error) {
    if (isApiError(error) && error.code === 'ACCOUNT_NOT_FOUND') throw error;
    if (isApiError(error) && error.code === 'RATE_LIMITED') throw apiError(FIND_RESULT_UNKNOWN, FIND_RATE_LIMITED_TEXT, error.status);
    throw apiError(FIND_RESULT_UNKNOWN, '아이디를 찾지 못했어요. 본인인증부터 다시 해 주세요.', isApiError(error) ? error.status : 0);
  }
}
