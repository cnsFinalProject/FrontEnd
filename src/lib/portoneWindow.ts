// 휴대폰 앱(iOS, Android) 포트원 본인인증 창 열고 닫기와 결과 읽기, 주인 탁유진
// openPortOneIdentity(portone.ts)가 이 저장소로 창을 열고, 창 자리(src/features/auth/parts/PortOneIdentityWindow.tsx,
// app/(auth)/_layout.tsx 에 하나)가 포트원 React Native SDK 의 IdentityVerification 웹뷰를 그린다. testIdentity.ts 와 같은 모양이다.
// 여는 쪽은 결과를 기다리는 프로미스로 쓴다: 결과(result), 취소(cancel: 닫기, 뒤로, 창 자리가 사라짐), 창 오류(error).
// 창 자리가 없는 화면에서 부르면 열 수 없다(null). 기다림이 끝나지 않아 버튼이 잠긴 채 남지 않게 한다.
// 창마다 번호(key)를 주어, 앞 창이 늦게 보낸 결과가 새 창의 기다림을 끝내지 않게 한다.
// 본인인증 ID 와 포트원 글(message, pgMessage)은 로그, 주소, 저장소에 넣지 않는다(AGENTS.md). 이 파일은 메모리에만 둔다.
// 개발 모드(__DEV__)에서만 창이 끝난 까닭을 한 줄로 남긴다(logPortOneEnd). 코드, HTTP 상태 번호, 일의 종류만 담는다.
// 끝 로그는 기다리던 쪽에 모양을 실제로 넘기는 곳(이 저장소)에서만 한 번 쓴다. 그래서 iOS 가 창이 닫히길 기다리는 사이
// 화면을 떠나거나 새 창이 열리거나 창 자리가 사라져 취소로 끝나면, 앞서 온 결과는 로그에 남지 않고 취소 한 줄만 남는다(PR #77 코드래빗).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { PortOneResult } from './identityReturn';

type Listener = () => void;

/**
 * 지금 포트원 테스트 채널(KG이니시스 테스트)로 본인인증을 하는지. 웹과 앱이 같은 .env 상점 ID, 채널 키를 쓰므로 둘 다 이 값을 본다
 * (이 파일은 react-native 를 불러오지 않아 웹에서도 불러도 된다). 참이면(목업, 개발, 출시 빌드 모두)
 * - 앱 포트원 창에 「테스트 채널, 실제 서비스 본인인증이 아니에요」를 늘 보인다.
 * - 본인인증 판(IdentityPlate, F1b s4, F1h s1, F1j s1)이 포트원 창으로 마친 뒤(서버 확인 중 포함) 「테스트 인증, 실제 본인인증이 아니에요」를 보인다.
 * 기능명세 F-USR-05 「테스트 본인인증임을 화면에 표시한다」, AGENTS.md. 실제 채널(운영 채널 키)로 바꿀 때 false 로 바꾼다. 이 한 곳만 바꾸면 된다
 */
export const PORTONE_TEST_CHANNEL = true;

/** 창 하나에 넘길 값. 상점 ID 와 채널 키는 공개 값(EXPO_PUBLIC_), API Secret 은 앱에 없다 */
export type PortOneWindowRequest = {
  /** 창 번호. 열 때마다 새 번호라 웹뷰가 새로 시작한다 */
  key: number;
  storeId: string;
  channelKey: string;
  identityVerificationId: string;
};

/** 창이 끝난 모양 */
export type PortOneWindowOutcome = { kind: 'result'; result: PortOneResult } | { kind: 'cancel' } | { kind: 'error' };

let current: PortOneWindowRequest | null = null;
let lastKey = 0;
let hosts = 0;
let pending: ((outcome: PortOneWindowOutcome) => void) | null = null;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

