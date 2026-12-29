// 로그인 문이 막은 화면을 기억했다가 로그인한 뒤 한 번 돌려주기(F-NTF-06 「로그인하지 않았으면 로그인한 뒤 누른 알림으로 돌아온다」), 주인 탁유진 (4.1.6)
// 메모리에만 둔다. 저장소, 로그, 주소에 남기지 않고 앱을 끄면 사라진다. 이 파일은 옆의 returnPath.test.ts 가 node --test 로 읽는다.
// 기억은 바로 다음 로그인에만 쓴다. 쓰지 않고 버리는 때:
// - 문이 다른 화면을 또 막음(마지막에 열려던 것만)
// - 로그인하러 가는 길(F1a, F1g, 계정 찾기 F1h)을 벗어남: 회원가입, 비밀번호 재설정, 받은 초대(noteScreen). 다른 일을 시작한 것이라 옛 화면이 갑자기 열리지 않게
// - 그 뒤 세션이 한 번이라도 다르게 바뀜: 가입으로 받은 토큰, 초대 화면의 로그인, 로그아웃. 그래서 다음 사람의 로그인에 앞 사람이 열려던 화면이 나오지 않는다
// - 가입 대기 계정으로 로그인함(남은 가입이 먼저, restartAt.ts leaveLoginTo)
// - 막힌 지 10분이 지남(기기 시계가 막힌 때보다 이전으로 돌아가도): 로그아웃한 휴대폰을 나중에 다른 사람이 쓰거나, 웹에서 로그아웃한 뒤 뒤로 가기로 문에 막혀 남은 기억이 열리지 않게
// 스스로 로그아웃했거나 세션이 끝나 F1a 로 간 것은 문을 지나지 않아 기억하지 않는다.

import { sessionGeneration } from '../../../lib/session.ts';
import { isPublicScreen } from './entry.ts';

/** 돌아갈 곳. pathname 은 앱의 화면 이름(예: /contract/[id]/repay)이라 바깥 주소가 들어올 수 없다 */
export type ReturnPath = { pathname: `/${string}`; params: Record<string, string> };

/**
 * 돌아갈 때 남기는 주소 값. 여기 없는 값은 모두 버린다(새로 생긴 값도).
 * - 본인인증을 다녀온 결과(identityVerificationId 등): 남기면 서명, 묶음 서명이 서버 상태부터 고르지 않고 그 결과부터 처리한다
 * - from, 알림 설정의 contractId: 들어온 화면으로 돌아가는 값인데, 로그인한 뒤에는 아래에 홈뿐이다
 * - devState, noAccount: 목업 상황이나 알림창을 바로 여는 값
 */
const KEPT_PARAMS: Readonly<Record<string, readonly string[]>> = {
  '(tabs)/helper': ['contractId'],
  'connect/invite': ['contractId', 'role', 'again'],
  'connect/qr': ['contractId'],
  'connect/scan': ['contractId'],
  'contract/[id]/change': ['type', 'requestId'],
  'contract/[id]/change/review': ['requestId'],
  'contract/[id]/done': ['view'],
  'contract/[id]/sign/document': ['pdf'],
};

/** 돌아가지 않는 화면: 홈(로그인하면 어차피 홈), 연결 안 됨 F2e(서버를 읽지 않고 주소 값만으로 끝난 까닭을 보인다) */
const NOT_RETURNED: ReadonlySet<string> = new Set(['(tabs)/home', 'connect/failed']);

/** 약속 번호, 회차 이름(2-1), 정해진 영문 값만. 그 밖의 글자가 든 주소는 받지 않는다 */
const SAFE_VALUE = /^[\w-]+$/;

/** 로그인 없이 여는 화면인지(entry.ts). (auth) 는 묶음 이름으로, 나머지는 화면 이름으로 적혀 있다 */
const isPublicPlace = (segments: readonly string[]): boolean => isPublicScreen(segments[0] ?? 'index') || isPublicScreen(segments.join('/'));

/** 막힌 화면의 주소 조각(useSegments)과 주소 값(useGlobalSearchParams)으로 돌아갈 곳을 만든다. 회원 화면이 아니거나 값이 이상하면 null(홈) */
export function returnPathOf(segments: readonly string[], values: Readonly<Record<string, unknown>>): ReturnPath | null {
  const name = segments.join('/');
  if (isPublicPlace(segments) || NOT_RETURNED.has(name)) return null;
  const safe = (key: string): string | null => {
    const value = values[key];
    return typeof value === 'string' && SAFE_VALUE.test(value) ? value : null;
  };
  const params: Record<string, string> = {};
  for (const segment of segments) {
    const key = /^\[(.+)\]$/.exec(segment)?.[1];
    if (key === undefined) continue;
    const value = safe(key);
    if (value === null) return null;
    params[key] = value;
  }
  for (const key of KEPT_PARAMS[name] ?? []) {
    const value = safe(key);
    if (value !== null) params[key] = value;
  }
  return { pathname: `/${name}`, params };
}

/** 막힌 화면을 기억하는 시간 10분 */
export const RETURN_TTL_MS = 10 * 60_000;

/** generation 은 막힌 때의 세션 차례 번호. 로그인 한 번이면 1 오른다. blockedAt 은 막힌 때 */
let blocked: { path: ReturnPath; generation: number; blockedAt: number } | null = null;

/** 문이 화면을 막고 F1a 로 보내기 직전에 부른다. 돌아갈 수 없는 화면이면 앞의 기억도 버린다 */
export function rememberBlocked(segments: readonly string[], values: Readonly<Record<string, unknown>>, now = Date.now()): void {
  const path = returnPathOf(segments, values);
  blocked = path && { path, generation: sessionGeneration(), blockedAt: now };
}

/** 로그인한 직후(토큰을 저장한 뒤) 부른다. 한 번 쓰면 지운다. 막힌 지 10분 안이고, 막힌 뒤 첫 세션 변화가 이 로그인일 때만 준다 */
export function takeReturn(now = Date.now()): ReturnPath | null {
  const kept = blocked;
  blocked = null;
  if (!kept || sessionGeneration() !== kept.generation + 1) return null;
  const elapsed = now - kept.blockedAt;
  return elapsed >= 0 && elapsed < RETURN_TTL_MS ? kept.path : null;
}

/** 로그인하러 가는 길. 비밀번호 재설정(new-password)은 끝나면 세션 번호가 올라 넣어도 쓸 수 없다 */
const LOGIN_WAY: ReadonlySet<string> = new Set(['(auth)/login', '(auth)/login-id', '(auth)/find']);

/** 보는 화면이 바뀔 때마다 SessionEndWatcher 가 부른다. 로그인 없이 여는 다른 화면으로 갔으면 버린다. 회원 화면은 문이 새로 적는다 */
export function noteScreen(segments: readonly string[]): void {
  if (isPublicPlace(segments) && !LOGIN_WAY.has(segments.join('/'))) blocked = null;
}
