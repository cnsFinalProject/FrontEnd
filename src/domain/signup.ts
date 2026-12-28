// 가입(F1b) 규칙과 오류 나누기, 주인 탁유진
// 아이디: API-USR-01, 02 「4~20자, 영문 소문자와 숫자」. 비밀번호 규칙은 passwordRules.ts(F-USR-01).
// 서버 오류 코드(API-USR-02, 04, 05)를 피그마 F1b 알림창(a2~a8)이나 갈 곳으로 바꾼다. 화면은 이 결과만 보고 움직인다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

export const LOGIN_ID_MIN = 4;
export const LOGIN_ID_MAX = 20;

/** 아이디 칸 아래 빨강 글(피그마에 없어 새로 지음) */
export const LOGIN_ID_RULE_TEXT = '4~20자, 영문 소문자와 숫자로 써 주세요';
/** API-USR-01 이 쓸 수 있다고 한 아이디(피그마 F1b s1 초록 글) */
export const LOGIN_ID_OK_TEXT = '쓸 수 있는 아이디예요';
/** 가입 요청(API-USR-02)을 받아 s1 칸을 잠근 뒤 아이디 아래 초록 글(PR #36 리뷰, 진성민) */
export const LOGIN_ID_LOCKED_TEXT = '이 아이디로 가입하고 있어요';
/** 비밀번호 확인이 다를 때(F1h 이어서와 같은 글) */
export const PASSWORD_MISMATCH_TEXT = '비밀번호와 달라요, 다시 입력해 주세요';
/** 가입 요청 30분이 지남(SIGNUP_EXPIRED). 12.18 결정: 토스트 뒤 s1 처음부터 */
export const SIGNUP_EXPIRED_TOAST = '가입 시간이 지났어요, 처음부터 다시 해 주세요';

export function isLoginIdValid(loginId: string): boolean {
  return new RegExp(`^[a-z0-9]{${LOGIN_ID_MIN},${LOGIN_ID_MAX}}$`).test(loginId);
}

/** 칸에 넣은 아이디 다듬기: 앞뒤 빈칸을 지운다(대문자는 바꾸지 않고 규칙 글로 알린다) */
export function trimLoginId(raw: string): string {
  return raw.trim();
}

/** 가입 단계(피그마 F1b s1~s5) */
export type SignupStep = 'account' | 'terms' | 'guide' | 'identity' | 'done';

export const SIGNUP_STEPS: readonly SignupStep[] = ['account', 'terms', 'guide', 'identity', 'done'];

/** StepCard 머리 「n / 5」의 n 과 구역 이름(피그마 F1b 긴 화면) */
export const SIGNUP_STEP_TITLE: Record<SignupStep, string> = {
  account: '아이디와 비밀번호 만들기',
  terms: '약관 동의',
  guide: '본인인증 안내',
  identity: '본인인증',
  done: '인증 완료',
};

export function signupStepIndex(step: SignupStep): number {
  return SIGNUP_STEPS.indexOf(step) + 1;
}

/** 위 진행바 「1 가입 2 주계좌 3 PIN」(F1b 는 모두 1 가입) */
export const ONBOARDING_BAR = ['가입', '주계좌', 'PIN'] as const;

/** 뒤로 가기: 앞 단계. s1 과 s5 는 화면을 나간다(null) */
export function previousStep(step: SignupStep): SignupStep | null {
  if (step === 'terms') return 'account';
  if (step === 'guide') return 'terms';
  if (step === 'identity') return 'guide';
  return null;
}

/** API-USR-02 가입 시작 실패 → 할 일 */
export type SignupStartFailure = 'a5' | 'a6' | 'confirm' | 'toast';

export function signupStartFailure(code: string | undefined): SignupStartFailure {
  if (code === 'LOGIN_ID_TAKEN') return 'a5';
  if (code === 'PASSWORD_POLICY') return 'a6';
  if (code === 'PASSWORD_CONFIRM_MISMATCH') return 'confirm';
  return 'toast';
}

