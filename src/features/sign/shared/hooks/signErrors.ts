// 서명 단계 요청 실패 나누기(순수 함수), 주인 진성민
// 요청 훅(src/api/sign.ts)이 실패 뒤에도 상세를 다시 읽으므로, 여기서는 다시 읽은 뒤에도 같은 화면에 남았을 때 띄울 안내만 고른다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { isUnknownResultError } from '../../../../domain/accountManage.ts';

/** answered = 이미 안전 확인에 답함, changed = 그사이 상태나 합의안이 바뀜, unknown = 처리됐는지 모름(시간 초과, 연결 끊김, 504, 본문 코드 없는 5xx), other = 서버 글 */
export type SignFailure = 'answered' | 'changed' | 'unknown' | 'other';

/** 본문 코드가 없는 5xx(client.ts 의 HTTP_5xx). 서비스가 아니라 게이트웨이가 만든 답이라, 서비스가 처리했는지 모른다(갚기 repayFlow 와 같은 기준) */
export function isBareServerError(error: unknown): boolean {
  const { code, status } = (typeof error === 'object' && error !== null ? error : {}) as { code?: unknown; status?: unknown };
  return typeof status === 'number' && status >= 500 && typeof code === 'string' && code.startsWith('HTTP_');
}

/**
 * 코드가 있는 500(INTERNAL_ERROR)은 other 로 둔다(signSubmit.ts 와 같음). 서비스가 처리를 마치고 준 답이고 안내는 그 뒤에 다시 읽은 상세로 고르므로,
 * 상세가 그대로면 되지 않은 것이다. 본문 코드 없는 503 은 서명 저장(API-CTR-22)에서만 「저장 안 함」으로 정해져 있어 여기서는 결과 모름
 */
export function signFailure(error: unknown): SignFailure {
  if (isUnknownResultError(error) || isBareServerError(error)) return 'unknown';
  const { code } = error as { code: string };
  if (code === 'SAFETY_ALREADY_ANSWERED') return 'answered';
  return code === 'INVALID_STATE' || code === 'VERSION_CONFLICT' ? 'changed' : 'other';
}
