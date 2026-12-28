// 내 정보(user) 목업 데이터 · 주인: 탁유진 (getMe 목업만 진성민이 먼저 만듦, 아래 src/api/user.ts 머리말 참고)
// 모양: API 명세 초안 v0.6.15 Me(API-USR-19). 목업에는 로그인한 사람이 없어서 연결을 시작하는 박도윤으로 둔다.
// 12.17 내 정보 묶음(F10a, F10b, F10c): 주계좌 후보(API-USR-06), 주계좌 바꾸기(07), 카카오 연동(15) 목업을 더했다.
// 바꾼 주계좌와 카카오 연동은 앱을 다시 켜기 전까지 목업 안에 남는다(getMe 가 바뀐 값을 준다). 처음으로는 resetUserMock.
// 명세 v0.6.35(12-18): F10b 는 계좌 등록(API-TR-11 CHANGE)이 끝나야 새 계좌가 후보(API-USR-06 CHANGE)에 생긴다.
// 목업도 같다: 등록 전 CHANGE 후보는 빈 목록, 등록 뒤에는 새솔저축은행(B). 등록은 MOCK 모드라 웹뷰 없이 바로 끝난다(registered=true).
// 12.18 가입 마무리(F1c, F1d): 가입 후보(SIGNUP)는 미리 등록된 주계좌 1개(명세 API-USR-06), 가입 완료(API-USR-08) 목업을 더했다.
// 12.28 「가입 때 등록된 계좌 없음」 스위치를 켜면 가입 후보도 계좌 등록(API-TR-11 SIGNUP)을 한 뒤에만 생긴다(F1c 앞 계좌 등록).
// 이 목업에서 가입한 사람(signup.ts mockSignupPerson)으로 로그인해 있으면 내 정보는 그 사람으로 준다(가입 대기면 PENDING).
// 가입하다가 박도윤(doyun_park)으로 로그인하면 박도윤으로 준다(auth.ts mockCurrentLoginId, PR #37 리뷰).
// 주계좌, 카카오 연동, 계좌 등록(CHANGE)은 아이디마다 따로 둔다. 두 계정을 번갈아 로그인해도 서로의 값을 덮지 않는다(PR #37 코드레빗, #39 진성민님 리뷰).
// 「주계좌 없음」 스위치로 가입 대기인 박도윤이 가입 완료(F1d)를 마치면, 새로 고치기 전까지는 스위치가 켜져 있어도 ACTIVE 로 준다(auth.ts mockDoyunPending).
// 12.19 PIN(F1i, F1j, F10g): 내 정보의 틀린 횟수와 잠김(pinFailedCount, pinLocked)은 PIN 목업(pin.ts)이 계정마다 준다. 가입 완료 때 정한 PIN 도 거기에 둔다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { pinProblem } from '../../../domain/pinRules.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  AccountCandidatePurpose,
  AccountCandidates,
  AccountRegistrationRequest,
  AccountRegistrationResponse,
  AccountView,
  CompleteSignupRequest,
  CompleteSignupResponse,
  KakaoLinkRequest,
  KakaoLinkResponse,
  Me,
  SetPrimaryAccountRequest,
  SetPrimaryAccountResponse,
} from '../../../types/index.ts';
import { markMockDoyunSignedUp, mockCurrentLoginId, mockDoyunPending, setMockKakaoOwner } from './auth.ts';
import { DOYUN } from './people.ts';
import { mockPinStatus, setMockPin } from './pin.ts';
import { activateMockSignupPerson, MOCK_OPENBANKING_TERMS, mockSignupPerson } from './signup.ts';

/** 박도윤의 처음 주계좌. 계좌번호는 가린 값만 */
const doyunMainAccount: AccountView = {
  accountRef: 'acc-doyun-01',
  bankCode: '088',
  bankName: '모의은행',
  productName: '모의은행 입출금',
  maskedNumber: '110-***-***482',
};

/** 바꿀 수 있는 다른 본인 계좌(피그마 F10b s2 「새솔저축은행 3021-**-77104」) */
const doyunSavingsAccount: AccountView = {
  accountRef: 'acc-doyun-02',
  bankCode: '050',
  bankName: '새솔저축은행',
  productName: '새솔저축은행 입출금',
  maskedNumber: '3021-**-77104',
};

/** 본인 명의 계좌 전체(목업 DB). 후보는 여기서 지금 주계좌를 뺀다 */
const doyunAccounts: readonly AccountView[] = [doyunMainAccount, doyunSavingsAccount];

