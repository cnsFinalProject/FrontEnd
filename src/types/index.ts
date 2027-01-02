// 도메인 타입 · 주인: 진성민
// 기준: API 명세 초안 v0.6.15(2026-12-14) 「공통 데이터 정의」, 「코드 정의」, 「API 상세」 탭.
// 서버가 주는 모양은 명세의 이름과 값(대문자 코드)을 그대로 쓴다. 바꿀 때는 PR 제목에 [types] 를 붙인다.
// 빈 값 규칙: 명세 설명에 「없으면 null」, 「합의 전이면 null」, 「진행 중이면 null」처럼 null 이 적힌 칸은 `| null` 이다.
// 명세에 null 규칙이 없지만 계약 단계에 따라 값이 없을 수 있는 칸(예: ContractDetail 의 peer, turnRole, latestOffer, checks,
// document, concludedAt, changeLimits)도 앱은 null 로 받는다고 가정하고 `| null` 을 붙였다. 이 가정은
// src/api/MISSING.md 「백엔드와 맞출 것」에 적었다. 명세에 필수 여부가 없는 칸은 선택(?)이다.

// ─── 역할 ───────────────────────────────────────────────

/** 앱 안에서 쓰는 역할. 화면 고르기(RoleRoute)와 roleText, roleColors 의 열쇠 */
export type Role = 'lender' | 'borrower';

/** 서버가 주는 역할(myRole, requesterRole, turnRole 등) */
export type PartyRole = 'LENDER' | 'BORROWER';

export function toRole(role: PartyRole): Role {
  return role === 'LENDER' ? 'lender' : 'borrower';
}

export function toPartyRole(role: Role): PartyRole {
  return role === 'lender' ? 'LENDER' : 'BORROWER';
}

// ─── 코드 (코드 정의 탭) ─────────────────────────────────

/** 연결 방식. QR = 만나서(대면), INVITE = 아이디로 초대(비대면) */
export type ContractMethod = 'QR' | 'INVITE';

/**
 * 계약 상태(contract.status). 연체는 계약 상태가 아니라 회차 상태(OVERDUE)라 계약은 REPAYING 그대로다.
 * 연결 단계에서 끊기면 CANCELLED 이고 endReason(CONNECT_*, INVITE_*)으로 나눈다.
 */
export type ContractStatus =
  | 'WAITING_PEER'
  | 'PEER_JOINED'
  | 'PEER_CONFIRMED'
  | 'NEGOTIATING'
  | 'SIGNING'
  | 'CONCLUDED'
  | 'DISBURSING'
  | 'REPAYING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'ENDED';

/** 연결 단계에서 끊긴 이유 */
export type ConnectEndReason =
  | 'CONNECT_REJECTED'
  | 'CONNECT_CANCELLED'
  | 'CONNECT_EXPIRED'
  | 'INVITE_DECLINED'
  | 'INVITE_WITHDRAWN'
  | 'INVITE_EXPIRED';

/** 끝난 이유(endReason). 진행 중이면 null. SAFETY_STOP 은 상대에게 다른 협상 종료와 구분되지 않게 보여 준다 */
export type EndReason =
  | ConnectEndReason
  | 'REJECTED'
  | 'PEER_DENIED'
  | 'EXPIRED'
  /** 옛 값. 12-29 부터 쓰지 않는다(역제안 5번을 다 써도 끝나지 않음) */
  | 'COUNTER_LIMIT'
  | 'SAFETY_STOP'
  | 'QUIT'
  | 'CANCEL_AGREED'
  | 'UNSENT_24H';

/** 지금 할 일(myAction) */
export type MyAction =
  // 연결, 협상
  | 'CONFIRM_PEER'
  | 'WAIT_PEER'
  | 'PROPOSE'
  | 'RESPOND_OFFER'
  | 'WAIT_OFFER'
  // 서명
  | 'SAFETY_CHECK'
  | 'SIGN'
  | 'WAIT_PEER_SIGN'
  // 송금 대기
  | 'SEND_MONEY'
  | 'WAIT_MONEY'
  | 'RESPOND_CANCEL'
  // 상환, 변경
  | 'REPAY'
  | 'WAIT_REPAYMENT'
  | 'RESPOND_CHANGE'
  | 'SIGN_CHANGE'
  | 'WAIT_CHANGE'
  // 끝난 계약
  | 'NONE';

// ─── 내 정보, 계좌, 상대 ────────────────────────────────

/** 남은 가입 단계. USER 조회(Me) 기준 PENDING 은 ACCOUNT, ACTIVE 는 NONE. TERMS, IDENTITY 는 가입 요청 단계에서만 */
export type OnboardingStep = 'TERMS' | 'IDENTITY' | 'ACCOUNT' | 'NONE';

/** 계좌 보기. 계좌번호 원문은 오지 않는다 */
export type AccountView = {
  /** 서버가 만든 참조값 */
  accountRef: string;
  bankCode: string;
  bankName: string;
  /** 예: 모의은행 입출금 */
  productName: string;
  /** 예: 110-***-***890 */
  maskedNumber: string;
};

/** API-USR-19 GET /me */
export type Me = {
  userId: number;
  loginId: string;
  status: 'PENDING' | 'ACTIVE';
  nextStep: Extract<OnboardingStep, 'ACCOUNT' | 'NONE'>;
  name: string;
  phoneMasked: string;
  /** 'YYYY-MM-DD' */
  birthDate: string;
  /** 없으면 null (차용증 쓰기 전 확인, F2a a0) */
  primaryAccount: AccountView | null;
  pinSet: boolean;
  pinLocked: boolean;
  kakaoLinked: boolean;
  /** 0~5. 5면 pinLocked */
  pinFailedCount: number;
};

/** API-USR-06 후보를 어디에 쓰는지. SIGNUP = 가입 때 고르기(F1c), CHANGE = 바꾸기(F10b, 지금 주계좌는 빠진다) */
export type AccountCandidatePurpose = 'SIGNUP' | 'CHANGE';

/** API-USR-06 GET /me/accounts/candidates 응답. 본인 명의 계좌만 */
export type AccountCandidates = {
  items: AccountView[];
};

/** API-TR-11 계좌 등록을 어디서 하는지. SIGNUP = 가입(F1c), CHANGE = 주계좌 바꾸기(F10b). 명세 v0.6.35 */
export type AccountRegistrationPurpose = 'SIGNUP' | 'CHANGE';

/** API-TR-11 POST /openbanking/registrations 요청 */
export type AccountRegistrationRequest = {
  purpose: AccountRegistrationPurpose;
};

/**
 * API-TR-11 응답(201). MOCK 이면 registered=true(바로 등록됨, 금융결제원 화면 없음)이고 아래 세 칸은 null.
 * TESTBED 면 registered=false 이고 authorizeUrl(금융결제원 등록 화면), state, expiresAt(가안 10분)이 온다. 결과는 API-TR-12 가 앱 딥링크로 돌려준다.
 * 명세 공통 규칙대로 값이 없어도 칸을 빼지 않고 null 로 온다(PR #39 리뷰)
 */
export type AccountRegistrationResponse = {
  mode: 'MOCK' | 'TESTBED';
  registered: boolean;
  authorizeUrl: string | null;
  state: string | null;
  expiresAt: string | null;
};

/** 약관 동의 한 건(오픈뱅킹 동의를 다시 받을 때). 명세 v0.6 API-USR-07 consents[] */
export type ConsentAgreement = {
  termsId: string;
  version: string;
  agreed: true;
};

/** API-USR-07 PUT /me/primary-account 요청 */
export type SetPrimaryAccountRequest = {
  /** API-USR-06 후보의 accountRef */
  candidateId: string;
  /** 최신 동의가 이미 있으면 뺀다. 모자라면 서버가 CONSENT_REQUIRED(422) */
  consents?: ConsentAgreement[];
};

/** API-USR-07 응답 */
export type SetPrimaryAccountResponse = {
  primaryAccount: AccountView;
  nextStep: 'NONE';
};

/** API-USR-08 PUT /me/pin 가입 완료 요청(F1d). 주계좌, 오픈뱅킹 동의, PIN 을 한 번에. 가입 전용 토큰으로 부른다 */
export type CompleteSignupRequest = {
  /** 숫자 6자리. 평문은 HTTPS 본문으로만 보내고 서버가 해시로 저장한다. 로그에 남기지 않는다 */
  pin: string;
  pinConfirm: string;
  /** F1c 에서 고른 API-USR-06 후보의 accountRef */
  candidateId: string;
  /** 오픈뱅킹 조회, 출금이체 동의 2건(API-USR-03 scope=OPENBANKING) */
  consents: ConsentAgreement[];
};

/** API-USR-08 응답. 성공하면 ACTIVE 와 일반 토큰(가입 전용 토큰은 그때 끝난다) */
export type CompleteSignupResponse = {
  status: 'ACTIVE';
  tokens: TokenPair;
};

/** API-USR-15 POST /me/social/kakao 요청. 12-30 에 인가 코드에서 액세스 토큰으로 바꾸기로 함(명세와 서버는 아직 옛 값, src/api/MISSING.md) */
export type KakaoLinkRequest = {
  /** 카카오 SDK 가 준 액세스 토큰. HTTPS 본문으로만 보낸다. 로그와 저장소에 남기지 않고 화면에 보이지 않는다 */
  accessToken: string;
};