/** 창 자리가 지금 열린 창을 읽는다(useSyncExternalStore) */
export function subscribePortOneWindow(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 지금 열린 창. 닫혀 있으면 null. 같은 창이면 같은 값(useSyncExternalStore 가 다시 그리지 않게) */
export function getPortOneWindow(): PortOneWindowRequest | null {
  return current;
}

/** 창을 연다. 창이 끝나면 그 모양을 준다. 창 자리가 없으면 null(열 수 없음) */
export function openPortOneWindow(request: Omit<PortOneWindowRequest, 'key'>): Promise<PortOneWindowOutcome> | null {
  if (hosts === 0) return null;
  // 앞서 열린 창이 있으면 취소로 끝내고 새로 연다(기다림이 둘 남지 않게)
  const previous = pending;
  pending = null;
  if (previous) {
    logPortOneEnd({ kind: 'cancel', by: 'replaced' });
    previous({ kind: 'cancel' });
  }
  lastKey += 1;
  current = { ...request, key: lastKey };
  const outcome = new Promise<PortOneWindowOutcome>((resolve) => {
    pending = resolve;
  });
  emit();
  return outcome;
}

/**
 * 창을 닫고 기다리던 쪽에 모양을 준다. key 를 주면 그 창이 아직 열려 있을 때만 닫는다
 * (앞 창 웹뷰가 늦게 보낸 결과나 오류는 버린다). 닫혀 있으면 아무것도 하지 않는다.
 * reason 은 개발 모드 끝 로그(logPortOneEnd)의 까닭이다. 기다리던 쪽에 실제로 넘길 때만 한 줄 쓴다(버린 끝은 쓰지 않음)
 */
export function finishPortOneWindow(outcome: PortOneWindowOutcome, key?: number, reason?: PortOneEndReason): void {
  if (key !== undefined && current?.key !== key) return;
  const resolve = pending;
  pending = null;
  if (current !== null) {
    current = null;
    emit();
  }
  if (!resolve) return;
  if (reason) logPortOneEnd(reason);
  resolve(outcome);
}

/** 창 자리가 생길 때 부르고, 돌려받은 함수는 자리가 사라질 때 부른다. 마지막 자리가 사라지면 열린 창은 취소로 끝낸다 */
export function registerPortOneWindowHost(): () => void {
  hosts += 1;
  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    hosts -= 1;
    if (hosts === 0) finishPortOneWindow({ kind: 'cancel' }, undefined, { kind: 'cancel', by: 'host-gone' });
  };
}

/**
 * 아이폰 사파리 User-Agent. 아이패드 웹뷰는 데스크톱(맥) User-Agent 를 써서 포트원이 PC 처럼 화면 위 창으로 열고 결과를 프로미스로 주는데,
 * RN SDK 0.8.2 는 그 길을 받지 않는다(portone://blank 로 돌아올 때만 결과를 받음). 그래서 아이패드에서는 휴대폰으로 보이게 해
 * 리디렉션 방식(portone://blank)으로 열게 한다. 버전 숫자는 인증 페이지가 휴대폰으로 알아보기만 하면 되어 고정이다
 */
export const MOBILE_SAFARI_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

/** 웹뷰에 줄 User-Agent. 아이패드만 아이폰 사파리로 바꾸고, 나머지는 웹뷰 기본값(undefined) */
export function webViewUserAgent(platform: { OS: string; isPad?: boolean }): string | undefined {
  return platform.OS === 'ios' && platform.isPad === true ? MOBILE_SAFARI_USER_AGENT : undefined;
}

/**
 * 창이 끝난 까닭(개발 모드 로그용). 본인인증 ID, 주소, 포트원 글(message, pgMessage), 상점 ID, 채널 키는 담지 않는다.
 * - no-keys: 상점 ID 나 채널 키가 없음. no-host: 창 자리가 없음(둘 다 IDENTITY_NOT_READY, 창을 열지도 않음)
 * - sdk-error: SDK 스크립트가 알린 오류(포트원 code, CHECK_SDK 의 SDK_NOT_LOADED). load-error: 웹뷰가 페이지를 못 읽음(숫자 code)
 * - http: 인증 페이지가 HTTP 오류 문서를 줌(상태 번호). process-gone: 웹뷰 프로세스가 죽음
 * - no-webview-timeout: SDK 단계 15초가 지났는데 확인 스크립트를 넣을 웹뷰가 없음
 * - cancel: back(원형 뒤로, 안드로이드 뒤로), path(창을 연 화면을 떠남), host-gone(창 자리가 사라짐), replaced(새 창이 열림)
 * - result: 포트원이 결과를 줌(failed 면 code)
 */
