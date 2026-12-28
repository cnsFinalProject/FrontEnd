// 로그인이 끝났을 때, 가입을 덜 마친 계정일 때 할 일 한 곳, 주인 탁유진 (4.1.4, 4.1.3)
// 서버가 세션이 끝났다고 답하면(요청의 401, 재발급 거절, 목업 스위치) reportSessionEnd 로 모인다. 토큰을 지우고, 화면 쪽 일(불러온 값 지우기, 로그인으로)은
// 등록된 곳(src/features/auth/parts/SessionEndWatcher.tsx)에 맡긴다. 요청 여러 개가 같이 401 이어도 한 번만 한다.
// 끝난 세션의 번호로만 움직인다. 그사이 로그아웃하거나 다른 계정으로 로그인했으면 아무것도 하지 않는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭과 React Native 를 쓰지 않는다.

import { clearTokensIf, onSessionChange, sessionGeneration } from './session.ts';

/** 끝난 세션. generation 은 그 요청을 보낸 때의 세션 차례 번호, replaced 는 다른 기기에서 로그인해 끊겼는지, signupExpired 는 가입 대기 기한이 지났는지 */
export type SessionEnd = { generation: number; replaced: boolean; signupExpired?: boolean };

/** 로그인 첫 화면(F1a) 주소. 다른 기기에서 로그인해 끊겼으면 reason=replaced 를 붙이지만 안내창은 뜨지 않는다(F-USR-14) */
export type LoginHref = '/(auth)/login' | { pathname: '/(auth)/login'; params: { reason: 'replaced' } };

export function loginHref(replaced: boolean): LoginHref {
  return replaced ? { pathname: '/(auth)/login', params: { reason: 'replaced' } } : '/(auth)/login';
}

/**
 * 401 을 스스로 안내하는 화면인지. 로그인, 가입 화면((auth))과 받은 초대 열기 F2c(connect/open, 같은 화면에서 다시 로그인시킴).
 * F1j 새 PIN 설정(reset-pin)은 (auth) 에 있지만 로그인한 채 쓰는 화면이고 안내가 없어 뺀다
 */
export function screenHandlesSessionEnd(segments: readonly string[]): boolean {
  if (segments[0] === '(auth)') return segments[1] !== 'reset-pin';
  return segments[0] === 'connect' && segments[1] === 'open';
}

type Host = {
  /** 지금 보는 주소 조각(useSegments) */
  segments: () => readonly string[];
  /** 불러온 값과 쌓인 화면을 지우고 로그인으로 간다. signupExpired 면 가입을 처음부터 하라고 알린다 */
  goToLogin: (href: LoginHref, signupExpired: boolean) => void;
  /** 쌓인 화면을 지우고 남은 가입 단계(F1c)로 간다 */
  goToSignup: () => void;
};

let host: Host | null = null;

/** 화면 쪽을 등록한다. 돌려준 함수로 뺀다 */
export function hostSessionEnd(next: Host): () => void {
  host = next;
  return () => {
    if (host === next) host = null;
  };
}

/** 처리를 시작한 세션 번호. 같은 세션의 나머지 401 은 지나친다 */
let handled: number | null = null;

export function reportSessionEnd(end: SessionEnd): void {
  if (!host || end.generation !== sessionGeneration() || end.generation === handled) return;
  if (userEnding > 0) {
    waiting = end;
    return;
  }
  if (screenHandlesSessionEnd(host.segments())) return;
  leaveEndedSession(end);
}

/** 어느 화면이든 토큰을 지우고 로그인으로. 스스로 안내하는 화면이 공통 처리에 넘길 때도 부른다(F1c 의 다른 기기 로그인) */
export function leaveEndedSession(end: SessionEnd): void {
  if (!host || end.generation !== sessionGeneration() || end.generation === handled) return;
  handled = end.generation;
  // 401 을 받은 화면이 먼저 제 할 일을 하게 한 차례 미룬다: F10b 는 스스로 토큰을 지우고 로그인으로 가고(그러면 아래에서 할 일이 없다),
  // 갚기는 「갚기 결과를 아직 확인하지 못했어요」 토스트를 띄운다. 먼저 옮기면 갚기 화면이 사라져 토스트가 나오지 않는다
  setTimeout(() => void finish(end), 0);
}

/** 그 세션의 끝을 여기서 맡았는지. 401 에 스스로 로그인으로 가던 화면(갚기)이 두 번 옮기지 않게 본다 */
export function isSessionEndHandled(generation: number): boolean {
  return handled === generation;
}

async function finish(end: SessionEnd): Promise<void> {
  // 한 차례 미룬 사이 사용자가 비밀번호 바꾸기 등을 시작했으면 그 일이 끝날 때까지 더 미룬다(whileUserEnds 가 다시 알리게 맡은 표시를 푼다)
  if (userEnding > 0) {
    if (handled === end.generation) handled = null;
    waiting = end;
    return;
  }
  const { generation, ...why } = end;
  if ((await endSessionIf(generation)) !== 'stay') returnToLogin(why);
}

