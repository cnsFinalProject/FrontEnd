// 로그인 세션(기기 번호와 토큰) 저장, 주인 탁유진
// 기준: API 명세 초안 v0.6.15 「개요와 공통 규칙」 시트의 기기와 세션, 공통 데이터 정의 TokenPair.
// - 기기 번호(X-Device-Id): 처음 쓸 때 한 번 만들어 저장하고 계속 같은 값을 쓴다. 한 계정 한 기기(F-USR-14)를 서버가 이 값으로 가른다
// - 토큰(TokenPair): 로그인(API-USR-11) 성공 때 저장하고, 로그아웃이나 세션 끝(SESSION_REPLACED)에 지운다
// - 가입 대기 표시(pending): 서버가 PENDING 이라고 준 토큰에 붙여 같은 칸에 한 번에 저장한다. 앱을 켤 때 첫 화면을 이것으로 고른다(4.1.3)
// 어디에 저장할지는 sessionSetup.ts 가 정한다(휴대폰은 expo-secure-store, 웹 미리 보기는 메모리). 이 파일은 React Native 를 부르지 않아 node 테스트로 검사한다.
// 토큰과 기기 번호는 로그, 오류 리포트, 화면에 남기지 않는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { Me, TokenPair } from '../types/index.ts';

/** 저장소 키. expo-secure-store 키 규칙(영문, 숫자, . - _)을 지킨다 */
export const SESSION_KEYS = {
  deviceId: 'baro.deviceId',
  tokens: 'baro.tokens',
} as const;

export type SessionKey = (typeof SESSION_KEYS)[keyof typeof SESSION_KEYS];

/** 세션 값을 넣고 빼는 곳. 휴대폰과 웹이 다르게 구현한다(sessionSetup.ts) */
export type SessionStorage = {
  get: (key: SessionKey) => Promise<string | null>;
  set: (key: SessionKey, value: string) => Promise<void>;
  remove: (key: SessionKey) => Promise<void>;
};

/** 앱을 끄면 사라지는 저장소. 기본값이고 테스트에서 쓴다 */
export function createMemoryStorage(): SessionStorage {
  const values = new Map<SessionKey, string>();
  return {
    get: async (key) => values.get(key) ?? null,
    set: async (key, value) => {
      values.set(key, value);
    },
    remove: async (key) => {
      values.delete(key);
    },
  };
}

/** 저장하는 토큰. pending 은 가입 대기(PENDING) 계정일 때만 있다. 표시가 없는 옛 저장값은 가입을 마친 것으로 본다 */
type StoredTokens = TokenPair & { pending?: true };

type SessionState = { deviceId: string; tokens: StoredTokens | null };

let storage: SessionStorage = createMemoryStorage();
let loading: Promise<SessionState> | null = null;
/** 다 읽은 세션. 새 화면을 열 때 기다리지 않고 바로 보는 데 쓴다(loginKindNow) */
let loaded: SessionState | null = null;

/** 저장소를 바꾼다. 앱 시작 때 한 번(sessionSetup.ts installSession), 테스트에서 매번 */
export function configureSessionStorage(next: SessionStorage): void {
  storage = next;
  loading = null;
  loaded = null;
}

/**
 * 기기 번호를 새로 만든다. 비밀값이 아니라 기기를 가르는 이름표라 UUID v4 모양이면 된다.
 * crypto.randomUUID 가 없는 환경(옛 Hermes)에서는 Math.random 으로 같은 모양을 만든다.
 */
export function createDeviceId(): string {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random % 4) + 8).toString(16);
  });
}

export function isTokenPair(value: unknown): value is TokenPair {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.accessToken === 'string' &&
    typeof v.accessTokenExpiresAt === 'string' &&
    typeof v.refreshToken === 'string' &&
    typeof v.refreshTokenExpiresAt === 'string'
  );
}

/** 저장된 토큰 글을 읽는다. 깨졌거나 모양이 다르면 없는 것으로 본다. 가입 대기 표시는 true 일 때만 받는다 */
export function parseTokens(raw: string | null): StoredTokens | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isTokenPair(value)) return null;
    const { pending, ...tokens }: TokenPair & { pending?: unknown } = value;
    return withMark(tokens, pending === true);
  } catch {
    return null;
  }
}