/**
 * 가입 요청 토큰(API-USR-04, 05 에 직접 싣는 것)이 만료됨(gateway 401 TOKEN_EXPIRED). 재발급하지 않는다:
 * 서버가 이 토큰의 액세스와 갱신 만료를 가입 요청 기한과 같은 30분으로 준다(user-service issueSignupTokens). 그래서 가입 기한 지남과 같다.
 * identityUnsure = 이 가입 요청의 본인인증 확인(API-USR-05)이 결과 모름(a8)으로 끝난 적이 있음. 가입 대기 계정이 이미 생겼을 수 있어
 * 처음부터 시키지 않고 로그인으로 잇는다
 */
function expiredTicket(identityUnsure: boolean): 'expired' | 'lost' {
  return identityUnsure ? 'lost' : 'expired';
}

/** API-USR-04 약관 동의 실패 → 할 일 */
export type TermsFailure = 'expired' | 'lost' | 'reload' | 'toast';

export function termsFailure(code: string | undefined, identityUnsure = false): TermsFailure {
  if (code === 'TOKEN_EXPIRED') return expiredTicket(identityUnsure);
  if (code === 'SIGNUP_EXPIRED') return 'expired';
  // 401 은 이미 끝난 가입 요청 토큰(명세): 앞 본인인증이 서버에서는 성공했을 수 있어 API-USR-05 처럼 로그인으로 잇는다(PR #36 승인 글)
  if (code === 'UNAUTHENTICATED') return 'lost';
  // 약관 버전이 바뀜: 목록을 다시 받아 다시 동의(서버 글 토스트)
  if (code === 'TERMS_VERSION_MISMATCH' || code === 'TERMS_REQUIRED') return 'reload';
  return 'toast';
}

/**
 * API-USR-05 본인인증 확인 실패 → 할 일(피그마 F1b s4, a8 「다시 확인하기」 결과).
 * - unknown: 서버가 결과를 확인하지 못함(포트원 503, 연결 끊김, 시간 초과) → a8, 같은 ID 로 다시 조회
 * - lost: 앞 요청이 이미 성공해 가입 요청 토큰이 끝났을 수 있음(401) → 로그인으로 이어가기
 * - terms: 약관 동의가 없음 → s2
 */
export type IdentityFailure = 'a2' | 'a3' | 'a4' | 'a5' | 'a8' | 'expired' | 'lost' | 'terms' | 'toast';

const RESULT_UNKNOWN = new Set(['UPSTREAM_UNAVAILABLE', 'NETWORK_ERROR', 'TIMEOUT', 'HTTP_502', 'HTTP_503', 'HTTP_504']);

export function identityFailure(code: string | undefined, identityUnsure = false): IdentityFailure {
  if (code === undefined) return 'toast';
  if (code === 'TOKEN_EXPIRED') return expiredTicket(identityUnsure);
  if (RESULT_UNKNOWN.has(code)) return 'a8';
  if (code === 'IDENTITY_NOT_VERIFIED') return 'a2';
  if (code === 'UNDERAGE') return 'a3';
  if (code === 'DUPLICATE_IDENTITY') return 'a4';
  if (code === 'LOGIN_ID_TAKEN') return 'a5';
  if (code === 'SIGNUP_EXPIRED') return 'expired';
  if (code === 'UNAUTHENTICATED') return 'lost';
  // 서버는 가입 대기 계정을 만들었는데 앱이 토큰을 저장하지 못함: 같은 요청을 다시 보내지 않고 로그인으로 잇는다
  if (code === 'SESSION_SAVE_FAILED') return 'lost';
  if (code === 'TERMS_REQUIRED') return 'terms';
  return 'toast';
}

