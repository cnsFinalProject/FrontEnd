// 서명 저장(API-CTR-22) 앞뒤 판단(순수 함수), 주인 진성민. F4c(빌려주는 사람)가 쓰고 F4h(빌리는 사람, 4.4.6)도 그대로 쓴다.
// 1) 「인증하고 서명하기」가 켜지는 조건(F-CTR-18): 원문 지문 확인됨 + 원문을 끝까지 내림 + 손서명 + 필수 확인 2개.
// 2) 실패 뒤 할 일. 근거: API-CTR-22(v0.6.51 이후) 오류 코드와 team-hub 업무 「[앱] F4c, F4h 서명 저장 실패 알림창 추가」(이우진 12.22):
//    - 503(UPSTREAM_UNAVAILABLE, 또는 게이트웨이가 본문 없이 준 503): 저장하지 않았다. 알림창 「지금 서명을 마치지 못했어요」, 「다시 시도」는 같은 값(그림, 지문, 확인, 인증 ID)을 다시 보낸다
//    - 응답 없음(시간 초과, 연결 끊김, 504(본문 코드가 UPSTREAM_UNAVAILABLE 이어도), 본문 코드 없는 다른 5xx) 또는 409 REQUEST_IN_PROGRESS: 잠시 뒤 상세(API-CTR-02)를 읽어
//      (결과 모름은 2초 뒤 한 번, 처리 중은 둘째 서명의 PDF 를 만드는 동안일 수 있어 2초씩 세 번까지)
//      CONCLUDED → 체결 화면, SIGNING + 내 서명 있음 → 상대 서명 기다림(둘 다 SignRoute 가 상세로 고름), SIGNING + 내 서명 없음 → 위 알림창
//    - IDENTITY_MISMATCH(403): 포트원 인증한 사람이 이 회원이 아님 → a1 「본인 확인이 안 됐어요」(새로 인증)
//    - HASH_MISMATCH(409): 그사이 서버 원문이 바뀜 → 원문을 다시 받고 읽기부터(체크와 끝까지 내림을 비움)
//    - CONSENT_REQUIRED(422): 필수 확인을 다시 체크하게 읽기로 돌아감
//    - 그 밖(INVALID_STATE, ALREADY_SIGNED, SAFETY_CHECK_REQUIRED 등): 다시 읽은 상세로 SignRoute 가 화면을 고른다. 그대로면 서버 글
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { isUnknownResultError } from '../../../../domain/accountManage.ts';
import type { ContractDetail } from '../../../../types/index.ts';

export type SignGate = {
  /** 원문 지문이 서버와 같음(originalState verified) */
  verified: boolean;
  /** 원문 종이를 끝까지 내림 */
  readToEnd: boolean;
  /** 손서명칸에 그림이 있음 */
  drawn: boolean;
  readAll: boolean;
  eSignAgree: boolean;
};

/** 「인증하고 서명하기」가 켜지는지. 하나라도 빠지면 흐린 버튼(피그마 F4c s2, 12.08 되돌리기 결정) */
export function canSign(gate: SignGate): boolean {
  return gate.verified && gate.readToEnd && gate.drawn && gate.readAll && gate.eSignAgree;
}

/** 꺼진 버튼 아래 안내(피그마 「끝까지 읽고 서명한 뒤 두 곳을 체크하면 켜져요」). 무엇이 남았는지 읽기 도구에도 같은 글 */
export function signGateHint(gate: SignGate): string {
  if (!gate.verified) return '원문 확인이 끝나면 서명할 수 있어요';
  if (!gate.readToEnd) return '원문을 끝까지 내려 읽어 주세요';
  if (!gate.drawn) return '서명칸에 손으로 이름을 써 주세요';
  if (!gate.readAll || !gate.eSignAgree) return '두 곳을 모두 체크해 주세요';
  return '';
}

/** 화면 맨 아래에서 이만큼 안이면 끝까지 내린 것으로 본다(웹 소수점 스크롤, 기기 반올림) */
export const READ_END_SLACK = 24;