async function load(): Promise<SessionState> {
  // 토큰 읽기만 실패하면 로그인하지 않은 것으로 본다. 기기 번호까지 실패로 만들면 로그인 요청도 막히기 때문이다
  const [savedDeviceId, rawTokens] = await Promise.all([
    storage.get(SESSION_KEYS.deviceId),
    storage.get(SESSION_KEYS.tokens).catch(() => null),
  ]);
  let deviceId = savedDeviceId;
  if (!deviceId) {
    deviceId = createDeviceId();
    // 저장에 실패하면 여기서 멈춘다(오류를 넘김). 저장 안 된 번호로 로그인하면 다음 실행 때 번호가 바뀌어
    // 받은 토큰과 기기 번호가 어긋난다(F-USR-14). 다음 호출에서 새로 만들어 다시 저장을 시도한다
    await storage.set(SESSION_KEYS.deviceId, deviceId);
  }
  return { deviceId, tokens: parseTokens(rawTokens) };
}

/** 처음 한 번만 저장소에서 읽는다. 동시에 여러 요청이 와도 한 번만 읽고, 읽기에 실패하면 다음 호출에서 다시 읽는다 */
function session(): Promise<SessionState> {
  if (!loading) {
    const from = storage;
    loading = load().then(
      (state) => {
        if (from === storage) loaded = state;
        return state;
      },
      (error: unknown) => {
        if (from === storage) loading = null;
        throw error;
      },
    );
  }
  return loading;
}

/** X-Device-Id 헤더 값. client.ts 가 모든 요청에 붙인다 */
export async function getDeviceId(): Promise<string> {
  return (await session()).deviceId;
}

/** Authorization 헤더에 넣을 액세스 토큰. 로그인 전이면 null */
export async function getAccessToken(): Promise<string | null> {
  return (await session()).tokens?.accessToken ?? null;
}

/**
 * 지금 로그인의 토큰과 세션 차례 번호. 둘을 같은 순간에 읽어, 읽는 사이 다른 계정으로 바뀐 짝이 나오지 않는다. 로그인 전이면 null.
 * 요청(client.ts)과 토큰 재발급(tokenRefresh.ts)이 쓴다
 */
export async function currentLogin(): Promise<{ tokens: TokenPair; generation: number } | null> {
  const { tokens } = await session();
  return tokens && { tokens, generation };
}

/** 로그인했는지(토큰이 있는지). 만료 여부는 서버가 판단한다 */
export async function hasSession(): Promise<boolean> {
  return (await session()).tokens !== null;
}

/** 이 기기의 로그인: none 없음, pending 가입 대기(PENDING), member 가입을 마침 */
export type LoginKind = 'none' | 'pending' | 'member';

function kindOf({ tokens }: SessionState): LoginKind {
  if (!tokens) return 'none';
  return tokens.pending ? 'pending' : 'member';
}

/** 저장소를 이미 읽었으면 지금 로그인, 아직이면 null */
export function loginKindNow(): LoginKind | null {
  return loaded && kindOf(loaded);
}

/** 저장소가 이만큼 답하지 않으면 로그인 전으로 본다. 빈 화면에 갇히지 않게 */
const LOGIN_READ_WAIT_MS = 5_000;