/** a4 본문의 가린 아이디. 서버 details.maskedLoginId 가 없으면 아이디 없이 쓴다 */
export function duplicateBody(maskedLoginId: string | undefined): string {
  const head = '한 사람은 계정을 하나만 만들 수 있어요.';
  return maskedLoginId ? `${head}\n아이디 ${maskedLoginId}로 로그인해 주세요.` : `${head}\n가입한 아이디로 로그인해 주세요.`;
}

// ─── 가입 마무리(F1c 주계좌, F1d PIN) ───

/** 가입 대기(PENDING) 7일이 지남(SIGNUP_EXPIRED). F1g 와 같은 글(loginForm SIGNUP_EXPIRED_TEXT) */
export const PENDING_EXPIRED_TOAST = '가입 기한이 지났어요. 회원가입을 처음부터 해 주세요';
/** 가입 전용 토큰이 끝났거나(401) 저장하지 못함. 로그인하면 남은 단계부터 이어간다(PENDING → F1c, ACTIVE → 홈) */
export const SIGNUP_LOST_TOAST = '로그인해서 이어 주세요';

/** F1d 가입 완료 응답을 못 받음(결과 모름). 다시 보내지 않고 로그인으로 확인한다(마쳤으면 홈, 아니면 F1c 부터) */
export const FINISH_UNKNOWN_TOAST = '가입이 끝났는지 확인하지 못했어요';

/** F1d 보내는 사이 다른 계정으로 로그인함(SIGNUP_SUPERSEDED). 그 계정 세션을 그대로 둔다 */
export const FINISH_SUPERSEDED_TOAST = '다른 계정으로 로그인해서 가입을 멈췄어요';

/** 응답을 못 받아 서버에서 됐는지 모르는 오류(서버가 「못 했다」고 답한 503 은 빼고) */
const FINISH_UNKNOWN = new Set(['NETWORK_ERROR', 'TIMEOUT', 'HTTP_502', 'HTTP_504']);
/** 고른 계좌나 동의가 서버와 맞지 않음(후보가 바뀜, 약관 버전이 바뀜). F1c 는 다시 읽은 후보가 남아 있을 때만 띄운다 */
export const ACCOUNT_AGAIN_TOAST = '주계좌를 다시 골라 주세요';
/** 오픈뱅킹 약관 버전이 바뀜(CONSENT_REQUIRED). F1c 로 돌아가 바뀐 약관만 다시 동의 */
export const CONSENT_AGAIN_TOAST = '약관이 바뀌었어요, 다시 동의해 주세요';

/**
 * F1c 주계좌 후보(API-USR-06)를 못 받았을 때.
 * a2 = 은행 답이 늦음(503, 연결 끊김, 시간 초과), expired = 가입 기한 지남, lost = 로그인부터,
 * replaced = 다른 기기에서 로그인해 끊김(F1a a2), toast = 그 밖(서버 글)
 */
export function accountLoadFailure(code: string | undefined): 'a2' | 'expired' | 'lost' | 'replaced' | 'toast' {
  if (!code || RESULT_UNKNOWN.has(code)) return 'a2';
  if (code === 'SIGNUP_EXPIRED') return 'expired';
  if (code === 'UNAUTHENTICATED') return 'lost';
  if (code === 'SESSION_REPLACED') return 'replaced';
  return 'toast';
}

/**
 * F1c 에 들어와 후보가 0개일 때 계좌 등록(API-TR-11 SIGNUP)을 저절로 보낼 차례인지.
 * - loaded: 들어온 뒤 후보를 새로 읽어 성공함. 읽는 중이거나 실패했으면 false
 * - used: 이 화면에서 이미 등록을 보냈거나 계좌를 한 번이라도 보였음. 저절로 보내는 것은 들어와서 한 번뿐이다
 */
export function shouldRegisterByItself({ loaded, count, used }: { loaded: boolean; count: number; used: boolean }): boolean {
  return loaded && count === 0 && !used;
}