/** API-USR-15 응답. 연결 끊기 API 는 없다 */
export type KakaoLinkResponse = {
  kakaoLinked: true;
};

/** API-NTF-05 GET /me/alert-settings 응답 */
export type AlertSettings = {
  /** 저장한 적 없으면 true */
  repaymentAlertEnabled: boolean;
  /** 기한 며칠 전에 알릴지. 서버 상수라 사용자가 고치지 않는다 */
  daysBefore: number[];
};

/** API-NTF-06 PUT /me/alert-settings 요청과 응답 */
export type AlertSettingsUpdate = {
  repaymentAlertEnabled: boolean;
};

/** 알림의 쪽. LEND 받을 약속(내가 빌려줌), BORROW 갚을 약속(내가 빌림). 화면은 한 목록에 카드 색으로 나눠 보인다(12-28 결정) */
export type InboxTab = 'LEND' | 'BORROW';

/** 알림 분류. 할 일, 상환, 변경 */
export type NoticeCategory = 'TODO' | 'REPAYMENT' | 'CHANGE';

/** 알림함 칩. ALL 이면 전체 */
export type InboxCategory = 'ALL' | NoticeCategory;

/** 알림 한 건(명세 Notification). 제목과 설명은 서버 글을 그대로 보인다 */
export type Notice = {
  notificationId: number;
  /** 약속과 상관없는 내 계정 알림(PIN_LOCKED, SESSION_REPLACED)이면 null */
  tab: InboxTab | null;
  /** 내 계정 알림이면 null */
  category: NoticeCategory | null;
  /** RealtimeSignalType 의 값이나 도우미, 내 계정 알림의 종류. 앱이 모르는 새 종류도 올 수 있어 넓게 둔다 */
  type: string;
  title: string;
  /** 명세는 글이지만 null 로 와도 줄을 비워 그린다 */
  body: string | null;
  /** 약속과 상관없는 알림이면 null */
  contractId: number | null;
  /** 누르면 갈 화면. 보낸 사람의 송금 결과는 TRANSFER_RESULT {transferId}, 도우미는 ASSISTANT {}(contractId 도 null), 내 계정 알림은 PIN_RESET, PASSWORD_CHANGE, 그 밖은 CONTRACT_DETAIL {contractId}. 앱이 모르는 값은 쓰지 않는다 */
  link: { screen: string; params?: { transferId?: number; contractId?: number } | null } | null;
  read: boolean;
  createdAt: string;
};

/** API-NTF-01 GET /me/inbox 응답. 날짜 묶음(한국 날짜)은 새것부터 */
export type InboxPage = {
  groups: { date: string; items: Notice[] }[];
  /** 마지막 쪽이면 null */
  nextCursor: string | null;
};

type UnreadByCategory = { total: number; todo: number; repayment: number; change: number };

/** API-NTF-02 GET /me/inbox/unread-count 응답 */
export type UnreadCount = {
  /** 전체 수. byTab 에 없는 내 계정 알림도 들어간다 */
  total: number;
  byTab: Record<InboxTab, UnreadByCategory>;
};

/** API-NTF-04 POST /me/inbox/read-all 요청. 고른 칩만 읽음으로 바꾼다. tab 도 받지만 앱은 안 보내 받을 약속, 갚을 약속, 내 계정을 한 번에 바꾼다 */
export type ReadAllRequest = { category: InboxCategory };

/** API-NTF-04 응답. 실제로 바뀐 수 */
export type ReadAllResponse = { updated: number };

/**
 * 상대. 이름은 상대 확인에서는 실명 전체, 초대 찾기와 초대를 보낸 뒤 상대가 받기 전(WAITING_PEER, INVITE)에는 일부(이하*).
 * 명세에 필수 여부가 없어 이름 말고는 선택으로 둔다.
 */
export type Peer = {
  name: string;
  /** @ 없이. QR 연결이 끊긴 상세(CONNECT_REJECTED, CONNECT_CANCELLED, CONNECT_EXPIRED)는 이름만 오고 나머지는 null(명세 v0.6.74) */
  loginId?: string | null;
  /** 예: 1999.03.** */
  birthDateMasked?: string | null;
  /** 서명 전 확인 화면(ContractDetail.peer)에서만 채우고 나머지는 null */
  birthDate?: string | null;
  /** 예: 010-****-5678 */
  phoneMasked?: string | null;
};

// ─── 로그인 (API-USR-11) ────────────────────────────────

/** 공통 데이터 정의 TokenPair. accessToken 은 JWT 15분, refreshToken 은 가안 14일이고 쓸 때마다 바뀐다 */
export type TokenPair = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
};

/** API-USR-11 POST /auth/login 요청 */
export type LoginRequest = {
  loginId: string;
  password: string;
};

/**
 * API-USR-11 POST /auth/login 응답. 카카오 로그인(API-USR-14)도 같은 모양이다.
 * ACTIVE 는 일반 토큰과 nextStep=NONE, 가입을 덜 마친 PENDING 은 가입 전용 토큰과 nextStep=ACCOUNT(주계좌 선택부터 이어감).
 */
export type LoginResponse = {
  tokens: TokenPair;
  status: Me['status'];
  nextStep: Me['nextStep'];
  /** 다른 기기의 로그인을 끊었으면 true → 토스트 「다른 기기의 로그인을 끊었어요」 */
  replacedOtherDevice: boolean;
};

/** API-USR-14 POST /auth/kakao/login 요청. 연동(API-USR-15)과 같은 값(카카오 액세스 토큰). 응답은 LoginResponse(ACTIVE 만) */
export type KakaoLoginRequest = KakaoLinkRequest;

// ─── 가입 (API-USR-01~05) ───────────────────────────────

/** API-USR-01 GET /auth/login-ids/{loginId}/availability 응답. 조회만 하고 아이디를 잡아 두지 않는다 */
export type LoginIdAvailability = {
  available: boolean;
};

/** API-USR-02 POST /auth/signup 요청 */
export type SignupRequest = {
  loginId: string;
  password: string;
  passwordConfirm: string;
};

/**
 * API-USR-02 응답(201). tokens 는 가입 요청 전용 토큰이다: API-USR-04, 05 에만 쓰고 USER 권한이 없다.
 * 가입 요청은 이때부터 30분이고 갱신해도 늘지 않는다
 */
export type SignupResponse = {
  nextStep: Extract<OnboardingStep, 'TERMS'>;
  tokens: TokenPair;
};

/** API-USR-03 약관 범위. SIGNUP = 가입(필수 3개), OPENBANKING = 주계좌 동의 */
export type TermsScope = 'SIGNUP' | 'OPENBANKING';

/** API-USR-03 GET /terms 약관 한 줄 */
export type Terms = {
  termsId: string;
  /** 약관 종류. 가입 SERVICE, PRIVACY, ESIGN, 오픈뱅킹 OPENBANKING_INQUIRY, OPENBANKING_WITHDRAW(F1m 구역은 src/domain/terms.ts) */
  code: string;
  title: string;
  version: string;
  required: boolean;
  /** 원문 주소. 앱은 아직 쓰지 않고 앱 안 글(F1m)을 보인다(src/api/MISSING.md) */
  contentUrl: string;
};

/** API-USR-03 응답 */
export type TermsList = {
  items: Terms[];
};

/** API-USR-04 PUT /me/terms-agreements 요청. 필수 약관은 모두 agreed=true 여야 한다 */
export type TermsAgreementRequest = {
  agreements: ConsentAgreement[];
};

/** API-USR-04 응답. identityVerificationId 로 본인인증 창을 열고 API-USR-05 에 보낸다 */
export type TermsAgreementResponse = {
  agreedAt: string;
  nextStep: Extract<OnboardingStep, 'IDENTITY'>;
  identityVerificationId: string;
};

/** API-USR-05 POST /me/identity 요청 */
export type SignupIdentityRequest = {
  identityVerificationId: string;
};

/**
 * API-USR-05 응답. 서버가 본인인증을 확인하면 가입 대기(PENDING) 계정이 생기고 가입 전용 토큰을 준다(주계좌 선택부터 씀).
 * 같은 본인인증의 가입 대기가 이미 있으면 새 계정을 만들지 않고 resumeLoginId(그 아이디 전체)와 그 계정의 토큰을 준다(F1b a7)
 */
export type SignupIdentityResponse = {
  status: Extract<Me['status'], 'PENDING'>;
  nextStep: Extract<OnboardingStep, 'ACCOUNT'>;
  name: string;
  /** 예: 1999.**.** */
  birthDateMasked: string;
  /** 예: 010-****-2280 */
  phoneMasked: string;
  tokens: TokenPair;
  resumeLoginId?: string;
};

// ─── 계정 찾기 (API-USR-16, 17, 18) ─────────────────────

/** API-USR-16 본인인증 용도. 확인 토큰은 이 용도에만 쓸 수 있다 */
export type IdentityPurpose = 'FIND_LOGIN_ID' | 'RESET_PASSWORD' | 'RESET_PIN';