/** 가입을 마친 박도윤 */
export const doyunMe: Me = {
  userId: 1,
  loginId: DOYUN.loginId,
  status: 'ACTIVE',
  nextStep: 'NONE',
  name: DOYUN.name,
  phoneMasked: '010-****-1234',
  birthDate: '1990-05-12',
  primaryAccount: doyunMainAccount,
  pinSet: true,
  pinLocked: false,
  kakaoLinked: false,
  pinFailedCount: 0,
};

/** 계정 하나의 바뀐 값(주계좌, 카카오 연동, 계좌 등록). 처음 값은 doyunMe 와 같다 */
type AccountState = {
  primaryAccountRef: string;
  kakaoLinked: boolean;
  /** API-TR-11(CHANGE)로 다른 은행 계좌를 등록했는지. 등록 전에는 CHANGE 후보가 없다(명세 v0.6.35) */
  changeRegistered: boolean;
  /** API-TR-11(SIGNUP)로 계좌를 등록했는지. 「가입 때 등록된 계좌 없음」 스위치에서만 본다 */
  signupRegistered: boolean;
};

/** 목업 안에서 바뀐 값. 키는 로그인 아이디 */
const userMock = new Map<string, AccountState>();

/** 바꾼 주계좌, 카카오 연동, 계좌 등록을 처음으로 되돌린다(테스트, 개발 패널) */
export function resetUserMock(): void {
  userMock.clear();
}

/** 그 아이디의 값. 처음 읽으면 처음 값으로 만든다. 아무도 로그인하지 않았으면 박도윤(목업의 기본 계정) */
function stateOf(loginId: string | null): AccountState {
  const key = loginId ?? DOYUN.loginId;
  let found = userMock.get(key);
  if (!found) {
    found = { primaryAccountRef: doyunMainAccount.accountRef, kakaoLinked: doyunMe.kakaoLinked, changeRegistered: false, signupRegistered: false };
    userMock.set(key, found);
  }
  return found;
}

/** 지금 로그인한 계정의 값 */
function currentState(): AccountState {
  return stateOf(mockCurrentLoginId());
}

function primaryOf(state: AccountState): AccountView {
  return doyunAccounts.find((account) => account.accountRef === state.primaryAccountRef) ?? doyunMainAccount;
}

/**
 * 「주계좌 없음」 스위치: 본인인증까지 하고 주계좌를 고르지 않은 가입 대기(PENDING).
 * Me.nextStep 은 PENDING 이면 ACCOUNT, primaryAccount 는 null(F2a a0)
 */
export function mockMe(flags: DevFlags): Me {
  // 「이하린 알림함」 스위치는 부르는 이름만 바꾼다(로그인한 아이디와 계좌는 그대로)
  const name = flags.inboxBorrower ? { name: '이하린' } : null;
  return { ...baseMe(flags), ...name, ...mockPinStatus(flags) };
}

/**
 * 그 아이디의 생년월일(PIN 규칙 검사용). 이 목업에서 가입한 사람이면 그 사람, 아니면(null 포함) 기본 계정 박도윤.
 * PIN 바꾸기와 다시 정하기는 요청을 보낸 때의 계정으로 읽는다: 응답을 기다리는 사이 계정이 바뀌어도 그 계정의 생일로 보지 않게(PR #52 코드레빗)
 */
export function mockBirthDateOf(loginId: string | null): string | null {
  const person = mockSignupPerson(loginId);
  return person ? person.birthDate : doyunMe.birthDate;
}

/** PIN 틀린 횟수를 뺀 내 정보 */
function baseMe(flags: DevFlags): Me {
  // 로그인한 아이디의 가입자만(signup.ts 가 아이디로 찾는다)
  const person = mockSignupPerson();
  const state = currentState();
  if (person) {
    const who = { ...doyunMe, loginId: person.loginId, name: person.name, birthDate: person.birthDate, phoneMasked: person.phoneMasked };
    if (!person.active) return { ...who, status: 'PENDING', nextStep: 'ACCOUNT', primaryAccount: null, pinSet: false, kakaoLinked: false };
    return { ...who, primaryAccount: primaryOf(state), kakaoLinked: state.kakaoLinked };
  }
  // 카카오 연동값은 스위치와 상관없이 목업에 저장된 값을 쓴다(F10c 에서 연결한 뒤 다시 읽어도 연결됨)
  if (mockDoyunPending(flags)) {
    return { ...doyunMe, status: 'PENDING', nextStep: 'ACCOUNT', primaryAccount: null, pinSet: false, kakaoLinked: state.kakaoLinked };
  }
  const changed = state.primaryAccountRef !== doyunMainAccount.accountRef || state.kakaoLinked !== doyunMe.kakaoLinked;
  if (!changed) return doyunMe;
  return { ...doyunMe, primaryAccount: primaryOf(state), kakaoLinked: state.kakaoLinked };
}