/** F1c s1 계좌 자리: account 계좌 타일, loading 도는 표시, loadFailed 「다시 불러오기」, none 계좌가 없음(「계좌 등록」) */
export type AccountSpot = 'account' | 'loading' | 'loadFailed' | 'none';

/** registering 은 계좌 등록을 보내는 중(보내기 직전 포함), reading 은 후보를 읽는 중, failed 는 마지막 후보 읽기가 실패함 */
export function accountSpot({ count, registering, reading, failed }: { count: number; registering: boolean; reading: boolean; failed: boolean }): AccountSpot {
  if (count > 0) return 'account';
  if (registering || reading) return 'loading';
  return failed ? 'loadFailed' : 'none';
}

/** F1c 에 띄울 알림창 하나. 등록하는 동안에는 없고, 등록 실패(a3)와 은행 답이 늦음(a2)이 같이 있으면 a3 만 */
export function accountDialog({ registering, registerFailed, slow }: { registering: boolean; registerFailed: boolean; slow: boolean }): 'a2' | 'a3' | null {
  if (registering) return null;
  if (registerFailed) return 'a3';
  return slow ? 'a2' : null;
}

/**
 * F1d 가입 완료(API-USR-08) 실패.
 * a1 = 쉬운 PIN(서버 판단), a2 = 두 PIN 이 다름, account = 계좌가 후보가 아님(F1c 로), consent = 동의 버전이 바뀜(F1c 로), expired, lost,
 * unknown = 응답을 못 받아 결과를 모름(연결 끊김, 시간 초과). 다시 보내지 않고 로그인으로 확인한다(이슈 #35 「결과를 모르면 다시 보내지 않는다」, PR #37 코드레빗),
 * superseded = 보내는 사이 다른 계정으로 로그인함, a4 = 그 밖(서버가 못 마쳤다고 답한 503 등, 「다시 시도」).
 * status 는 HTTP 상태(ApiError.status). 502, 504 는 본문 코드와 상관없이 unknown
 */
export function finishFailure(
  code: string | undefined,
  status?: number,
): 'a1' | 'a2' | 'account' | 'consent' | 'expired' | 'lost' | 'unknown' | 'superseded' | 'a4' {
  if (code && FINISH_UNKNOWN.has(code)) return 'unknown';
  // Gateway 가 502, 504 본문에 코드(UPSTREAM_UNAVAILABLE 등)를 실어 보내도 결과를 모르는 것은 같다. 코드보다 HTTP 상태로 먼저 가른다.
  // 서버가 못 마쳤다고 분명히 답한 503 은 그대로 a4(「다시 시도」)다(PR #37 코드레빗)
  if (status === 502 || status === 504) return 'unknown';
  // 401 은 본문 코드가 없어도(HTTP_401) 가입 전용 토큰이 끝난 것: 같은 요청을 다시 보내지 않고 로그인으로 잇는다(PR #37 코드레빗)
  if (status === 401) return 'lost';
  switch (code) {
    case 'SIGNUP_SUPERSEDED':
      return 'superseded';
    case 'PIN_POLICY':
      return 'a1';
    case 'PIN_CONFIRM_MISMATCH':
      return 'a2';
    case 'ACCOUNT_NOT_CANDIDATE':
    case 'ACCOUNT_OWNER_MISMATCH':
      return 'account';
    case 'CONSENT_REQUIRED':
      return 'consent';
    case 'SIGNUP_EXPIRED':
      return 'expired';
    case 'UNAUTHENTICATED':
    case 'SESSION_SAVE_FAILED':
    case 'ONBOARDING_INCOMPLETE':
      return 'lost';
    // PIN 을 보낼 주소가 https 가 아님(앱 설정 잘못, src/lib/secureTransport.ts). 보내기 전에 막아서 다시 시도해도 안전한 a4 다
    case 'INSECURE_API_BASE':
      return 'a4';
    default:
      return 'a4';
  }
}