export type PortOneEndReason =
  | { kind: 'no-keys' }
  | { kind: 'no-host' }
  | { kind: 'sdk-error'; code?: unknown }
  | { kind: 'load-error'; code?: unknown }
  | { kind: 'http'; status?: unknown }
  | { kind: 'process-gone' }
  | { kind: 'no-webview-timeout' }
  | { kind: 'cancel'; by: 'back' | 'path' | 'host-gone' | 'replaced' }
  | { kind: 'result'; failed: boolean; code?: unknown };

/** 개발 모드 로그 앞머리. 포트원 SDK 로그 거름(quietPortOneLogs, debug 와 warn 만)에 걸리지 않는다 */
export const PORTONE_END_LOG_PREFIX = '[바로바로 포트원 창] 끝:';

/**
 * 로그에 넣어도 되는 코드만 남긴다. 글자 코드는 영문자와 밑줄만(UUID, mock-iv-번호, 주소는 숫자나 - 나 : 가 있어 걸러짐),
 * 숫자 코드는 정수만. 그 밖은 ?
 */
function safeCode(value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : '?';
  if (typeof value === 'string' && /^[A-Za-z_]{1,40}$/.test(value)) return value;
  return '?';
}

/** 끝난 까닭을 로그 한 줄로. 예: 「[바로바로 포트원 창] 끝: sdk-error UnknownError」, 「… 끝: http 503」 */
export function describePortOneEnd(reason: PortOneEndReason): string {
  const parts: string[] = [reason.kind];
  if (reason.kind === 'sdk-error' || reason.kind === 'load-error') parts.push(safeCode(reason.code));
  if (reason.kind === 'http') parts.push(safeCode(reason.status));
  if (reason.kind === 'cancel') parts.push(reason.by);
  if (reason.kind === 'result') parts.push(reason.failed ? 'failed' : 'ok', reason.failed ? safeCode(reason.code) : '');
  return `${PORTONE_END_LOG_PREFIX} ${parts.filter(Boolean).join(' ')}`;
}

/** 개발 모드(__DEV__)에서만 끝난 까닭을 console.info 로 남긴다. 출시 빌드에서는 아무것도 하지 않는다 */
export function logPortOneEnd(reason: PortOneEndReason): void {
  const dev = (globalThis as { __DEV__?: unknown }).__DEV__ === true;
  if (!dev) return;
  console.info(describePortOneEnd(reason));
}

type Query = Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * SDK onComplete 가 준 값(포트원이 portone://blank 주소에 붙인 쿼리)을 창 결과로 바꾼다.
 * - code 가 있으면 실패나 취소(포트원 취소는 code 와 pgMessage=cancel 을 준다). message 는 읽지 않는다.
 * - transactionType 이 있는데 IDENTITY_VERIFICATION 이 아니면 실패(웹 readIdentityReturn 과 같은 확인).
 * - 돌아온 본인인증 ID 가 연 ID 와 다르면 실패(다른 인증 결과를 받지 않게). ID 가 비어 있어도 실패.
 * 실패해도 ID 는 연 ID 를 돌려준다(돌아온 값을 믿지 않음). 결과가 맞는지는 서버가 포트원에 다시 물어 확정한다
 */
export function toPortOneResult(requestedId: string, response: unknown): PortOneResult {
  const query: Query = typeof response === 'object' && response !== null ? (response as Query) : {};
  const returnedId = text(query.identityVerificationId);
  const type = query.transactionType;
  const wrongType = type !== undefined && type !== 'IDENTITY_VERIFICATION';
  const hasCode = query.code !== undefined && query.code !== null && String(query.code).trim() !== '';
  const failed = hasCode || wrongType || returnedId === '' || returnedId !== requestedId;
  return { identityVerificationId: requestedId, failed };
}
