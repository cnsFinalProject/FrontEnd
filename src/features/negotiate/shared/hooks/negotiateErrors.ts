// 협상 요청 실패 나누기(순수 함수), 주인 진성민
// 추천안(prep 4절 「추천안으로 정하고 적어만 둔 것」): 409(VERSION_CONFLICT, INVALID_STATE, 옛 이름 NOT_YOUR_TURN, OFFER_NOT_WITHDRAWABLE) → F3a a6, F3b a9,
// 503(UPSTREAM_UNAVAILABLE) → F3a a7, F3b a10, COUNTER_LIMIT_EXCEEDED → parts/CounterLimitNotice 「역제안을 더 보낼 수 없어요」, TERMS_INVALID → 보내기 버튼 위 글,
// 결과를 모름(isResultUnknown: NETWORK_ERROR, TIMEOUT, HTTP_504) → 다시 보내지 않고 다시 읽은 상세를 보이며 토스트, 그 밖 → 서버 글 토스트.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { isResultUnknown } from '../../../../domain/accountManage.ts';

export type NegotiateFailure = 'conflict' | 'unavailable' | 'counterLimit' | 'terms' | 'unknown' | 'other';

const CONFLICT = new Set(['VERSION_CONFLICT', 'NOT_YOUR_TURN', 'OFFER_NOT_WITHDRAWABLE', 'INVALID_STATE']);

export function negotiateFailure(error: unknown): NegotiateFailure {
  const value = typeof error === 'object' && error !== null ? (error as { code?: unknown; status?: unknown }) : {};
  const code = typeof value.code === 'string' ? value.code : '';
  if (CONFLICT.has(code)) return 'conflict';
  if (code === 'COUNTER_LIMIT_EXCEEDED') return 'counterLimit';
  if (code === 'TERMS_INVALID') return 'terms';
  if (code === 'UPSTREAM_UNAVAILABLE' || value.status === 503) return 'unavailable';
  if (isResultUnknown(code)) return 'unknown';
  return 'other';
}

/** TERMS_INVALID 를 받았을 때 보내기 버튼 위 글(앱이 먼저 막으므로 드묾) */
export const TERMS_INVALID_TEXT = '조건을 다시 확인해 주세요. 기한은 내일부터, 회차는 한 달에 한 번까지예요.';