/** 저장소를 읽어 지금 로그인을 준다. 서버에는 묻지 않는다. 읽지 못하거나 너무 늦으면 none(저장된 토큰은 지우지 않는다) */
export async function readLoginKind(waitMs = LOGIN_READ_WAIT_MS): Promise<LoginKind> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<LoginKind>((resolve) => {
    timer = setTimeout(() => resolve('none'), waitMs);
  });
  try {
    return await Promise.race([session().then(kindOf), tooLate]);
  } catch {
    return 'none';
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 세션 차례 번호. 로그인 토큰을 새로 넣거나 지우기가 성공할 때마다 1씩 오른다.
 * 지우기가 실패하면(로그아웃 실패) 같은 세션이므로 오르지 않는다. 그 사이 온 같은 사람의 저장 응답은 그대로 쓴다.
 * 저장 요청(주계좌 바꾸기, 알림 저장 등)은 보낼 때 이 번호를 적어 두고, 응답이 왔을 때 번호가 다르면(그사이 로그아웃이나 다른 계정 로그인)
 * 그 응답을 화면 캐시에 넣지 않는다(docs/frontend.md 「실제 API로 바꿀 때」 4번 「이전 세션의 응답을 버린다」).
 * 토큰 재발급(API-USR-12, renewTokensIf)은 같은 세션이라 번호를 올리지 않는다.
 */
let generation = 0;

export function sessionGeneration(): number {
  return generation;
}

const sessionListeners = new Set<() => void>();

/** 로그인, 로그아웃으로 세션 번호가 바뀔 때 부른다(가입 메모리 지우기 등). 돌려준 함수로 그만 듣는다 */
export function onSessionChange(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

function bumpGeneration(): void {
  generation += 1;
  for (const listener of sessionListeners) listener();
}

/**
 * 토큰 저장과 지우기를 한 줄로 세운다. 하나가 끝난 뒤 다음 것을 한다.
 * 늦게 온 가입 토큰 저장이 그사이 끝난 다른 계정 로그인 저장을 덮지 않게, 「차례 번호 확인 + 저장」을 다른 저장과 겹치지 않게 한다(PR #37 코드레빗)
 */
let writing: Promise<unknown> = Promise.resolve();

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const next = writing.then(work, work);
  writing = next.catch(() => undefined);
  return next;
}

const withMark = (tokens: TokenPair, pending: boolean): StoredTokens => (pending ? { ...tokens, pending: true } : tokens);

async function writeTokens(tokens: TokenPair, status: Me['status']): Promise<void> {
  const state = await session();
  const stored = withMark(tokens, status === 'PENDING');
  await storage.set(SESSION_KEYS.tokens, JSON.stringify(stored));
  state.tokens = stored;
  bumpGeneration();
}

async function removeTokens(): Promise<void> {
  const state = await session();
  await storage.remove(SESSION_KEYS.tokens);
  state.tokens = null;
  bumpGeneration();
}

/** 로그인(API-USR-11), 카카오 로그인(API-USR-14) 성공 때 새 토큰으로 바꾼다. status 는 서버가 같이 준 계정 상태. 토큰 재발급은 renewTokensIf */
export function saveTokens(tokens: TokenPair, status: Me['status']): Promise<void> {
  return inTurn(() => writeTokens(tokens, status));
}

/**
 * 보낼 때 적어 둔 세션 차례 번호(expected)가 저장하는 순간에도 같을 때만 저장한다. 같지 않으면 저장하지 않고 false.
 * 가입(API-USR-05, 08)처럼 응답이 늦게 오는 동안 다른 계정으로 로그인했을 수 있는 저장에 쓴다. 번호 확인과 저장 사이에 다른 저장이 끼지 않는다
 */
export function saveTokensIf(expected: number, tokens: TokenPair, status: Me['status']): Promise<boolean> {
  return inTurn(async () => {
    if (generation !== expected) return false;
    await writeTokens(tokens, status);
    return true;
  });
}

/**
 * 토큰 재발급(API-USR-12)으로 받은 토큰으로 바꾼다. 같은 세션이라 차례 번호를 올리지 않고 듣는 곳에도 알리지 않는다. 가입 대기 표시도 그대로 둔다.
 * expected 는 재발급을 보낼 때의 차례 번호. 그사이 로그아웃이나 다른 로그인으로 달라졌으면 바꾸지 않고 false.
 * 서버는 이미 옛 토큰을 버렸으므로 메모리부터 바꾸고, 기기 저장소에 못 적어도 이 실행 동안은 새 토큰으로 이어 간다(다음 재발급 때 다시 적는다)
 */
export function renewTokensIf(expected: number, tokens: TokenPair): Promise<boolean> {
  return inTurn(async () => {
    const state = await session();
    if (generation !== expected) return false;
    state.tokens = withMark(tokens, state.tokens?.pending === true);
    try {
      await storage.set(SESSION_KEYS.tokens, JSON.stringify(state.tokens));
    } catch {
      // 위 설명대로 메모리의 새 토큰으로 이어 간다
    }
    return true;
  });
}

/**
 * 로그아웃, 세션 끝(SESSION_REPLACED) 때 토큰만 지운다. 기기 번호는 기기에 남긴다.
 * 기기 저장소에서 먼저 지우고, 된 뒤에 메모리 토큰을 지운다. 저장소 지우기가 실패하면 메모리 토큰이 남아서
 * 다시 로그아웃할 때 API-USR-13 에 토큰을 붙여 보낼 수 있다(지운 척하고 다음 실행 때 저장소에서 다시 읽히는 일을 막는다)
 */
export function clearTokens(): Promise<void> {
  return inTurn(removeTokens);
}

/**
 * 세션 차례 번호가 expected 와 같을 때만 지운다. 늦게 온 실패 응답(가입 기한 지남 등)이 그사이 로그인한 다른 계정의 토큰을 지우지 않게 한다.
 * 지웠으면 true, 세션이 이미 바뀌어 그대로 두었으면 false
 */
export function clearTokensIf(expected: number): Promise<boolean> {
  return inTurn(async () => {
    if (generation !== expected) return false;
    await removeTokens();
    return true;
  });
}
