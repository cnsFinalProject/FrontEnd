// 내 정보(user) 목업 데이터 · 주인: 탁유진 (getMe 목업만 진성민이 먼저 만듦, 아래 src/api/user.ts 머리말 참고)
// 모양: API 명세 초안 v0.6.15 Me(API-USR-19). 목업에는 로그인한 사람이 없어서 연결을 시작하는 박도윤으로 둔다.
// 12.17 내 정보 묶음(F10a, F10b, F10c): 주계좌 후보(API-USR-06), 주계좌 바꾸기(07), 카카오 연동(15) 목업을 더했다.
// 바꾼 주계좌와 카카오 연동은 앱을 다시 켜기 전까지 목업 안에 남는다(getMe 가 바뀐 값을 준다). 처음으로는 resetUserMock.
// 명세 v0.6.35(12-18): F10b 는 계좌 등록(API-TR-11 CHANGE)이 끝나야 새 계좌가 후보(API-USR-06 CHANGE)에 생긴다.
// 목업도 같다: 등록 전 CHANGE 후보는 빈 목록, 등록 뒤에는 새솔저축은행(B). 등록은 MOCK 모드라 웹뷰 없이 바로 끝난다(registered=true).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  AccountCandidatePurpose,
  AccountCandidates,
  AccountRegistrationRequest,
  AccountRegistrationResponse,
  AccountView,
  KakaoLinkRequest,
  KakaoLinkResponse,
  Me,
  SetPrimaryAccountRequest,
  SetPrimaryAccountResponse,
} from '../../../types/index.ts';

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
  loginId: 'doyun_park',
  status: 'ACTIVE',
  nextStep: 'NONE',
  name: '박도윤',
  phoneMasked: '010-****-1234',
  birthDate: '1990-05-12',
  primaryAccount: doyunMainAccount,
  pinSet: true,
  pinLocked: false,
  kakaoLinked: false,
  pinFailedCount: 0,
};

/** 목업 안에서 바뀐 값(주계좌, 카카오 연동). 처음 값은 doyunMe 와 같다 */
const userMock = {
  primaryAccountRef: doyunMainAccount.accountRef,
  kakaoLinked: doyunMe.kakaoLinked,
  /** API-TR-11(CHANGE)로 다른 은행 계좌를 등록했는지. 등록 전에는 CHANGE 후보가 없다(명세 v0.6.35) */
  changeRegistered: false,
};

/** 바꾼 주계좌, 카카오 연동, 계좌 등록을 처음으로 되돌린다(테스트, 개발 패널) */
export function resetUserMock(): void {
  userMock.primaryAccountRef = doyunMainAccount.accountRef;
  userMock.kakaoLinked = doyunMe.kakaoLinked;
  userMock.changeRegistered = false;
}

/**
 * API-TR-11 계좌 등록 시작(MOCK 모드). 웹뷰 없이 바로 registered=true.
 * CHANGE 는 다른 은행 계좌(B)를 등록해 그 뒤 CHANGE 후보에 생긴다. 몇 번 불러도 결과가 같다.
 * 「계좌 등록 실패」 스위치면 UPSTREAM_UNAVAILABLE(503) → F10b a2
 */
export function mockRegisterAccount(flags: DevFlags, body: AccountRegistrationRequest): AccountRegistrationResponse {
  if (flags.accountRegisterFail) throw apiError('UPSTREAM_UNAVAILABLE', '계좌를 등록하지 못했어요.', 503);
  if (body.purpose === 'CHANGE') userMock.changeRegistered = true;
  return { mode: 'MOCK', registered: true, authorizeUrl: null, state: null, expiresAt: null };
}

function currentPrimary(): AccountView {
  return doyunAccounts.find((account) => account.accountRef === userMock.primaryAccountRef) ?? doyunMainAccount;
}

/**
 * 「주계좌 없음」 스위치: 본인인증까지 하고 주계좌를 고르지 않은 가입 대기(PENDING).
 * Me.nextStep 은 PENDING 이면 ACCOUNT, primaryAccount 는 null(F2a a0)
 */
export function mockMe(flags: DevFlags): Me {
  // 카카오 연동값은 스위치와 상관없이 목업에 저장된 값을 쓴다(F10c 에서 연결한 뒤 다시 읽어도 연결됨)
  if (flags.noMainAccount) {
    return { ...doyunMe, status: 'PENDING', nextStep: 'ACCOUNT', primaryAccount: null, pinSet: false, kakaoLinked: userMock.kakaoLinked };
  }
  const changed = userMock.primaryAccountRef !== doyunMainAccount.accountRef || userMock.kakaoLinked !== doyunMe.kakaoLinked;
  if (!changed) return doyunMe;
  return { ...doyunMe, primaryAccount: currentPrimary(), kakaoLinked: userMock.kakaoLinked };
}

/**
 * API-USR-06 주계좌 후보. CHANGE 는 계좌 등록(API-TR-11 CHANGE) 뒤에만, 지금 주계좌를 뺀 본인 명의 계좌(F10b s2).
 * 등록 전이나 「바꿀 계좌 없음」이면 빈 목록, 「주계좌 없음」(가입 대기)이면 SIGNUP 으로 보고 전부 준다
 */
export function mockAccountCandidates(flags: DevFlags, purpose: AccountCandidatePurpose): AccountCandidates {
  if (flags.noAccountCandidates) return { items: [] };
  if (purpose === 'SIGNUP' || flags.noMainAccount) return { items: [...doyunAccounts] };
  if (!userMock.changeRegistered) return { items: [] };
  return { items: doyunAccounts.filter((account) => account.accountRef !== userMock.primaryAccountRef) };
}

/**
 * API-USR-07 주계좌 바꾸기. 후보(지금 주계좌를 뺀 본인 계좌)가 아니면 ACCOUNT_NOT_CANDIDATE.
 * 가입 대기(「주계좌 없음」)는 이 목업에서 다루지 않는다(가입 F1c 화면 때 더한다)
 */
export function mockSetPrimaryAccount(flags: DevFlags, body: SetPrimaryAccountRequest): SetPrimaryAccountResponse {
  const candidate = mockAccountCandidates(flags, 'CHANGE').items.find((account) => account.accountRef === body.candidateId);
  if (!candidate) throw apiError('ACCOUNT_NOT_CANDIDATE', '고를 수 없는 계좌예요. 목록을 다시 불러와 주세요.', 400);
  userMock.primaryAccountRef = candidate.accountRef;
  return { primaryAccount: candidate, nextStep: 'NONE' };
}

/** API-USR-15 카카오 연동. 「이미 다른 아이디의 카카오」면 KAKAO_ALREADY_LINKED(409) */
export function mockLinkKakao(flags: DevFlags, body: KakaoLinkRequest): KakaoLinkResponse {
  if (flags.kakaoAlreadyLinked) throw apiError('KAKAO_ALREADY_LINKED', '이미 다른 아이디에 연결된 카카오예요.', 409);
  if (!body.authorizationCode) throw apiError('KAKAO_AUTH_FAILED', '카카오 로그인을 확인하지 못했어요.', 400);
  userMock.kakaoLinked = true;
  return { kakaoLinked: true };
}