/** API-USR-16 POST /auth/identity-verifications 요청 */
export type IdentityVerificationRequest = {
  /** 포트원 V2 본인인증 ID */
  identityVerificationId: string;
  purpose: IdentityPurpose;
  /** 비밀번호 재설정에서 아이디를 먼저 받았을 때만 */
  loginId?: string;
};

/** API-USR-16 응답. 확인 토큰은 5분, 한 번만, 용도에 묶인다 */
export type IdentityVerificationResponse = {
  verificationToken: string;
  name: string;
  /** 예: 1999.04.** */
  birthDateMasked: string;
  /** 예: 010-****-5678 */
  phoneMasked: string;
};

/** API-USR-17 POST /auth/find-login-id 요청 */
export type FindLoginIdRequest = {
  /** purpose=FIND_LOGIN_ID 로 받은 확인 토큰 */
  verificationToken: string;
};

/** API-USR-17 응답 */
export type FindLoginIdResponse = {
  /** 서버가 가린 아이디. 예: doy**** */
  maskedLoginId: string;
  /** 가입한 때 */
  createdAt: string;
  /** 본인인증을 다시 하지 않고 비밀번호를 바꿀 수 있는 RESET_PASSWORD 확인 토큰(5분, 한 번만) */
  passwordResetToken: string;
};

/** API-USR-18 POST /auth/password/reset 요청. 성공은 204, 그 계정의 모든 세션이 끝난다 */
export type PasswordResetRequest = {
  verificationToken: string;
  newPassword: string;
  newPasswordConfirm: string;
};

// 계정 관리(F10d, F10f) 타입: 탁유진이 12.17 더함(API-USR-24, 21, 22). PR 제목에 [types]

/** API-USR-24 지금 비밀번호 확인의 용도. 받은 토큰은 이 용도에만 쓴다(F10d CHANGE_PASSWORD, F10f WITHDRAW) */
export type PasswordCheckPurpose = 'CHANGE_PASSWORD' | 'WITHDRAW';

/** API-USR-24 POST /me/password/verifications 요청 */
export type PasswordCheckRequest = {
  /** 지금 로그인 비밀번호 */
  password: string;
  purpose: PasswordCheckPurpose;
};

/** API-USR-24 응답. 확인 토큰은 5분, 한 번만, 용도에 묶인다 */
export type PasswordCheckResponse = {
  verificationToken: string;
};

/** API-USR-21 PUT /me/password 요청(F10d). 204 */
export type PasswordChangeRequest = {
  /** API-USR-24 CHANGE_PASSWORD 토큰 */
  verificationToken: string;
  newPassword: string;
  newPasswordConfirm: string;
};

/** API-USR-22 POST /me/withdrawal 요청(F10f). 204 */
export type WithdrawalRequest = {
  /** API-USR-24 WITHDRAW 토큰 */
  verificationToken: string;
  /** 서명한 차용증과 기록 보관 동의(F10f s3). true 여야 탈퇴된다 */
  retentionConsent: boolean;
};

// ─── PIN (API-USR-09, 10, 23) ──────────────────────────
// 탁유진이 12.19 더함(F1i, F1j, F10g). PR 제목에 [types]. PIN 원문은 요청 본문으로만 보내고 로그, 주소, 저장소에 넣지 않는다

/** API-USR-09 PIN 승인 용도. 받은 승인 토큰은 이 용도와 대상에만 쓴다 */
export type PinApprovalPurpose = 'DISBURSE' | 'REPAY' | 'CHANGE_PIN';

/** API-USR-09 POST /me/pin/approvals 요청 */
export type PinApprovalRequest = {
  pin: string;
  purpose: PinApprovalPurpose;
  /** DISBURSE 면 contractId, REPAY 면 installmentId. CHANGE_PIN 은 보내지 않는다 */
  targetId?: number;
};

/** API-USR-09 응답. 승인 토큰은 한 번만 쓴다(만료 가안 3분) */
export type PinApprovalResponse = {
  approvalToken: string;
  /** 승인 토큰이 끝나는 때(ISO) */
  expiresAt: string;
};

/** API-USR-10 POST /me/pin/reset 요청(F1j). 204. 성공하면 틀린 횟수가 0 이 되고 남아 있던 승인 토큰은 모두 버려진다 */
export type PinResetRequest = {
  /** API-USR-16 RESET_PIN 확인 토큰 */
  verificationToken: string;
  pin: string;
  pinConfirm: string;
};

/** API-USR-23 PATCH /me/pin 요청(F10g). 204. 성공하면 남아 있던 다른 승인 토큰은 모두 버려진다 */
export type PinChangeRequest = {
  /** API-USR-09 CHANGE_PIN 승인 토큰 */
  approvalToken: string;
  pin: string;
  pinConfirm: string;
};

// ─── 협상 ───────────────────────────────────────────────

export type OfferInstallment = {
  /** 1부터 */
  seq: number;
  dueDate: string;
  amount: number;
};

export type OfferTerms = {
  /** 원금(원) */
  amount: number;
  /** 갚을 기한 'YYYY-MM-DD' */
  dueDate: string;
  installments: OfferInstallment[];
};

export type OfferStatus = 'PROPOSED' | 'ACCEPTED' | 'REJECTED' | 'COUNTERED' | 'WITHDRAWN' | 'EXPIRED';

export type Offer = {
  offerId: number;
  /** 1부터 */
  round: number;
  proposerRole: PartyRole;
  terms: OfferTerms;
  /** 100자. 안 썼으면 null 이거나 칸이 없다(src/api/MISSING.md 「값이 없을 때」) */
  message?: string | null;
  /** 직전 제안과 달라진 칸 (amount, dueDate, installments[2].amount 등). 앱은 보조로만 쓰고 직전 제안과 직접 비교한다(MISSING.md) */
  changedFields: string[];
  status: OfferStatus;
  createdAt: string;
  respondedAt?: string | null;
};

/** API-CTR-15 POST /contracts/{contractId}/offers 요청. 계좌는 싣지 않는다(각자 주계좌) */
export type OfferRequest = {
  /** API-CTR-02 에서 받은 값. 다르면 VERSION_CONFLICT */
  version: number;
  amount: number;
  /** 갚을 기한 'YYYY-MM-DD', 오늘 이후 */
  dueDate: string;
  installments: OfferInstallment[];
  /** 100자. 안 쓰면 뺀다 */
  message?: string;
};

/** API-CTR-15 응답. 새 version 은 없어 앱은 API-CTR-02 를 다시 읽는다(MISSING.md) */
export type OfferResult = {
  offer: Offer;
  /** 두 사람 합쳐 남은 역제안 수 */
  counterRemaining: number;
  /** 상대 답 기한(+24시간) */
  turnExpiresAt: string;
};

/** API-CTR-16 POST /contracts/{contractId}/offers/{offerId}/withdraw 요청. 명세 API 상세에 body 가 없지만 오류에 VERSION_CONFLICT 가 있어 version 을 싣는다(MISSING.md) */
export type WithdrawOfferRequest = { version: number };

/** API-CTR-16 응답 */
export type WithdrawOfferResult = { offer: Offer };

/** API-CTR-17 GET /contracts/{contractId}/offers 응답. 차수 순서, 거둔 제안 포함 */
export type OfferHistory = {
  items: Offer[];
  /** 협상 종료 화면의 마지막 조건 */
  finalTerms?: OfferTerms | null;
};

/** API-CTR-18 POST /contracts/{contractId}/agree 요청 */
export type AgreeRequest = {
  version: number;
  /** 동의하는 제안(상대가 보낸 마지막 제안) */
  offerId: number;
};

/** API-CTR-18 응답. document 가 답하지 못하면 503(UPSTREAM_UNAVAILABLE)이고 NEGOTIATING 그대로다 */
export type AgreeResult = {
  status: 'SIGNING';
  /** 예: L-20261119-0042 */
  contractNo: string;
  /** 원문에서 뽑은 요약 */
  summary: OfferTerms;
};

/** API-CTR-19 협상을 끝내는 이유. 끝난 뒤 상태의 endReason 과 같은 이름이다(v0.6.39 에서 REJECT 를 REJECTED 로 맞춤) */
export type EndNegotiationReason = 'REJECTED' | 'PEER_DENIED' | 'QUIT';

/** API-CTR-19 POST /contracts/{contractId}/end 요청. version 은 REJECTED 만 필수 */
export type EndNegotiationRequest = {
  reason: EndNegotiationReason;
  version?: number;
};

/** API-CTR-19 응답 */
export type EndNegotiationResult = {
  status: 'ENDED';
  endReason: EndReason;
};

// ─── 서명 전 안전 확인 ──────────────────────────────────

export type SafetyAnswerValue = 'YES' | 'NO' | 'UNSURE';

/** 질문 하나의 답. questionCode 는 역할마다 3개(src/domain/safetyQuestions.ts) */
export type SafetyAnswer = {
  questionCode: string;
  answer: SafetyAnswerValue;
};

/** API-CTR-20 POST /contracts/{contractId}/safety-check 요청. answers 는 그 상대와 처음 맺는 약속(firstWithPeer)일 때만 */
export type SafetyCheckRequest = {
  /** 답한 합의안. API-CTR-02 의 latestOffer.offerId. 지금 합의안과 다르면 VERSION_CONFLICT(409) */
  offerId: number;
  answers?: SafetyAnswer[];
};