/**
 * API-USR-06 주계좌 후보. CHANGE 는 그 계정이 계좌 등록(API-TR-11 CHANGE)을 한 뒤에만, 지금 주계좌를 뺀 본인 명의 계좌(F10b s2).
 * 등록 전이나 「바꿀 계좌 없음」이면 빈 목록, 「주계좌 없음」(가입 대기)이면 전부 준다.
 * SIGNUP(F1c)은 미리 등록된 주계좌 1개(명세). 「은행 답이 늦음」이면 UPSTREAM_UNAVAILABLE(503, F1c a2),
 * 「가입 때 등록된 계좌 없음」이면 그 계정(loginId)이 계좌 등록(API-TR-11 SIGNUP)을 한 뒤에만 준다
 */
export function mockAccountCandidates(flags: DevFlags, purpose: AccountCandidatePurpose, loginId: string | null = mockCurrentLoginId()): AccountCandidates {
  if (purpose === 'SIGNUP') {
    if (flags.bankSlow) throw apiError('UPSTREAM_UNAVAILABLE', '은행이 아직 답을 주지 않았어요.', 503);
    if (flags.signupNoAccount && !stateOf(loginId).signupRegistered) return { items: [] };
    return { items: [doyunMainAccount] };
  }
  if (flags.noAccountCandidates) return { items: [] };
  if (mockDoyunPending(flags) && mockSignupPerson() === null) return { items: [...doyunAccounts] };
  const state = currentState();
  if (!state.changeRegistered) return { items: [] };
  return { items: doyunAccounts.filter((account) => account.accountRef !== state.primaryAccountRef) };
}

/**
 * API-TR-11 계좌 등록 시작(MOCK 모드). 웹뷰 없이 바로 registered=true.
 * CHANGE 는 다른 은행 계좌(B)를 등록해 그 뒤 CHANGE 후보에 생긴다. SIGNUP 은 가입 후보(A)가 생긴다. 몇 번 불러도 결과가 같다.
 * sentBy: 요청을 보낸 때 로그인한 아이디. 응답을 기다리는 사이 다른 계정으로 바뀌어도 보낸 계정에만 남긴다(PR #39 코드레빗, 가입 완료 목업과 같음)
 * 「계좌 등록 실패」 스위치면 UPSTREAM_UNAVAILABLE(503) → F10b a2, F1c a3
 */
export function mockRegisterAccount(
  flags: DevFlags,
  body: AccountRegistrationRequest,
  sentBy: string | null = mockCurrentLoginId(),
): AccountRegistrationResponse {
  if (flags.accountRegisterFail) throw apiError('UPSTREAM_UNAVAILABLE', '계좌를 등록하지 못했어요.', 503);
  if (body.purpose === 'CHANGE') stateOf(sentBy).changeRegistered = true;
  else stateOf(sentBy).signupRegistered = true;
  return { mode: 'MOCK', registered: true, authorizeUrl: null, state: null, expiresAt: null };
}

/**
 * API-USR-07 주계좌 바꾸기. 후보(지금 주계좌를 뺀 본인 계좌)가 아니면 ACCOUNT_NOT_CANDIDATE.
 * 가입 대기(「주계좌 없음」)는 이 목업에서 다루지 않는다(가입 F1c 화면 때 더한다)
 */
export function mockSetPrimaryAccount(flags: DevFlags, body: SetPrimaryAccountRequest): SetPrimaryAccountResponse {
  const candidate = mockAccountCandidates(flags, 'CHANGE').items.find((account) => account.accountRef === body.candidateId);
  if (!candidate) throw apiError('ACCOUNT_NOT_CANDIDATE', '고를 수 없는 계좌예요. 목록을 다시 불러와 주세요.', 422);
  currentState().primaryAccountRef = candidate.accountRef;
  return { primaryAccount: candidate, nextStep: 'NONE' };
}

