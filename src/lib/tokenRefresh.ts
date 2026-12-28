// 토큰 재발급(API-USR-12), 주인 탁유진 (4.1.4, 명세 v0.6.60)
// 요청 층(src/api/client.ts)이 부르는 로그인 정보(AuthSource)를 여기서 만든다. 앱 시작 때 sessionSetup.ts 가 등록한다.
// 서버는 재발급할 때마다 갱신 토큰도 새로 주고 옛것은 바로 버린다(유예 없음). 같은 토큰으로 두 번 부르면 둘째가 401 이라 한 번에 하나만 부른다.
// 만료 시각을 보고 미리 재발급하지 않는다. 휴대폰 시계가 틀릴 수 있어 서버의 TOKEN_EXPIRED 만 믿는다.
// 토큰은 로그와 오류 객체에 넣지 않는다. 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭과 React Native 를 쓰지 않는다.

import { apiError, type AuthSource, isApiError, notRenewed, type RequestAuth } from '../api/client.ts';
import type { ApiError, TokenPair } from '../types/index.ts';
import { currentLogin, isTokenPair, renewTokensIf, sessionGeneration } from './session.ts';
import { reportSessionEnd, reportSignupIncomplete } from './sessionEnd.ts';

/** API-USR-12 를 부르는 함수(src/api/auth.ts refreshTokens). 테스트는 가짜를 넘긴다 */
export type SendRefresh = (refreshToken: string) => Promise<{ tokens: TokenPair }>;

/** 그사이 로그아웃하거나 다른 계정으로 로그인해 다시 보내지 않음(앱 안 코드). 401 이 아니라서 화면이 새 로그인을 끝내지 않는다 */
const sessionChanged = () => apiError('SESSION_CHANGED', '요청을 처리하지 못했어요.', 0);

/** 재발급이 403 이어도 로그인이 끝난 것 */
const CLOSED_ACCOUNT: ReadonlySet<string> = new Set(['ACCOUNT_WITHDRAWN', 'ACCOUNT_SUSPENDED']);

/**
 * 재발급 실패가 로그인이 끝난 것이면 화면이 이미 아는 코드로 바꾼 오류, 아니면 null.
 * 옛 갱신 토큰은 명세가 REFRESH_TOKEN_INVALID, 서버 코드가 UNAUTHENTICATED 라 401 은 코드와 상관없이 끝난 것으로 본다(src/api/MISSING.md)
 */
export function endedByRefresh(error: ApiError): ApiError | null {
  const known = (code: string, status: number) => withTrace(apiError(code, error.message, status), error);
  if (error.code === 'SESSION_REPLACED') return known('SESSION_REPLACED', 401);
  if (error.status === 410) return known('SIGNUP_EXPIRED', 410);
  if (error.status === 401 || (error.status === 403 && CLOSED_ACCOUNT.has(error.code))) return known('UNAUTHENTICATED', 401);
  return null;
}

/**
 * 로그인은 그대로인데 재발급만 못 함. 연결 끊김, 시간 초과, 429, 5xx 는 그 오류 그대로 화면에 준다.
 * 404 같은 나머지는 바꿔 준다. 그대로 주면 화면이 자기가 부른 것(약속, 송금)이 없다는 답으로 읽는다
 */
function passingFailure(error: ApiError): ApiError {
  const { code, message, status } = error;
  const readable = status === 0 || status === 429 || status >= 500;
  return withTrace(readable ? apiError(code, message, status) : notRenewed(), error);
}

/** 재발급 응답의 나머지 값(fieldErrors, details)은 화면이 부른 요청의 것이 아니라 넘기지 않는다 */
function withTrace(error: ApiError, from: ApiError): ApiError {
  return from.traceId === undefined ? error : { ...error, traceId: from.traceId };
}

/** client.ts 에 등록할 로그인 정보를 만든다 */
export function createAuthSource(sendRefresh: SendRefresh): AuthSource {
  /** 도는 재발급. 같은 세션의 요청은 모두 이것을 기다린다 */
  let running: { generation: number; result: Promise<RequestAuth> } | null = null;

  async function refresh(refreshToken: string, generation: number): Promise<RequestAuth> {
    let tokens: unknown;
    try {
      tokens = (await sendRefresh(refreshToken))?.tokens;
    } catch (error) {
      // 기다리는 사이 세션이 바뀌었으면 앞 세션의 실패로 새 세션을 건드리지 않는다
      if (sessionGeneration() !== generation) throw sessionChanged();
      const failure = isApiError(error) ? error : notRenewed();
      const ended = endedByRefresh(failure);
      if (!ended) throw passingFailure(failure);
      reportSessionEnd({ generation, replaced: ended.code === 'SESSION_REPLACED', signupExpired: ended.code === 'SIGNUP_EXPIRED' });
      throw ended;
    }
    if (!isTokenPair(tokens)) throw notRenewed();
    if (!(await renewTokensIf(generation, tokens))) throw sessionChanged();
    return { accessToken: tokens.accessToken, generation };
  }

  /** 이 세션의 재발급이 돌고 있으면 같이 기다리고, 없으면 시작한다. 앞 세션의 재발급이 아직 돌아도 새 세션은 제 것을 시작한다 */
  function refreshOnce(refreshToken: string, generation: number): Promise<RequestAuth> {
    if (running?.generation === generation) return running.result;
    const mine = { generation, result: refresh(refreshToken, generation) };
    running = mine;
    const done = () => {
      if (running === mine) running = null;
    };
    mine.result.then(done, done);
    return mine.result;
  }

  async function renew(used: RequestAuth): Promise<RequestAuth> {
    const login = await currentLogin();
    if (!login || login.generation !== used.generation) throw sessionChanged();
    // 늦게 온 만료: 다른 요청이 이미 재발급을 받아 두었으면 그 토큰으로 다시 보낸다
    if (login.tokens.accessToken !== used.accessToken) return { accessToken: login.tokens.accessToken, generation: login.generation };

    return refreshOnce(login.tokens.refreshToken, used.generation);
  }

  return {
    read: async () => {
      const login = await currentLogin();
      return login && { accessToken: login.tokens.accessToken, generation: login.generation };
    },
    renew,
    assertCurrent: ({ generation }) => {
      if (sessionGeneration() !== generation) throw sessionChanged();
    },
    onSessionEnded: (used, code) => reportSessionEnd({ generation: used.generation, replaced: code === 'SESSION_REPLACED' }),
    onSignupIncomplete: (used) => reportSignupIncomplete(used.generation),
  };
}