/** 도움받을 곳. 예: 경찰 112, 금융감독원 1332 */
export type HelpLine = {
  name: string;
  number: string;
};

/** API-CTR-20 응답. RENEGOTIATE 는 빌리는 사람이 셋째 질문에 「잘 모르겠어요」일 때만. 앱은 그때 API-CTR-21 만 불러 이 값을 받지 않는다 */
export type SafetyCheckResult = {
  result: 'PASS' | 'STOPPED' | 'RENEGOTIATE';
  /** STOPPED 일 때 */
  helpLines?: HelpLine[] | null;
};

// ─── 취소, 변경 ─────────────────────────────────────────

/** EXPIRED = 답하기 전에 송금 기한이 지나 약속이 자동으로 취소됨(F-CTR-23, 명세 v0.6.57) */
export type CancelRequestStatus = 'REQUESTED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'EXPIRED';

export type CancelRequest = {
  requestId: number;
  requesterRole: PartyRole;
  status: CancelRequestStatus;
  createdAt: string;
  answeredAt?: string | null;
};

/** 변경 요청과 새 일정의 한 줄. label 은 '1', '2', '2-1', '2-2' */
export type ScheduleItem = {
  label: string;
  dueDate: string;
  amount: number;
};

export type ChangeType = 'SPLIT' | 'POSTPONE';

/** 답 기다림, 수락(새 차용증 서명 중), 적용, 거절, 거둠, 만료. APPLIED 는 두 사람이 새 차용증에 서명한 뒤 */
export type ChangeRequestStatus = 'PENDING' | 'ACCEPTED' | 'APPLIED' | 'REJECTED' | 'WITHDRAWN' | 'EXPIRED';

export type ChangeRejectReason = 'MORE_INSTALLMENTS' | 'DATE' | 'AMOUNT' | 'OTHER';

/** 변경 요청이 EXPIRED 로 끝난 이유: 답 기한 지남, 서명 기한 지남, 그사이 남은 돈이 바뀜 */
export type ChangeEndReason = 'ANSWER_EXPIRED' | 'SIGN_EXPIRED' | 'SCHEDULE_CHANGED';

export type ChangeRequest = {
  changeId: number;
  changeGroupId: number;
  /** 변경 하나 안에서 1~3 */
  requestNo: number;
  type: ChangeType;
  requesterRole: PartyRole;
  before: ScheduleItem[];
  after: ScheduleItem[];
  message?: string;
  status: ChangeRequestStatus;
  /** 답 기한(+24시간) */
  expiresAt: string;
  rejectReasonCode?: ChangeRejectReason | null;
  rejectMessage?: string | null;
  source: 'MANUAL' | 'AI';
  createdAt: string;
  answeredAt?: string | null;
  appliedAt?: string | null;
  /** 묶음 요청이면 묶음 번호, 아니면 null */
  batchId: number | null;
  /** 새 차용증 서명 기한(수락부터 24시간). 수락 전에는 null */
  signDueAt?: string | null;
  /** EXPIRED 로 끝난 이유. 끝나지 않았거나 다른 상태면 null */
  endReason?: ChangeEndReason | null;
};

/** 남은 횟수. 앱은 계산하지 않고 이 값을 그대로 쓴다 */
export type ChangeLimits = {
  /** 수락된 변경 수 / 3 */
  changesUsed: number;
  changesMax: number;
  /** 지금 변경 안 요청 수(거둔 것 포함) / 3 */
  requestsInCurrent: number;
  requestsMax: number;
  /** 수락된 회차 나누기 수 / 3. 수락 때만 줄어든다 */
  splitsUsed: number;
  splitsMax: number;
};

/** 새 일정 한 표. 안 끝난 회차 전부(합계 = 남은 돈) */
export type ChangeSchedule = ScheduleItem[];

/** API-CTR-29 POST /contracts/{contractId}/changes 본문 */
export type CreateChangeRequest = {
  type: ChangeType;
  newSchedule: ChangeSchedule;
  message?: string;
  source?: 'MANUAL' | 'AI';
  /** 도우미 요청안 번호(기록용). source AI 일 때만 */
  assistantDraftId?: string;
};

export type CreateChangeResponse = { change: ChangeRequest; limits: ChangeLimits };

/** 수락하면 만들어지는 새 차용증(서명 전). signOrder 는 수락한 사람, 요청한 사람 순서 */
export type NewContractDocument = { contractNo: string; version: number; signOrder: PartyRole[] };

/** API-CTR-31 POST /changes/{changeId}/accept 응답 */
export type AcceptChangeResponse = { change: ChangeRequest; newDocument: NewContractDocument };

/** API-CTR-32 POST /changes/{changeId}/reject 본문. 둘 다 골라 보낸다(없으면 칸을 뺀다) */
export type RejectChangeRequest = { reasonCode?: ChangeRejectReason; message?: string };

/** API-CTR-33 GET /contracts/{contractId}/changes. 변경 하나(요청 최대 3번) */
export type ChangeGroup = {
  changeGroupId: number;
  /** 진행 중(답 기다림, 거절되거나 거둔 뒤 다시 제안할 수 있는 동안), 수락됨, 끝남 */
  status: 'OPEN' | 'ACCEPTED' | 'ENDED';
  /** 다시 제안할 수 있는 마지막 날 'YYYY-MM-DD'. 거절이나 철회 뒤 요청이 남았을 때만 */
  reproposeUntil: string | null;
  requests: ChangeRequest[];
};

export type ChangeHistory = { groups: ChangeGroup[]; limits: ChangeLimits };

/** API-CTR-34 POST /change-batches 본문. 도우미 요청안을 여러 사람에게 한 번에 */
export type CreateChangeBatchRequest = {
  items: { contractId: number; type: ChangeType; newSchedule: ChangeSchedule; message?: string }[];
  assistantDraftId: string;
};

export type CreateChangeBatchResponse = { batchId: number; changes: ChangeRequest[] };

export type ChangeBatchItem = {
  contractId: number;
  lenderName: string;
  status: ChangeRequestStatus;
  expiresAt: string;
  after: ScheduleItem[];
  signed: boolean;
  rejectReason?: string | null;
};

/** API-CTR-37 GET /change-batches/{batchId} */
export type ChangeBatch = {
  items: ChangeBatchItem[];
  status: 'OPEN' | 'CONFIRMED' | 'CANCELLED';
  endedAt: string | null;
  endReason: 'REJECTED' | 'EXPIRED' | 'SIGN_EXPIRED' | 'SCHEDULE_CHANGED' | 'WITHDRAWN' | null;
  /** 모두 수락했을 때 정해지는 서명 기한 */
  signDueAt: string | null;
};

// ─── 계약 ───────────────────────────────────────────────

/** API-CTR-01 GET /me/contracts 의 카드 한 장 */
export type ContractCard = {
  contractId: number;
  /** 합의 전이면 null */
  contractNo: string | null;
  status: ContractStatus;
  endReason: EndReason | null;
  myRole: PartyRole;
  /** 상대가 아직 없으면 null */
  peerName: string | null;
  /**
   * 상대 아이디(@ 없이). 명세 ContractCard 에 없어 앱 가안(src/api/MISSING.md 「끝난 약속」, 13번 F9d 목록 줄 「harin_lee」).
   * 서버가 주지 않으면 줄에 아이디를 그리지 않는다
   */
  peerLoginId?: string | null;
  /** 합의 전이면 마지막 제안 금액 */
  amount: number | null;
  /** 완납(COMPLETED)만 채우고 나머지는 null */
  paidTotal: number | null;
  /** 합의 전이면 null */
  installmentCount: number | null;
  myAction: MyAction;
  changePending: boolean;
  updatedAt: string;
  /** 진행 중이면 null */
  closedAt: string | null;
};

export type ContractListResponse = {
  items: ContractCard[];
  /** 마지막 쪽이면 null */
  nextCursor: string | null;
  totalCount: number;
};

export type SafetyCheckState = 'NONE' | 'PASS' | 'STOPPED';

export type DocumentSignature = { role: PartyRole; signedAt: string };