/** API-USR-15 카카오 연동. 「이미 다른 아이디의 카카오」면 KAKAO_ALREADY_LINKED(409) */
export function mockLinkKakao(flags: DevFlags, body: KakaoLinkRequest): KakaoLinkResponse {
  if (flags.kakaoAlreadyLinked) throw apiError('KAKAO_ALREADY_LINKED', '이미 다른 아이디에 연결된 카카오예요.', 409);
  if (!body.authorizationCode) throw apiError('KAKAO_AUTH_FAILED', '카카오 로그인을 확인하지 못했어요.', 400);
  currentState().kakaoLinked = true;
  // 카카오 로그인 목업이 이 아이디로 들어가게 적는다(새로 가입한 사람이 연동해도 다음 카카오 로그인이 그 사람으로, PR #37 코드레빗)
  setMockKakaoOwner(mockCurrentLoginId() ?? DOYUN.loginId);
  return { kakaoLinked: true };
}

/**
 * API-USR-08 가입 완료(F1d). 주계좌, 오픈뱅킹 동의 2개, PIN 을 한 번에 받아 ACTIVE 로 바꾸고 일반 토큰을 준다.
 * 실패하면 가입 대기 그대로. 스위치: 가입 시간 지남(SIGNUP_EXPIRED 410), 가입 마치기 실패(503, F1d a4).
 * 이미 마친 뒤 다시 보내면 401(가입 전용 토큰이 끝남, 명세).
 * sentBy: 요청을 보낸 때 로그인한 아이디(가입 전용 토큰의 주인). 응답이 늦는 사이 다른 계정으로 바뀌어도 보낸 계정만 마친다(PR #37 코드레빗).
 * 가입 대기는 이 목업에서 가입한 사람이거나, 「주계좌 없음」으로 가입 대기인 박도윤뿐이다. 그 밖의 아이디는 401.
 * null(새로 고쳐 목업의 로그인 기록이 비었는데 앱은 저장된 토큰으로 로그인해 있음)은 내 정보 목업(mockMe, stateOf)과 같이 기본 계정 박도윤으로 본다
 */
export function mockCompleteSignup(flags: DevFlags, body: CompleteSignupRequest, sentBy: string | null = mockCurrentLoginId()): CompleteSignupResponse {
  const person = mockSignupPerson(sentBy);
  const isDoyun = (sentBy ?? DOYUN.loginId) === DOYUN.loginId;
  if (!person && !(isDoyun && mockDoyunPending(flags))) throw apiError('UNAUTHENTICATED', '로그인 정보를 확인하지 못했어요.', 401);
  if (person?.active) throw apiError('UNAUTHENTICATED', '로그인 정보를 확인하지 못했어요.', 401);
  if (flags.signupExpired) throw apiError('SIGNUP_EXPIRED', '가입 기한이 지났어요.', 410);
  // 생년월일 검사는 가입한 사람이면 그 사람, 「주계좌 없음」 박도윤이면 박도윤 생년월일로(PR #37 코드레빗)
  const birthDate = person ? person.birthDate : doyunMe.birthDate;
  if (!/^\d{6}$/.test(body.pin) || pinProblem(body.pin, birthDate) !== null) {
    throw apiError('PIN_POLICY', '쓸 수 없는 PIN 이에요.', 422);
  }
  if (body.pin !== body.pinConfirm) throw apiError('PIN_CONFIRM_MISMATCH', 'PIN 이 서로 달라요.', 422);
  const candidate = mockAccountCandidates(flags, 'SIGNUP', sentBy).items.find((account) => account.accountRef === body.candidateId);
  if (!candidate) throw apiError('ACCOUNT_NOT_CANDIDATE', '고를 수 없는 계좌예요.', 422);
  for (const terms of MOCK_OPENBANKING_TERMS) {
    const agreed = body.consents.find((item) => item.termsId === terms.termsId);
    if (!agreed || agreed.version !== terms.version) throw apiError('CONSENT_REQUIRED', '은행 연결 동의가 필요해요.', 422);
  }
  if (flags.signupFinishFail) throw apiError('UPSTREAM_UNAVAILABLE', '가입을 마치지 못했어요.', 503);
  stateOf(sentBy).primaryAccountRef = candidate.accountRef;
  setMockPin(sentBy, body.pin);
  if (person) activateMockSignupPerson(person.loginId);
  else markMockDoyunSignedUp();
  const time = { accessTokenExpiresAt: '2027-02-19T10:15:00+09:00', refreshTokenExpiresAt: '2027-02-19T10:30:00+09:00' };
  return { status: 'ACTIVE', tokens: { accessToken: 'mock-active-token', refreshToken: 'mock-active-refresh', ...time } };
}