/** 쌓인 화면을 모두 걷고 로그인으로. 토큰을 스스로 지운 화면(로그아웃, 비밀번호 바꾸기, 탈퇴, 계좌 등록 401)도 이것으로 간다. 앞사람 화면이 아래에 남지 않게 */
export function returnToLogin({ replaced = false, signupExpired = false }: Omit<Partial<SessionEnd>, 'generation'> = {}): void {
  setReturning(true);
  host?.goToLogin(loginHref(replaced), signupExpired);
}

/**
 * 보낸 때의 세션(sentIn)이 아직 그대로일 때만 끝낸다.
 * - stay: 그사이 로그아웃이나 다른 계정 로그인. 그 세션은 이미 제 화면에 있으므로 화면, 토큰, 불러온 값을 건드리지 않는다
 * - login: 보낸 세션의 토큰을 지웠다. 로그인으로 가고 불러온 값(캐시)도 지운다
 * - loginOnly: 보낸 세션인데 기기 저장소에서 못 지웠다. 그래도 로그인으로는 간다(메모리 토큰은 남아 다시 로그아웃할 때 쓴다)
 */
export type EndedSession = 'stay' | 'login' | 'loginOnly';

export async function endSessionIf(sentIn: number): Promise<EndedSession> {
  if (sessionGeneration() !== sentIn) return 'stay';
  try {
    // 번호 확인과 지우기 사이에 다른 계정 로그인이 끼면 false(지우지 않음)
    return (await clearTokensIf(sentIn)) ? 'login' : 'stay';
  } catch {
    // 지우기가 실패하면 번호가 오르지 않는다. 그사이 세션이 바뀌었으면 그 세션은 그대로 둔다
    return sessionGeneration() === sentIn ? 'loginOnly' : 'stay';
  }
}

// ─── 사용자가 스스로 끝내는 중 ───

let userEnding = 0;
let waiting: SessionEnd | null = null;

/**
 * 사용자가 누른 로그아웃, 비밀번호 바꾸기, 탈퇴 요청을 감싼다. 그 요청이 서버 세션을 끝내므로, 도는 동안 온 401 은 화면을 옮기지 않고 적어만 둔다
 * (로그아웃한 사람에게 「다른 기기에서 로그인해서」를 띄우거나, 「비밀번호를 바꿨어요」 전에 화면을 빼앗지 않게).
 * 되면 버리고(부른 쪽이 토큰을 지운다), 실패하면 그때 처리한다(비밀번호 바꾸기가 401 로 실패한 것 등)
 */
export async function whileUserEnds<T>(work: () => Promise<T>): Promise<T> {
  userEnding += 1;
  try {
    const result = await work();
    waiting = null;
    return result;
  } finally {
    userEnding -= 1;
    if (userEnding === 0 && waiting) {
      const end = waiting;
      waiting = null;
      reportSessionEnd(end);
    }
  }
}

// ─── 가입을 덜 마친 계정 ───

let goingToSignup = false;

/**
 * 서버가 가입을 덜 마친 계정이라고 한 요청(403 ONBOARDING_INCOMPLETE). 보낸 세션이 그대로면 남은 가입 단계(F1c)로 보낸다. 여러 요청이 같이 막혀도 한 번만.
 * 스스로 안내하는 연결 화면(주계좌 없음 a0)과 로그인, 가입 화면에서는 아무것도 하지 않는다
 */
export function reportSignupIncomplete(generation: number): void {
  if (!host || goingToSignup || userEnding > 0 || generation !== sessionGeneration() || generation === handled) return;
  const [group] = host.segments();
  if (group === '(auth)' || group === 'connect') return;
  goingToSignup = true;
  setReturning(true);
  host.goToSignup();
}

/** 보는 화면이 바뀔 때마다 SessionEndWatcher 가 부른다. 로그인, 가입 화면에 닿았으면 「돌아가는 중」을 풀어, 그 뒤 여는 화면이 뒤로를 막고 나중에 또 막힌 회원 화면을 다시 보낼 수 있게 한다 */
export function screenChanged(segments: readonly string[]): void {
  if (segments[0] !== '(auth)') return;
  goingToSignup = false;
  setReturning(false);
}

// ─── 로그인으로 돌아가는 중 ───

let returning = false;
const returningListeners = new Set<() => void>();

function setReturning(next: boolean): void {
  if (returning === next) return;
  returning = next;
  for (const listener of returningListeners) listener();
}

// 새로 로그인하거나 로그인 화면에 닿으면(screenChanged) 풀린다
onSessionChange(() => {
  goingToSignup = false;
  setReturning(false);
});

/** 세션이 끝나 로그인으로(또는 남은 가입 단계로) 돌아가는 중인지. 뒤로 가기를 막던 화면이 비켜 주는 데 쓴다(src/lib/usePreventRemove.ts) */
export function isReturningToLogin(): boolean {
  return returning;
}

export function subscribeReturningToLogin(listener: () => void): () => void {
  returningListeners.add(listener);
  return () => {
    returningListeners.delete(listener);
  };
}