/** API-CTR-02 GET /contracts/{contractId} */
export type ContractDetail = {
  contractId: number;
  /** 합의 전이면 null. 변경 새 차용증이면 끝 번호가 늘어난다(L-20261119-0042-2) */
  contractNo: string | null;
  method: ContractMethod;
  status: ContractStatus;
  endReason: EndReason | null;
  myRole: PartyRole;
  myAction: MyAction;
  /** 협상 차례 대조용. 실시간 알림에도 실림 */
  version: number;
  /** 상대가 아직 없으면 null (QR 을 띄우고 아무도 안 찍었을 때) */
  peer: Peer | null;
  /** 협상 중일 때 차례와 답 기한 */
  turnRole?: PartyRole | null;
  turnExpiresAt?: string | null;
  latestOffer?: Offer | null;
  /** 두 사람 합쳐 남은 역제안 수 */
  counterRemaining?: number | null;
  /** 서명 전 화면의 앱이 확인한 것 */
  checks?: { bothIdentityVerified: boolean; bothPrimaryAccount: boolean; documentMatchesOffer: boolean } | null;
  /** true 면 안전 질문을 묻는다 */
  firstWithPeer?: boolean;
  mySafetyCheck?: SafetyCheckState;
  document?: { version: number; signatures: DocumentSignature[]; signOrder?: PartyRole[] } | null;
  /** 두 사람 서명이 끝난 시각 */
  concludedAt?: string | null;
  /** 송금 기한(concludedAt + 24시간) */
  disburseDueAt?: string | null;
  /** 상대가 연결된 시각 (QR 찍음, 초대 수락) */
  joinedAt?: string | null;
  /** 연결 만료 시각. 연결 단계(WAITING_PEER, PEER_JOINED, PEER_CONFIRMED)에만 값이 있고 그 밖에는 null (API v0.6.30) */
  expiresAt: string | null;
  /** 두 사람 확인이 끝나 협상 중(NEGOTIATING)이 된 시각. 초대는 수락 시각이라 joinedAt 과 같다 (API v0.6.30, 화면 「연결 18:40」) */
  connectedAt: string | null;
  /** 연결이나 협상이 끝난 시각과 끝낸 사람. 안 끝났으면 null */
  endedAt?: string | null;
  endedByRole?: PartyRole | null;
  /** 끝난 날. 진행 중이면 null */
  closedAt?: string | null;
  /** 협상 기록을 지우는 날 (ENDED + 30일) */
  offersPurgeAt?: string | null;
  pendingCancel: CancelRequest | null;
  pendingChange: ChangeRequest | null;
  /** 상환 중일 때 */
  changeLimits?: ChangeLimits | null;
};

/**
 * 앱이 쓰는 계약 = 서버 상세 + 앱 역할(me).
 * 역할 주소(RoleRoute)와 roleText 가 소문자 역할을 열쇠로 쓰므로 api 층이 myRole 을 바꿔 넣는다.
 */
export type Contract = ContractDetail & { me: Role };

// ─── 회차, 송금 ─────────────────────────────────────────

/** 예정, 다 갚음, 연체, 대체됨 */
export type InstallmentStatus = 'SCHEDULED' | 'PAID' | 'OVERDUE' | 'SUPERSEDED';

export type Installment = {
  installmentId: number;
  /** '1', '2', '2-1', '2-2' */
  label: string;
  /** 'YYYY-MM-DD' */
  dueDate: string;
  amount: number;
  status: InstallmentStatus;
  /** 연체 일수. 연체가 아니면 0 */
  overdueDays: number;
  paidAt?: string | null;
  /** 지금 갚을 수 있으면 true. 앱은 이 값으로 갚기 버튼을 켠다 */
  payable: boolean;
  /** 영수증이 있으면. 서버(API-TR-03)는 주지 않고(명세 v0.6.88) 앱이 문서 목록(API-DOC-02)에서 채운다(src/api/contract.ts getInstallments) */
  receiptDocumentId?: number | null;
};

/** 앱이 보는 송금 상태 */
export type TransferState = 'REQUESTED' | 'CONFIRMING' | 'COMPLETED' | 'FAILED';

/** 송금, 갚기 상태 객체(명세 이름 TransferStatus) */
export type TransferStatus = {
  transferId: number;
  /** 예: T-20270131-0193 */
  transferNo: string;
  kind: 'DISBURSE' | 'REPAY';
  contractId: number;
  /** 갚기만 */
  installmentId?: number | null;
  amount: number;
  status: TransferState;
  /** FAILED 일 때 */
  failureCode?: string | null;
  /** 화면에 그대로 쓰는 문장 */
  failureMessage?: string | null;
  /** RETRY = 다시 보낼 수 있음, NONE = 할 일 없음, WAIT = 확인 중 안내를 보여 주고 기다림(반환 보류 포함) */
  nextAction: 'RETRY' | 'NONE' | 'WAIT';
  requestedAt: string;
  withdrawnAt?: string | null;
  depositedAt?: string | null;
};

/**
 * 송금 기록 한 줄(명세 이름 TransferRecord, API-TR-06 GET /contracts/{contractId}/transfers 의 items[]). 4.4.11 F4o, 진성민이 더함(PR 제목에 [types]).
 * 계좌번호는 오지 않는다. fromLabel, toLabel 은 「내 주계좌」, 「박도윤님 주계좌」 같은 이름표
 */
export type TransferRecord = {
  transferId: number;
  transferNo: string;
  kind: 'DISBURSE' | 'REPAY';
  amount: number;
  status: TransferState;
  requestedAt: string;
  withdrawnAt: string | null;
  depositedAt: string | null;
  fromLabel: string;
  toLabel: string;
  /** 빠져나갔던 돈을 보낸 계좌로 돌려받음(status 는 FAILED) */
  returned: boolean;
};

/** API-TR-06 응답 */
export type TransferRecordList = { items: TransferRecord[] };

/**
 * API-TR-04 POST /installments/{installmentId}/repay 요청 본문(10번 F6a, 탁유진이 더함, PR 제목에 [types]).
 * 헤더 Idempotency-Key(UUID) 가 함께 가야 한다. 금액은 그 회차 금액(API-TR-03 installment.amount)을 그대로 보낸다. 계좌는 보내지 않는다
 */
export type RepayRequest = {
  /** API-USR-09 승인 토큰(purpose REPAY, targetId installmentId). 화면 메모리에만 둔다 */
  approvalToken: string;
  amount: number;
};

/** API-TR-04 응답 202. 새로 접수하면 REQUESTED, 같은 요청번호로 다시 온 요청이면 첫 송금의 지금 상태. 결과는 API-TR-05 로 확인한다 */
export type RepayAccepted = {
  transferId: number;
  status: TransferState;
};

/**
 * API-CTR-23 POST /contracts/{contractId}/disburse 요청 본문(4.4.5 F4f). 헤더 Idempotency-Key(UUID) 가 함께 가야 한다.
 * 금액과 두 계좌는 보내지 않는다. 서버가 차용증 금액과 두 사람의 지금 주계좌로 정한다
 */
export type DisburseRequest = {
  /** API-USR-09 승인 토큰(purpose DISBURSE, targetId contractId). 화면 메모리에만 둔다 */
  approvalToken: string;
};

/** API-CTR-23 응답 202. 결과는 requestNo 로 API-TR-13 을 불러 확인한다 */
export type DisburseAccepted = {
  /** 송금 번호. TransferStatus.transferNo 와 같다(예: T-20270131-0193) */
  requestNo: string;
  status: 'DISBURSING';
};

/** API-CTR-24, 26, 27 응답(취소 요청, 거절, 거두기) */
export type CancelRequestResult = { cancelRequest: CancelRequest };

/** API-CTR-25 응답(취소에 동의) */
export type CancelAccepted = { status: 'CANCELLED' };

/** API-TR-03 GET /contracts/{contractId}/installments */
export type InstallmentList = {
  principal: number;
  paid: number;
  remaining: number;
  installments: Installment[];
  /** 결과를 모르는 갚기가 있으면 */
  pendingRepayment?: TransferStatus | null;
  /** 대여 송금이 빌린 사람 주계좌에 도착한 시각. 송금이 끝나기 전에는 null (API v0.6.41) */
  disbursedAt?: string | null;
};

// ─── 연체 날짜 알림 (API-TR-08, 09, 10) ─────────────────
// 12번 F8b, F8d, 탁유진이 더함(PR 제목에 [types]). 명세 v0.6.41 공통 데이터 정의 OverdueNote 그대로.

/** 빌려준 사람의 답. null 이면 아직 답하지 않음 */
export type OverdueAnswer = 'ACK' | 'DECLINE';

/** 알릴 때 밀려 있던 회차. 뒤에 갚아도 바뀌지 않는다(서버가 보낼 때 저장) */
export type OverdueNoteInstallment = {
  installmentId: number;
  label: string;
  /** 'YYYY-MM-DD' */
  dueDate: string;
  amount: number;
};

/** 빌린 사람이 보낸 날짜 알림 한 건. 고쳐서 다시 보내면 새 줄이 생기고 옛 알림은 남는다 */
export type OverdueNote = {
  noteId: number;
  /** 갚겠다고 한 날 'YYYY-MM-DD' */
  payDate: string;
  /** 사정(50자까지). 없으면 null */
  reason: string | null;
  /** 보낼 말(200자까지). 없으면 null */
  message: string | null;
  installments: OverdueNoteInstallment[];
  answer: OverdueAnswer | null;
  createdAt: string;
  answeredAt: string | null;
};

/** API-TR-08 POST /contracts/{contractId}/overdue-notes 요청 본문 */
export type CreateOverdueNoteRequest = {
  /** 'YYYY-MM-DD' */
  payDate: string;
  reason?: string | null;
  message?: string | null;
};

/** API-TR-09 POST /overdue-notes/{noteId}/answer 요청 본문 */
export type AnswerOverdueNoteRequest = { answer: OverdueAnswer };

/** API-TR-08, 09 응답 */
export type OverdueNoteResponse = { note: OverdueNote };

/** API-TR-10 GET /contracts/{contractId}/overdue-notes 응답. 보낸 순서대로 */
export type OverdueNoteList = { items: OverdueNote[] };

// ─── 홈 금액 요약 (API-TR-01) ───────────────────────────

