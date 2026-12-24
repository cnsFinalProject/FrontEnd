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
 * 코드가 있는 500(INTERNAL_ERROR)과 503(UPSTREAM_UNAVAILABLE)은 other(서버 글). 약속 취소만 quitFailure 로 결과 모름.
 * 본문 코드 없는 503 은 서명 저장(API-CTR-22)에서만 「저장 안 함」으로 정해져 있어 여기서는 결과 모름
 */
export function signFailure(error: unknown): SignFailure {
  if (isUnknownResultError(error) || isBareServerError(error)) return 'unknown';
  const { code } = error as { code: string };
  if (code === 'SAFETY_ALREADY_ANSWERED') return 'answered';
  return code === 'INVALID_STATE' || code === 'VERSION_CONFLICT' ? 'changed' : 'other';
}

/** 게이트웨이도 스스로 만드는 코드. 답 제한 시간을 넘기거나 답 중간에 끊기면 UPSTREAM_UNAVAILABLE, 분류하지 못한 자기 오류면 INTERNAL_ERROR */
const GATEWAY_CODES: ReadonlySet<unknown> = new Set(['INTERNAL_ERROR', 'UPSTREAM_UNAVAILABLE']);

/**
 * 약속 취소(API-CTR-19)의 실패 나누기. 위 두 코드로 끝나면 서비스가 취소를 처리했는지 알 수 없어 결과 모름으로 본다(12.24 진성민 결정).
 * 합의안 번호가 없는 요청이라 늦게 처리되면 새 합의도 끝날 수 있어, 「취소하지 못했어요」라고 하지 않는다
 */
export function quitFailure(error: unknown): SignFailure {
  const failure = signFailure(error);
  return failure === 'other' && GATEWAY_CODES.has((error as { code: string }).code) ? 'unknown' : failure;
}