/** 스크롤 위치로 원문 끝(paperBottom, 스크롤 내용 기준 y)이 화면 안에 들어왔는지 */
export function reachedEnd(scroll: { offsetY: number; viewportHeight: number }, paperBottom: number | null): boolean {
  if (paperBottom === null) return false;
  return scroll.offsetY + scroll.viewportHeight + READ_END_SLACK >= paperBottom;
}

export type SignFailureNext =
  /** 503, 또는 결과를 몰랐는데 다시 읽어 보니 내 서명이 없음 → 「지금 서명을 마치지 못했어요」 / 「다시 시도」 */
  | 'retry'
  /** 결과 모름이나 처리 중: 잠시 뒤 상세를 한 번 더 읽고 다시 나눈다 */
  | 'recheck'
  /** 다시 읽은 상세가 이미 다른 단계(내 서명 있음, 체결, 끝남). SignRoute 가 화면을 고르므로 말없이 둔다 */
  | 'moved'
  /** 상세를 다시 읽지 못함. 화면의 「불러오지 못했어요」(UnreadNotice)가 맡는다 */
  | 'unread'
  /** IDENTITY_MISMATCH → a1 */
  | 'identity'
  /** HASH_MISMATCH → 원문 다시 받기, 읽기부터 */
  | 'document'
  /** CONSENT_REQUIRED → 체크를 다시 */
  | 'consent'
  /** 서버 글로 알림 */
  | 'other';

type FreshDetail = Pick<ContractDetail, 'status' | 'myRole' | 'document'>;

/** 결과 모름 뒤 다시 읽는 횟수. 처리 중(REQUEST_IN_PROGRESS)은 더 기다린다 */
export const SIGN_RECHECKS = { unknown: 1, inProgress: 3 } as const;

/** 다시 읽은 상세에 내 서명이 있는지 */
export function hasMySignature(detail: FreshDetail | undefined): boolean {
  return Boolean(detail?.document?.signatures.some((item) => item.role === detail.myRole));
}

/**
 * 서명 저장 실패 뒤 할 일. rechecks = 결과 모름 뒤 잠시 기다려 상세를 다시 읽은 횟수.
 * 상세가 이미 서명 단계를 벗어났거나 내 서명이 있으면 어떤 오류여도 moved(서버 상태가 답)
 */
export function signFailureNext(error: unknown, fresh: FreshDetail | undefined, opts: { unread: boolean; rechecks: number }): SignFailureNext {
  const { code, status } = (typeof error === 'object' && error !== null ? error : {}) as { code?: unknown; status?: unknown };
  // 504 는 본문 코드와 상관없이 결과 모름(서버가 처리했을 수 있음, isUnknownResultError 와 같은 기준). 저장 안 함으로 보는 것은 503 만
  const unavailable = status !== 504 && (code === 'UPSTREAM_UNAVAILABLE' || (status === 503 && code === 'HTTP_503'));
  // 본문 코드가 없는 5xx(게이트웨이가 만든 HTTP_5xx)는 서버가 처리했는지 모른다(갚기 repayFlow 와 같은 기준)
  const bareServerError = typeof status === 'number' && status >= 500 && typeof code === 'string' && code.startsWith('HTTP_');
  const inProgress = code === 'REQUEST_IN_PROGRESS';
  const unknown = !unavailable && (isUnknownResultError(error) || bareServerError || inProgress);
  if (opts.unread) return 'unread';
  if (fresh && (fresh.status !== 'SIGNING' || hasMySignature(fresh))) return 'moved';
  if (unknown) return opts.rechecks < (inProgress ? SIGN_RECHECKS.inProgress : SIGN_RECHECKS.unknown) ? 'recheck' : 'retry';
  if (unavailable) return 'retry';
  if (code === 'IDENTITY_MISMATCH') return 'identity';
  if (code === 'HASH_MISMATCH') return 'document';
  if (code === 'CONSENT_REQUIRED') return 'consent';
  return 'other';
}

/** 결과 모름이나 처리 중(REQUEST_IN_PROGRESS) 뒤 상세를 한 번 더 읽기까지 기다리는 시간 */
export const SIGN_RECHECK_MS = 2_000;