/** 홈 카드 회차 막대 한 칸. 대체된 회차(SUPERSEDED)는 서버가 빼고 준다 */
export type SummaryInstallment = {
  installmentId: number;
  label: string;
  /** 'YYYY-MM-DD' */
  dueDate: string;
  amount: number;
  status: Exclude<InstallmentStatus, 'SUPERSEDED'>;
};

/** 계약 하나의 남은 돈과 다음 상환. 앱은 contractId 로 계약 카드(API-CTR-01)와 합친다 */
export type SummaryContract = {
  contractId: number;
  myRole: PartyRole;
  /** 남은 원금. 완납이면 0 */
  remaining: number;
  /** 다 갚았으면 null */
  nextDueDate: string | null;
  nextAmount: number | null;
  overdue: boolean;
  /** 연체가 아니면 0 */
  overdueDays: number;
  installments: SummaryInstallment[];
};

/** API-TR-01 GET /me/summary */
export type MeSummary = {
  /** 받을 돈 합계(남은 원금) */
  toReceive: number;
  /** 갚을 돈 합계(남은 원금) */
  toRepay: number;
  contracts: SummaryContract[];
};

// ─── 상환 캘린더 (API-TR-02) ────────────────────────────

/** 보는 사람 기준. RECEIVE = 받을 날, REPAY = 갚을 날 */
export type CalendarDirection = 'RECEIVE' | 'REPAY';

/** 같은 약속의 밀린 회차. 명세에 칸 모양이 없어 앱이 쓰는 최소 모양(src/api/MISSING.md) */
export type CalendarOverdue = {
  installmentId: number;
  label: string;
  /** 'YYYY-MM-DD' 원래 기한 */
  dueDate: string;
  amount: number;
};

export type CalendarItem = {
  contractId: number;
  installmentId: number;
  label: string;
  direction: CalendarDirection;
  amount: number;
  status: Exclude<InstallmentStatus, 'SUPERSEDED'>;
  peerName: string;
  /** 밀린 회차. 그 달 같은 계약의 첫 항목에만 붙는다 */
  overdue?: CalendarOverdue[];
};

export type CalendarDay = {
  /** 'YYYY-MM-DD' */
  date: string;
  items: CalendarItem[];
};

/** API-TR-02 GET /me/calendar?month=YYYY-MM. 합계 둘은 화면에 그리지 않는다(12.07 회의, 12.20 결정) */
export type MeCalendar = {
  receiveTotal: number;
  repayTotal: number;
  days: CalendarDay[];
};

// ─── 연결 (API-CTR-04~14) ───────────────────────────────

/** API-CTR-04 POST /join 요청. QR 은 빌려주는 사람이 띄우므로 LENDER 만 */
export type JoinRequest =
  | { method: 'QR'; myRole: 'LENDER' }
  | { method: 'INVITE'; myRole: PartyRole; inviteeLoginId: string };

/** QR 값. 30초마다 바뀌고 연결은 처음 연 때부터 3분 */
export type QrToken = {
  /** QR 에 넣을 무작위 값. 이름, 금액 없음 */
  token: string;
  /** 30초 뒤 */
  tokenExpiresAt: string;
  /** 연결 만료(3분 뒤) */
  expiresAt: string;
};

/** API-CTR-04 응답. token, tokenExpiresAt 은 QR 만 */
export type JoinResponse = {
  contractId: number;
  status: 'WAITING_PEER';
  token?: string;
  tokenExpiresAt?: string;
  expiresAt: string;
};

/** API-CTR-06 POST /join/{token} 응답(찍은 사람) */
export type ScanResult = {
  contractId: number;
  /** 명세 타입은 Peer. 이 응답은 이 칸만 채움(API-CTR-06 설명 「띄운 사람(빌려주는 사람) 이름, 생년월일 일부, 휴대폰 일부」) */
  peer: { name: string; birthDateMasked: string; phoneMasked: string };
  /** 연결된 시각(서버 시계). 확인하기 전에 같은 QR 을 다시 찍으면 처음 값 그대로 */
  joinedAt: string;
};

/** API-CTR-07 상대 확인 응답 */
export type PeerConfirmResult = { status: 'PEER_CONFIRMED'; confirmedAt: string };

/** API-CTR-08 연결 승인, API-CTR-13 초대 수락 응답. 첫 차례는 빌리는 사람 */
export type ConnectedResult = { status: 'NEGOTIATING'; turnRole: PartyRole };

/**
 * API-CTR-09 연결 거절 응답. 명세 API 상세의 「status, endReason」 필수(Y), 값은 「연결 끊김 (코드 정의 탭 참고)」.
 * 코드 정의에서 연결 단계에서 끊긴 것은 CANCELLED 이고 endReason 으로 나누므로 CANCELLED + CONNECT_REJECTED 로 받는다
 */
export type RejectConnectResult = { status: 'CANCELLED'; endReason: 'CONNECT_REJECTED' };

/** API-CTR-10 연결 취소 응답. 「status, endReason」 필수(Y), endReason 은 CONNECT_CANCELLED 또는 INVITE_WITHDRAWN */
export type CancelConnectResult = { status: 'CANCELLED'; endReason: Extract<ConnectEndReason, 'CONNECT_CANCELLED' | 'INVITE_WITHDRAWN'> };

/**
 * API-CTR-14 초대 거절 응답. 명세는 status(「연결 끊김」)만 있고 endReason 칸이 없다(src/api/MISSING.md).
 * 끊긴 이유가 필요하면 API-CTR-02 의 endReason(INVITE_DECLINED)을 읽는다
 */
export type DeclineInviteResult = { status: 'CANCELLED' };

/** API-CTR-11 GET /join/invitee */
export type Invitee = {
  /** 예: 이하* */
  nameMasked: string;
  phoneLast4: string;
};

/** API-CTR-12 GET /contracts/{contractId}/invite (초대받은 사람만) */
export type Invite = {
  /** 명세 타입은 Peer. 이 응답은 이 칸만 채움(API-CTR-12 설명 「보낸 사람 이름, 휴대폰 일부」) */
  creator: Required<Pick<Peer, 'name' | 'phoneMasked'>>;
  myRole: PartyRole;
  /** 보낸 때부터 3분 */
  expiresAt: string;
};

// ─── 실시간 알림 (내부·비동기 인터페이스 RT-01~16) ─────

export type RealtimeSignalType =
  // RT-01~05 연결
  | 'CONNECT_INVITED'
  | 'CONNECT_JOINED'
  | 'CONNECT_PEER_CONFIRMED'
  | 'CONNECT_CONFIRMED'
  | 'CONNECT_REJECTED'
  | 'CONNECT_CANCELLED'
  // RT-06~08 협상, 서명
  | 'OFFER_SENT'
  | 'OFFER_WITHDRAWN'
  | 'AGREED'
  | 'REOPENED'
  | 'ENDED'
  | 'PEER_SIGNED'
  | 'CONCLUDED'
  // RT-09 문서
  | 'DOCUMENT_READY'
  // RT-10~12 송금, 취소, 갚기
  | 'DISBURSED'
  | 'DISBURSE_FAILED'
  | 'UNSENT_24H'
  | 'CANCEL_REQUESTED'
  | 'CANCEL_ANSWERED'
  | 'CONTRACT_CANCELLED'
  | 'REPAID'
  | 'REPAY_FAILED'
  | 'REPAY_RETURNED'
  // RT-13~16 상환일, 연체, 변경, 완납
  | 'DUE_ALERT'
  | 'OVERDUE'
  | 'CHANGE_PROPOSED'
  | 'CHANGE_WITHDRAWN'
  | 'CHANGE_REJECTED'
  | 'CHANGE_EXPIRED'
  | 'CHANGE_ACCEPTED'
  | 'CHANGE_APPLIED'
  | 'CHANGE_SIGN_EXPIRED'
  | 'CHANGE_VOIDED'
  | 'CHANGE_ACCEPT_CANCELLED'
  | 'CHANGE_BATCH_ENDED'
  | 'FULLY_PAID';

/**
 * 약속 소식. 본문은 이것뿐이고 받은 앱은 그 약속의 GET 을 다시 부른다(src/api/realtime.ts).
 * type 은 RealtimeSignalType 의 값. 앱이 모르는 새 종류도 다시 읽으므로 넓게 둔다. 갚기와 연체(trade)가 보내는 소식은 version 이 null
 */
export type RealtimeSignal = { type: string; contractId: number; version: number | null };

// ─── 문서 (API-DOC-02, 03) ──────────────────────────────

/** 원문, 차용증, 회차 영수증, 완납 확인서, 거래 내역 증명서 */
export type DocumentKind = 'ORIGINAL' | 'SIGNED' | 'RECEIPT' | 'PAYOFF_CONFIRMATION' | 'TRANSACTION_CERTIFICATE';

/** PDF 만드는 중, 준비됨, 실패 */
export type DocumentStatus = 'GENERATING' | 'READY' | 'FAILED';

/** 문서 한 건(명세 이름 DocumentItem) */
export type DocumentItem = {
  documentId: number;
  /** 예: L-20261119-0042-2, R-20270131-0001 */
  docNo: string;
  /** 문서확인번호 (예: BR-2026-7K3Q-9FXA) */
  verifyCode: string | null;
  /** 차용증이면 두 사람 서명이 끝난 시각 */
  signedAt: string | null;
  kind: DocumentKind;
  /** 차용증 버전 */
  version: number | null;
  /** 변경 새 차용증(version 2 이상)이면 그 판을 만든 변경 요청 번호와 종류. 처음 차용증과 다른 문서는 null */
  changeId: number | null;
  changeType: ChangeType | null;
  /** 대체된 차용증이면 true */
  superseded: boolean;
  /** 영수증만 */
  installmentLabel: string | null;
  status: DocumentStatus;
  createdAt: string;
};

/** API-DOC-02 GET /contracts/{contractId}/documents */
export type DocumentList = {
  items: DocumentItem[];
  signatureRecord: { contractNo: string; signatures: { role: PartyRole; name: string; signedAt: string }[] } | null;
};

/** 영수증에 적는 사람. 아이디는 화면에만 쓰고 PDF 에는 이름만 있다 */
export type ReceiptParty = { name: string; loginId: string };

/** API-DOC-03 영수증 내용. 1차는 이자, 지연손해금 칸이 없고 계좌번호도 없다 */
export type ReceiptContent = {
  installmentLabel: string;
  /** 원래 상환일 'YYYY-MM-DD' */
  dueDate: string;
  amount: number;
  principal: number;
  /** 이 회차를 갚은 뒤 남은 돈 */
  remainingAfter: number;
  /** 이 회차를 갚은 뒤 남은 회차 수 */
  remainingInstallments: number;
  paidAt: string;
  /** 거래번호 (예: T-20270131-0193) */
  transferNo: string;
  /** 출금이체, 입금이체 은행 거래번호. 화면에는 쓰지 않고 PDF 에만 있다 */
  withdrawTranId: string;
  depositTranId: string;
  /** 갚을 때 효력이 있던 차용증 번호 */
  contractNo: string;
  lender: ReceiptParty;
  borrower: ReceiptParty;
};

/**
 * API-DOC-03 GET /documents/{documentId}. PDF 를 만드는 중이어도 200 으로 내용을 준다.
 * 지금 화면은 영수증만 열어 content 를 영수증 모양으로 둔다. 완납 확인서, 거래 내역 증명서는 그 화면(F9c, F9e)을 만들 때 더한다
 */
export type DocumentDetail = {
  document: DocumentItem;
  content: ReceiptContent;
  /** presigned 5분. READY 일 때만 있고 만드는 중이거나 실패면 null */
  url: string | null;
  urlExpiresAt: string | null;
};

// ─── 서명 전 원문 (API-DOC-01) ──────────────────────────

/** API-DOC-01 terms: 그 판 차용증에 적힌 조건. 처음 차용증은 합의한 조건. 차용증 요약(F4c s1)은 이 값으로 그린다 */
export type OriginalTerms = {
  amount: number;
  installments: { label: string; dueDate: string; amount: number }[];
};

/** 원문 종이의 당사자 한 칸. 주소는 적지 않는다(F-CTR-17) */
export type OriginalParty = {
  role: PartyRole;
  name: string;
  /** 'YYYY-MM-DD' */
  birthDate: string;
  /** 예: 010-****-2280 */
  phoneMasked: string;
  identityVerified: boolean;
};

/**
 * 원문 종이에 적힌 글(앱 가안, src/api/MISSING.md 「원문 글」). 명세 API-DOC-01 에는 없다.
 * 앱이 조항 글을 지어 그리지 않으려고 서버가 PDF 와 같은 글을 주기를 바라고, 목업이 먼저 준다
 */
export type OriginalContent = {
  parties: OriginalParty[];
  /** 「채무자는 채권자로부터 아래와 같이…」 */
  preamble: string;
  /** 제1~5조. 제2조 아래에는 terms 의 회차 표를 그린다 */
  articles: { no: number; title: string; body: string }[];
  /** 변경 새 차용증만: 「대체」 상자의 글(어느 차용증을 대체하는지). 없으면 상자를 그리지 않는다 */
  replaces?: string | null;
  /** 변경 새 차용증만: 「바뀐 내용」 조항의 표. 없으면 그리지 않는다 */
  changes?: OriginalChanges | null;
  /** 조항 아래 안내 세 줄 */
  notes: string[];
  /** 「계약일 두 사람 서명이 모두 끝난 날」. 원문에는 날짜를 미리 적지 않는다(F-CTR-17) */
  contractDateLine: string;
};

/** 변경 새 차용증 「바뀐 내용」 표. article 조항 아래에 그린다. before 가 null 이면 「없음」(새로 생긴 회차) */
export type OriginalChanges = {
  article: number;
  rows: { label: string; before: string | null; after: string }[];
  /** 표 아래 글. 예: 그대로인 회차 */
  note: string | null;
};

/** API-DOC-01 GET /contracts/{contractId}/document?type=ORIGINAL. PDF 를 만드는 중이면 status GENERATING 이고 url 은 null */
export type OriginalDocument = {
  documentId: number;
  contractNo: string;
  /** 서버 대조용 지문(소문자 16진수 64자). 앱은 받은 PDF 로 다시 계산해 서명에 싣는다 */
  docHash: string | null;
  /** presigned 5분 */
  url: string | null;
  urlExpiresAt: string | null;
  status: 'READY' | 'GENERATING';
  /** ORIGINAL 은 늘 false 로 본다(SIGNED 에서만 뜻이 있음) */
  downloadable: boolean;
  terms: OriginalTerms;
  /** 앱 가안. 없으면 원문 종이 대신 안내를 그린다 */
  content?: OriginalContent | null;
};

/** API-CTR-21 POST /contracts/{contractId}/reopen 요청 */
export type ReopenRequest = {
  /** 푸는 합의안. API-CTR-02 의 latestOffer.offerId. 지금 합의안과 다르면 VERSION_CONFLICT(409) */
  offerId: number;
};

/** API-CTR-21 응답 */
export type ReopenResult = {
  status: 'NEGOTIATING';
  turnRole: PartyRole;
};

/** API-CTR-22 필수 확인 2개(version 1 만). 둘 다 true 여야 서버가 저장한다 */
export type SignConsents = { readAll: boolean; eSignAgree: boolean };

/**
 * API-CTR-22 POST /contracts/{contractId}/sign 의 multipart 칸(처음 차용증 version 1).
 * signImage 는 PNG 바이트, docHash 는 앱이 받은 원문 PDF 로 계산한 SHA-256(소문자 16진수 64자)
 */
export type SignRequest = {
  version: number;
  signImage: Uint8Array;
  docHash: string;
  consents: SignConsents;
  identityVerificationId: string;
};

/** API-CTR-22 응답. 첫 서명이면 SIGNING, 둘째 서명이면 CONCLUDED(차용증 PDF 까지 만들어짐, 송금 기한 +24시간). 변경 새 차용증 서명은 REPAYING */
export type SignResult = {
  status: 'SIGNING' | 'CONCLUDED' | 'REPAYING';
  contractNo: string;
  signatures: DocumentSignature[];
  disburseDueAt?: string | null;
};

// ─── 도우미 (API-AI-01, 02, 09~11) ──────────────────────

/** API-AI-01 GET /assistant/settings. 처음에는 꺼져 있다 */
export type AssistantSettings = {
  enabled: boolean;
  /** 동의한 문구 버전. 끈 뒤에는 null */
  consentVersion: string | null;
};

/** API-AI-02 PUT /assistant/settings. 켤 때만 consentVersion 이 필요하다 */
export type AssistantSettingsUpdate = { enabled: true; consentVersion: string } | { enabled: false };

/** API-AI-09 기억한 답 하나 */
export type AssistantMemory = {
  memoryId: number;
  /** 누구와의 약속에 대한 답인지(빌려준 사람). 나 자신에 대한 답(다음 돈이 들어오는 날)이면 null */
  lenderName: string | null;
  /** 도우미가 물었던 것 */
  question: string;
  /** 기억한 답 */
  value: string;
  updatedAt: string;
};

/** API-AI-10 응답. value 는 서버가 저장한 값(개인정보를 가렸을 수 있음) */
export type AssistantMemoryUpdated = Pick<AssistantMemory, 'memoryId' | 'value' | 'updatedAt'>;

export type AssistantRunStatus = 'RUNNING' | 'NEEDS_USER' | 'SUCCEEDED' | 'FAILED';

/**
 * 못 불러온 약속 {contractId, lenderName} 이거나, 약속과 상관없는 알림 {code}(12-30 서버). 옛 가정인 이름 글도 받는다(src/api/MISSING.md).
 * code REVISE_DECLINED 는 다시 부탁한 말을 들어줄 수 없어(금액 줄이기, 회차 빼기) 앞의 요청안이 그대로 남은 것,
 * INCOME_UNKNOWN 은 지난 3달(이번 달은 뺌) 들어온 돈을 못 찾아 낼 수 있는지 확인하지 못한 것(checks.payable 은 true 로 온다)
 */
export type AssistantWarning = string | { contractId?: number; lenderName?: string | null; code?: string };

/** 마지막 실행. errorCode STOPPED_BY_USER 는 내가 멈춘 것 */
export type AssistantRun = {
  runId: string;
  status: AssistantRunStatus;
  contractIds: number[];
  steps: { name: string; done: boolean }[];
  noShortfall: boolean;
  errorCode: string | null;
  startedAt: string;
  warnings?: AssistantWarning[];
};

/** 도우미 질문(NEEDS_USER). 한 번에 하나, 한 번 짤 때 최대 3개 */
export type AssistantQuestion = {
  questionId: string;
  /** NEXT_INCOME_DATE 다음 돈이 들어오는 날, SHARE_DELAY 고르지 않은 다른 약속도 같이 바꿀지. 옛 서버는 주지 않는다 */
  topic?: 'NEXT_INCOME_DATE' | 'SHARE_DELAY' | null;
  text: string;
  chips: string[];
  /** 최근 3달 들어온 돈(날짜, 금액만) */
  recentIncome: { date: string; amount: number }[];
  /** 「매달 5일쯤 월급이 들어왔어요」. 명세에 없는 선택 칸(src/api/MISSING.md) */
  incomeNote?: string | null;
  /** 같은 실행에서 앞 질문에 한 답 「3/5 월급」(b12 「첫 번째 답」). 명세에 없는 선택 칸(src/api/MISSING.md) */
  previousAnswer?: string | null;
};

/** 보내기 전 자동 확인. 하나라도 false 면 보낼 수 없다 */
export type AssistantChecks = {
  totalSame: boolean;
  lastDateSame: boolean;
  payable: boolean;
  /** 「2/28에 있는 돈보다 8천원 많아요」. 명세에 없는 선택 칸(src/api/MISSING.md) */
  payableReason?: string | null;
};

export type AssistantDraftItem = {
  contractId: number;
  /** false 면 내가 고르지 않은 약속을 도우미가 같이 바꾼 것 */
  checked: boolean;
  before: ScheduleItem[];
  after: ScheduleItem[];
  why: string;
  message: string;
};

/** 「다른 안」. 명세에 모양이 없어 초안과 같은 모양으로 가정한다(src/api/MISSING.md) */
export type AssistantDraftOption = { title: string; kind: string; items: AssistantDraftItem[]; checks: AssistantChecks };

/** SENT 뒤로는 보낸 요청 상태를 따라 바뀐다: 확정 DONE, 거절과 기한 지남 REJECTED, 요청 취소 READY */
export type AssistantDraftStatus = 'READY' | 'SENT' | 'DONE' | 'REJECTED' | 'DISCARDED';

export type AssistantDraft = AssistantDraftOption & {
  draftId: string;
  status: AssistantDraftStatus;
  options: AssistantDraftOption[];
  /** 이번 변경에서 남은 요청 횟수(약속이 여러 개면 가장 적은 값). 변경 횟수가 아니라 화면의 「변경 N번 남음」에는 쓰지 않는다 */
  changeRequestsLeft: number;
};

/** 약속 고르기 목록 한 줄(빌린 약속만) */
export type AssistantContract = {
  contractId: number;
  lenderName: string;
  /** 「연체 3일」, 「2만원 모자람」. 연체도 모자람도 아니면 null 이고 앱이 채운다(domain/helper pickRow) */
  statusLine: string | null;
  /** false 면 변경 요청이 진행 중이거나 변경 3번을 다 써서 고를 수 없음 */
  selectable: boolean;
  /** 열린 변경 요청: PENDING 답 기다림, ACCEPTED 상대가 수락해 두 사람 서명 기다림, null 없음. 옛 서버는 주지 않는다(undefined) */
  pendingChangeStatus?: 'PENDING' | 'ACCEPTED' | null;
  /** 처음 모자라는 갚는 날. 모자라지 않거나, 서버가 통장을 못 읽었으면 null(둘을 가를 수 없음, src/api/MISSING.md) */
  shortfall: {
    date: string;
    /** 그날 갚을 돈 전부. 약속이 여러 개면 합친 값 */
    needed?: number | null;
    /** needed 에서 이 약속에서 모자란 돈 */
    lacking: number;
    /** 앞 회차를 내고 그날 남아 있을 것으로 계산한 돈. 0보다 작아지지 않는다 */
    balance?: number | null;
  } | null;
};

/** API-AI-03 GET /assistant/runs/latest. 도우미 탭이 이 값으로 화면을 고른다(src/domain/helper.ts) */
export type AssistantLatest = {
  assistantEnabled: boolean;
  run: AssistantRun | null;
  question: AssistantQuestion | null;
  draft: AssistantDraft | null;
  /** 마지막으로 끝난 요청. answer 는 거절 REJECTED, 기한 지남 EXPIRED(옛 서버는 주지 않음). reason 은 거절이고 상대가 글을 썼을 때만 */
  lastRejection: { contractId: number; date: string; answer?: 'REJECTED' | 'EXPIRED' | null; reason: string | null } | null;
  contracts: AssistantContract[];
};

/** API-AI-04, 08 응답 */
export type AssistantRunAccepted = { runId: string; status: AssistantRunStatus };

/** API-AI-05 본문 */
export type AssistantAnswer = { questionId: string; value: string; remember: boolean };

// ─── 오류 ───────────────────────────────────────────────

/**
 * API 오류 형태. 목업과 실제 호출이 같은 모양으로 던진다.
 * 명세 Error 는 {code, message, fieldErrors, details, traceId}. status 는 HTTP 상태로 앱이 붙인다.
 * v0.5 의 nextAction 은 없어졌다. 다음 할 일은 ContractDetail.myAction, TransferStatus.nextAction, details 로 본다.
 */
export type ApiError = {
  code: string;
  /** 화면에 그대로 보여 줄 수 있는 문장 */
  message: string;
  /** HTTP 상태. 네트워크 오류, 타임아웃은 0 */
  status: number;
  /** 입력 오류일 때 항목별 이유 */
  fieldErrors?: { field: string; reason: string }[];
  /** 오류별 추가 값 (예: ONBOARDING_INCOMPLETE 의 nextStep, INVALID_STATE 의 status) */
  details?: Record<string, unknown>;
  /** 요청 번호(gateway 의 X-Trace-Id). 사용자에게 안내하고 로그를 찾을 때 쓴다 */
  traceId?: string;
};

// ─── 끝난 약속 (F9c 완납, F9d 끝난 약속 보기, F9e 끝난 약속 상세) ─────────
// 13번 묶음에서 탁유진이 더함(PR 제목에 [types]). 모양은 API 명세 v0.6.41 API-CTR-01, API-DOC-01, API-DOC-03 그대로다.

/** API-CTR-01 scope=CLOSED 의 closedType. PAID_OFF = 완납, CANCELLED_OR_ENDED = 취소와 협상 종료. 없으면 전체 */
export type ClosedType = 'PAID_OFF' | 'CANCELLED_OR_ENDED';

/** API-DOC-03 완납 확인서 회차 한 줄. receiptDocumentId 로 그 회차 영수증(API-DOC-03)을 연다(PDF 에는 receiptDocNo 만) */
export type PayoffInstallment = {
  label: string;
  paidAt: string;
  amount: number;
  receiptDocNo: string;
  receiptDocumentId: number;
};

/** API-DOC-03 완납 확인서 내용. 1차는 이자, 지연손해금 칸이 없다 */
export type PayoffContent = {
  /** 차례를 붙이기 전 약속 번호(L-20261119-0042) */
  baseContractNo: string;
  /** 마지막 차용증 번호(L-20261119-0042-2) */
  lastContractNo: string;
  disbursedAt: string;
  paidOffAt: string;
  principal: number;
  paidTotal: number;
  /** 늘 0 */
  remaining: number;
  installments: PayoffInstallment[];
  /** 두 사람. 아이디는 영수증 내용(ReceiptParty)과 같은 모양의 가안 칸이라 없을 수 있다(MISSING.md 「끝난 약속」) */
  lender: { name: string; loginId?: string | null };
  borrower: { name: string; loginId?: string | null };
};

/** API-DOC-03 거래 내역 증명서의 송금 한 건(성공한 송금만) */
export type CertificateItem = {
  kind: 'DISBURSE' | 'REPAY';
  /** 갚기만. 대여 송금은 null */
  installmentLabel: string | null;
  fromName: string;
  toName: string;
  amount: number;
  withdrawnAt: string;
  depositedAt: string;
  withdrawTranId: string;
  depositTranId: string;
};

/** API-DOC-03 거래 내역 증명서 내용 */
export type CertificateContent = {
  baseContractNo: string;
  lastContractNo: string;
  items: CertificateItem[];
  disbursedTotal: number;
  repaidTotal: number;
  remaining: number;
};

/** API-DOC-03 완납 확인서(kind PAYOFF_CONFIRMATION). url 은 READY 일 때만 */
export type PayoffDocumentDetail = Omit<DocumentDetail, 'content'> & { content: PayoffContent };

/** API-DOC-03 거래 내역 증명서(kind TRANSACTION_CERTIFICATE). url 은 READY 일 때만 */
export type CertificateDocumentDetail = Omit<DocumentDetail, 'content'> & { content: CertificateContent };

/**
 * API-DOC-01 GET /contracts/{contractId}/document?type=SIGNED&version=n. 서명한 차용증 한 판.
 * downloadable 이 false 면(송금 전에 취소된 약속) 앱은 보기만 하고 내려받기를 잠근다. docHash 는 ORIGINAL 만이라 null
 */
export type SignedDocument = Omit<OriginalDocument, 'content'>;
