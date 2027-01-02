// 예외 상태 스위치 · 주인: 진성민
// 개발 모드에서만 화면 오른쪽 아래 버튼(src/dev/DevStatePanel)으로 켜고 끈다.
// 목업(src/api/mock)이 이 값을 읽어 예외 응답을 흉내 낸다. 실제 API 모드에서는 쓰지 않는다.
// 시안의 「예외 보기」 버튼은 앱에 넣지 않고 이 스위치로 대신한다.
// 읽는 목업이 아직 없는 스위치(만료됨)는 다른 PR(변경)이나 다른 담당 화면(송금과 갚기, 도우미)이 쓸 자리라 지우지 않는다.
// 아래 DevFlags 의 「───」 구분 주석은 코드 정리용이다. 패널에는 묶음 제목 없이 DEV_FLAG_LABELS 순서대로 한 줄씩 나온다.

import { create } from 'zustand';

export type DevFlags = {
  // ─── 공통 ───
  /** 네트워크 오류: 모든 목업 호출이 NETWORK_ERROR 로 실패 */
  networkError: boolean;
  /** 약속 없음: 목록 응답이 빈 배열 (F1e 홈, 약속 없음) */
  emptyList: boolean;

  // ─── 상환 중 약속 (src/api/contract.ts) ───
  /** 연체: 2-2회차가 어제 기한인 OVERDUE 회차가 되고 빌린 사람은 갚을 수 있음(payable). 계약은 REPAYING 그대로 */
  overdue: boolean;
  /** 변경 요청 답 기다림: pendingChange 에 2-2회차 미루기 요청(PENDING) */
  changePending: boolean;
  /**
   * 거절됨: 이하린이 보낸 2-2회차 미루기 요청이 거절됨(7c). 열린 요청이 없어 pendingChange 는 null 이고,
   * 거절돼도 요청 1번을 쓴 것이라 changeLimits.requestsInCurrent = 1. 거절 이유가 담긴 요청(REJECTED)은
   * API-CTR-33 변경 이력에서 오므로 fixtures 의 rejectedRequest 는 변경 PR 에서 연결한다.
   * 「변경 요청 답 기다림」이 켜져 있으면 그쪽이 먼저다
   */
  rejected: boolean;
  /** 변경 3번 다 씀: changeLimits.changesUsed = changesMax */
  changeQuotaUsedUp: boolean;
  /** 오늘 갚는 날: 2-2회차 기한이 오늘이 되고 빌린 사람은 갚을 수 있음(payable, F5c b1). 「연체」가 켜져 있으면 그쪽이 먼저 */
  repayDueToday: boolean;
  /** 갚기 확인 중: 오늘 낸 2-2회차 갚기를 은행이 확인 중(pendingRepayment CONFIRMING, F5a b3, F5c b3). 확인 중에는 갚기 버튼이 꺼진다 */
  repayConfirming: boolean;
  /** 볼 수 없는 약속: 기본 이야기 약속(42, 1042)의 상세, 회차, 문서가 NOT_PARTY(403) → F5a, F5c, F6f a2 「이 약속을 볼 수 없어요」 */
  notParty: boolean;

  // ─── 문서 (src/api/document.ts) ───
  /** 영수증 PDF 만드는 중: 문서 상세(API-DOC-03)가 GENERATING, url 없음 → 「PDF 만드는 중」 잠김(F5a b4, F6f b2). 끄면 다음 다시 읽기에서, 켜 두어도 10번(약 30초) 뒤 풀린다 */
  documentGenerating: boolean;
  /** 영수증 PDF 실패: 문서 상세가 FAILED, url 없음 → 「PDF 저장」을 누르면 a3 「영수증 PDF를 저장하지 못했어요」 */
  documentFailed: boolean;

  // ─── 도우미 (src/api/assistant.ts) ───
  /**
   * 도우미 꺼짐: 도우미 설정(API-AI-01)이 꺼짐으로 오고 기억한 답(API-AI-09)은 빈 목록(src/api/assistant.ts).
   * F5c 도우미 「열기 ›」가 F5d 대신 s2 켜기 동의로 간다. 켜져 있는 동안에는 켜기(API-AI-02)를 해도 꺼짐으로 읽힌다
   */
  helperOff: boolean;

  // ─── 아직 읽는 목업 없음 (다른 PR, 다른 담당 화면이 쓸 자리) ───
  /**
   * 만료됨: 보낸 변경 요청이 24시간 답이 없어 EXPIRED. 그 변경은 끝나(ENDED) pendingChange 는 null 이라 상세는 그대로다.
   * 만료된 요청은 fixtures 의 expiredRequest(API-CTR-33 변경 이력용)이고 변경 PR 에서 연결한다
   */
  expired: boolean;
  /** 잔액 부족: 대여 송금(F4f a2), 갚기(F6a a3)에서 INSUFFICIENT_BALANCE */
  insufficientBalance: boolean;
  // ─── 대여 송금 F4f (src/api/mock/fixtures/fund.ts) ───
  /** 하루 이체 한도: DAILY_LIMIT_EXCEEDED(422) → a5. 돈은 빠지지 않고 약속은 보내기 전 그대로 */
  fundDailyLimit: boolean;
  /** 모의은행 점검: BANK_MAINTENANCE(503) → a3 */
  fundMaintenance: boolean;
  /** 은행 연결 안 됨: UPSTREAM_UNAVAILABLE(503) → a12 */
  fundUnavailable: boolean;
  /** 취소 요청, 거두기, 동의, 거절을 서버가 받았는데 응답만 못 받음(TIMEOUT) */
  cancelReplyLost: boolean;
  /**
   * 카카오 미연동 로그인(a1): 연동 안 된 카카오 계정으로 로그인하면 KAKAO_NOT_LINKED(404) 로 실패
   * → F1a 알림창 a1 「아직 연결 안 됐어요」. 카카오로 가입하는 경로는 없다(12.09 팀 확정). 가입 목업(signup.ts, 탁유진)이 읽는다
   */
  kakaoNotLinked: boolean;

  // ─── 로그인 F1g (src/api/mock/fixtures/auth.ts, 탁유진) ───
  /** 다른 기기 로그인 끊음: 로그인 응답 replacedOtherDevice=true → F1g 토스트 「다른 기기의 로그인을 끊었어요」(F-USR-14) */
  loginReplacedDevice: boolean;
  /**
   * 다른 기기에서 로그인됨: 다음 목업 요청이 SESSION_REPLACED(401) → 토큰을 지우고 F1a(안내창 없음, F-USR-14). 세션이 끝나면 저절로 꺼진다(mock/index.ts).
   * 아래 것과 함께, 스위치 전체를 손으로 적는 다른 목업 시험이 이 둘까지 적지 않아도 되게 선택 값이다
   */
  sessionReplaced?: boolean;
  /** 로그인 끝남: 다음 목업 요청이 UNAUTHENTICATED(401, 갱신 토큰 끝남 등) → 토큰을 지우고 F1a. 저절로 꺼지는 것은 위와 같다 */
  sessionEnded?: boolean;
  /** 로그인 너무 많이 시도: 아이디, 비밀번호가 맞아도 RATE_LIMITED(429) → 비밀번호 칸 아래 서버 글 */
  loginRateLimited: boolean;

  // ─── 연결 F2 (src/api/mock/fixtures/connect.ts). 화면 번호는 피그마 「1208 프론트」 F2a~F2d 알림창 ───
  /**
   * 주계좌 없음: 차용증 쓰기 시작(API-CTR-04), QR 찍기(06), 초대 수락(13)이 ONBOARDING_INCOMPLETE(details.nextStep=ACCOUNT),
   * 내 정보(API-USR-19)는 primaryAccount=null → F2a 알림창 a0 「주계좌를 먼저 등록해 주세요」
   */
  noMainAccount: boolean;
  /** QR 만료: QR 갱신, QR 찍기가 JOIN_EXPIRED, 띄운 QR 은 CONNECT_EXPIRED 로 끝남 → F2a a1 「3분이 지났어요」, F2d a1 「이 QR은 쓸 수 없어요」 */
  qrExpired: boolean;
  /** 이미 쓴 QR: QR 찍기가 JOIN_EXPIRED → F2d a1 */
  qrAlreadyUsed: boolean;
  /** 내 QR: QR 찍기가 JOIN_EXPIRED → F2d a1 */
  qrSelfScan: boolean;
  /**
   * 상대가 아니라고 함: 상대 확인 중인 연결이 CONNECT_REJECTED(상대가 끊음)로 끝남 → F2a a2, F2d a3 「연결이 끊겼어요」.
   * 내가 「아니에요」를 누르는 확인창(F2a a3, F2d a2)과 끊은 뒤 화면(F2e 연결 안 됨)은 스위치 없이 rejectConnect 로 본다
   */
  connectRejected: boolean;
  /** 없는 아이디: 초대 대상 찾기가 INVITEE_NOT_FOUND → F2b a1 */
  inviteeNotFound: boolean;
  /** 초대 만료: 보낸 초대는 INVITE_EXPIRED 로 끝나고(F2b a4), 받은 초대 열기는 INVITE_EXPIRED(410, F2c a1) */
  inviteExpired: boolean;
  /** 초대 거둠: 받은 초대가 INVITE_WITHDRAWN 으로 끝나고 열기는 410 → F2c a4 */
  inviteWithdrawn: boolean;
  /** 초대 거절당함: 보낸 초대가 INVITE_DECLINED 로 끝남 → F2b a5 */
  inviteDeclined: boolean;
  /** 내 초대 아님: 받은 초대 열기가 NOT_INVITEE → F2c a2 */
  notInvitee: boolean;
  /**
   * 초대 응답 못 받음: 초대 보내기(API-CTR-04), 거두기(10), 받기(13), 거절(14)이 서버에서는 되고 응답만 TIMEOUT.
   * 보내기 → F2b 「초대를 보냈는지 확인하지 못했어요」(초대는 하나 생김), 거두기 → 다시 읽은 상세로 홈.
   * 받기, 거절(F2c) → 다시 읽은 초대와 상세로 s3, 홈
   */
  inviteReplyLost: boolean;

  // ─── 협상 F3 (src/api/mock/fixtures/negotiate.ts). 화면 번호는 피그마 「1208 프론트」 F3a, F3b 알림창 ───
  /** 내용 바뀜: 제안, 거두기, 합의, 거절 요청이 VERSION_CONFLICT(409) → F3a a6, F3b a9 「내용이 바뀌었어요」 */
  negotiateConflict: boolean;
  /** 합의 못 마침: 합의(API-CTR-18)가 UPSTREAM_UNAVAILABLE(503), 협상은 그대로 → F3a a7, F3b a10 「지금 합의를 마치지 못했어요」 */
  agreeUnavailable: boolean;
  /** 거둘 수 없음: 제안 거두기(API-CTR-16)가 INVALID_STATE(409, 상대가 이미 답함) → F3a a6, F3b a9 */
  offerNotWithdrawable: boolean;
  /**
   * 역제안 5번 다 씀: 협상 중 상세의 counterRemaining 이 0 → 「역제안」 막힘, F3b a1. 그래도 역제안을 보내면 COUNTER_LIMIT_EXCEEDED(협상은 그대로).
   * 서명 단계 상세에도 0 → F4c 「고칠 곳이 있어요, 다시 협상」 막힘
   */
  counterUsedUp: boolean;

  // ─── 서명 F4 (src/api/mock/fixtures/sign.ts) ───
  /** 안전 확인 응답 못 받음: 안전 확인(API-CTR-20)이 서버에서는 되고 응답만 TIMEOUT → 다시 읽은 상세로 원문(F4c)이나 멈춤(F4b, F4m) */
  safetyReplyLost: boolean;
  /** 이미 안전 확인에 답함: 다른 기기에서 먼저 통과한 것으로 보고 SAFETY_ALREADY_ANSWERED(409) → 다시 읽은 상세로 */
  safetyAnswered: boolean;
  /**
   * 합의안 바뀜: 안전 확인(API-CTR-20)이나 다시 협상(API-CTR-21)이 닿기 직전에 새로 합의한 것으로 두어 VERSION_CONFLICT(409)
   * → 앞의 답을 지우고 새 조건으로 처음부터. 켜 두면 보낼 때마다 또 바뀐다
   */
  signOfferChanged: boolean;
  /** 원문 만드는 중: 서명 전 원문(API-DOC-01 ORIGINAL)이 GENERATING, url 없음 → F4c 요약은 그리고 원문 자리는 「원문을 만들고 있어요」. 끄면 다음 다시 읽기에서 풀린다 */
  originalGenerating: boolean;
  /** 원문 지문 다름: 서버 지문(docHash)이 앱이 받은 PDF 로 계산한 값과 다름 → F4c 「받은 원문이 서버 원문과 달라요」, 서명은 열리지 않는다 */
  originalHashMismatch: boolean;
  /** 원문 받기 실패: 원문 PDF 바이트 받기가 NETWORK_ERROR → F4c 「원문을 받지 못했어요」, 「다시 받기」(상세와 원문 정보는 읽힘) */
  originalFetchFail: boolean;
  /** 다시 협상 응답 못 받음: 다시 협상(API-CTR-21)이 서버에서는 되고 응답만 TIMEOUT → 다시 읽은 상세로 협상 화면 */
  reopenReplyLost: boolean;
  /** 서명 저장 못 함: 서명(API-CTR-22)이 UPSTREAM_UNAVAILABLE(503), 저장하지 않음 → F4c s5 「지금 서명을 마치지 못했어요」, 같은 인증으로 「다시 시도」 */
  signUnavailable: boolean;
  /** 서명 지문 다름: 서명이 HASH_MISMATCH(409, 서버 원문이 그사이 바뀜) → 원문을 다시 받고 원문 읽기부터 */
  signHashMismatch: boolean;
  /** 서명 본인 아님: 서명이 IDENTITY_MISMATCH(403, 포트원 인증한 사람이 이 회원이 아님) → F4c a1 「본인 확인이 안 됐어요」 */
  signIdentityMismatch: boolean;
  /** 서명 응답 못 받음: 서명이 서버에서는 저장되고 응답만 TIMEOUT → 다시 보내지 않고 다시 읽은 상세로 s3(상대 서명 기다림) */
  signReplyLost: boolean;
  /** 서명 요청 사라짐: 서명이 서버에 닿지 않고 TIMEOUT(저장 안 됨) → 다시 읽어도 내 서명이 없어 「지금 서명을 마치지 못했어요」, 「다시 시도」 */
  signRequestLost: boolean;
  // 아래 넷은 차용증 보기 목업(fixtures/signedPaper.ts)만 읽어 선택 값이다
  /** 차용증 PDF 만드는 중: 서명한 차용증(API-DOC-01 SIGNED)이 GENERATING, url 없음 → F4n 「PDF 만드는 중」. 끄면 다음 다시 읽기에서 「준비됐어요」 */
  signedPdfMaking?: boolean;
  /** 차용증 PDF 받기 실패: PDF 바이트 받기가 NETWORK_ERROR → F4n 뷰어 「PDF를 불러오지 못했어요」, 내려받기 실패 알림창 */
  signedPdfFail?: boolean;
  /** 차용증 PDF 주소 만료: 첫 받기가 403 → 주소를 다시 읽어 한 번 더 받는다(화면은 그대로 열림) */
  signedPdfExpired?: boolean;
  /** 차용증 PDF 가 원문과 다름: 서명한 차용증(API-DOC-01 SIGNED)이 DOCUMENT_INTEGRITY_FAILED(500) → F4n 「차용증을 열 수 없어요」, 7n 과 뷰어는 그 자리에 안내. 다시 불러오기 없음 */
  signedPdfBroken?: boolean;

  // ─── 내 정보 F10 (src/api/mock/fixtures/user.ts, 탁유진) ───
  /** 바꿀 계좌 없음: 주계좌 후보(API-USR-06, purpose=CHANGE)가 빈 목록 → F10b 「바꿀 수 있는 다른 본인 계좌가 없어요」 */
  noAccountCandidates: boolean;
  /** 계좌 등록 실패: 계좌 등록 시작(API-TR-11)이 UPSTREAM_UNAVAILABLE(503) → F10b a2, F1c a3(「가입 때 등록된 계좌 없음」과 같이) 「계좌를 등록하지 못했어요」 */
  accountRegisterFail: boolean;
  /** 이미 다른 아이디의 카카오: 카카오 연동(API-USR-15)이 KAKAO_ALREADY_LINKED(409) → F10c 알림창 a2 */
  kakaoAlreadyLinked: boolean;
  // 아래 셋은 상환 알림 목업(fixtures/notice.ts)만 읽어 선택 값이다. 스위치 전체를 손으로 적는 다른 목업 시험이 이 셋까지 적지 않아도 된다
  /** 상환 알림 못 읽음: 상환 알림 설정(API-NTF-05)이 UPSTREAM_UNAVAILABLE(503) → F10a, F10h 「불러오지 못했어요」 */
  alertReadFail?: boolean;
  /** 상환 알림 저장 못 함: 상환 알림 켜기, 끄기(API-NTF-06)가 UPSTREAM_UNAVAILABLE(503) → 토스트, 스위치는 그대로 */
  alertSaveFail?: boolean;
  /** 상환 알림 날 없음: API-NTF-05 daysBefore 가 빈 목록 → F10h 「이렇게 알려요」 카드 없음 */
  alertNoDays?: boolean;

  // ─── 알림함 F9a, F9b (src/api/mock/fixtures/inbox.ts, 탁유진). 상환 알림 셋과 같은 까닭으로 선택 값이다 ───
  /** 이하린(빌린 사람) 알림함: 갚을 약속 42 의 피그마 F9a s1. 말풍선 이름을 이하린으로, 알림함의 오늘을 2027-03-02 로 바꾼다. 꺼져 있으면 박도윤 F9b */
  inboxBorrower?: boolean;
  /** 알림 하나도 없음: 알림함(API-NTF-01) groups 가 빈 목록, 안 읽은 수 0 → F9a b3, F9b b1 */
  inboxEmpty?: boolean;
  /** 알림함 못 읽음: 알림함과 안 읽은 수(API-NTF-01, 02)가 UPSTREAM_UNAVAILABLE(503) → F9a a1, 홈 종 숫자 없음 */
  inboxReadFail?: boolean;
  /** 모두 읽음 못 함: API-NTF-04 가 UPSTREAM_UNAVAILABLE(503) → 토스트, 점은 그대로 */
  inboxReadAllFail?: boolean;

  // ─── 본인인증, 계정 찾기 F1h (src/lib/identity.ts, src/api/mock/fixtures/auth.ts, 탁유진) ───
  /** 본인인증 창 실패: 목업 포트원 창이 실패나 취소로 끝남 → F1b 알림창 a2, F1h 토스트 */
  identityFailed: boolean;
  /** 가입한 아이디 없음: 아이디 찾기(API-USR-17)가 ACCOUNT_NOT_FOUND(404) → F1h 알림창 a3 */
  accountNotFound: boolean;

  // ─── 가입 F1b (src/api/mock/fixtures/signup.ts, 탁유진) ───
  /** 이미 쓰는 아이디: 아이디 확인(API-USR-01) available=false, 가입 시작(API-USR-02) LOGIN_ID_TAKEN(409) → F1b a5 */
  loginIdTaken: boolean;
  /** 만 19세 미만: 본인인증 확인(API-USR-05) UNDERAGE(403) → F1b a3 */
  signupUnderage: boolean;
  /** 이미 가입한 사람: API-USR-05 DUPLICATE_IDENTITY(409, details.maskedLoginId) → F1b a4 */
  signupDuplicate: boolean;
  /** 진행하던 가입 있음: API-USR-05 가 resumeLoginId 를 줌 → F1b a7 */
  signupResume: boolean;
  /** 본인인증 결과 모름: API-USR-05 UPSTREAM_UNAVAILABLE(503) → F1b a8. 끄고 「다시 확인하기」를 누르면 성공 */
  signupResultUnknown: boolean;
  /** 가입 시간 지남: API-USR-04, 05 SIGNUP_EXPIRED(410) → 토스트 뒤 F1b s1 처음부터 */
  signupExpired: boolean;
  /** 은행 답이 늦음: API-USR-06(가입 후보) UPSTREAM_UNAVAILABLE(503) → F1c a2 */
  bankSlow: boolean;
  /**
   * 가입 때 등록된 계좌 없음: 가입 후보(API-USR-06 SIGNUP)가 빈 목록 → F1c 가 계좌 등록(API-TR-11 SIGNUP)을 저절로 보내고, 등록하면 그 계정 후보가 생긴다.
   * F1c 를 열기 전에 켠다(계좌가 보인 뒤에 켜면 저절로 보내지 않고 「계좌 등록」 버튼). 가입 후보 목업만 읽어 선택 값이다
   */
  signupNoAccount?: boolean;
  /** 가입 마치기 실패: API-USR-08 UPSTREAM_UNAVAILABLE(503) → F1d a4. 끄고 「다시 시도」를 누르면 성공 */
  signupFinishFail: boolean;
  /**
   * PIN 잠김: 5번 틀린 것으로 본다. 내 정보 pinLocked=true, PIN 승인(API-USR-09)은 PIN_LOCKED(423) → F1i a2, F10g 도 같은 창.
   * F1j 로 새 PIN 을 정하면 새로 고치기 전까지 켜져 있어도 풀린다(fixtures/pin.ts)
   */
  pinLocked: boolean;
};

export type DevFlag = keyof DevFlags;

/**
 * 패널에 보이는 순서와 이름. 묶음 제목 없이 이 순서대로 나열되고, 「주계좌 없음」부터 연결 스위치 11개, 이어서 협상 스위치 4개가 온다.
 * 읽는 목업이 아직 없는 스위치는 끝에 「(목업 없음)」을 붙이고, 목업을 연결하는 PR 에서 뗀다
 */
export const DEV_FLAG_LABELS: Record<DevFlag, string> = {
  networkError: '네트워크 오류',
  emptyList: '약속 없음(빈 목록)',
  overdue: '연체',
  changePending: '변경 요청 답 기다림',
  rejected: '거절됨(변경 요청, 7c)',
  changeQuotaUsedUp: '변경 3번 다 씀',
  repayDueToday: '오늘 갚는 날(F5c b1)',
  repayConfirming: '갚기 확인 중(F5a b3, F5c b3)',
  notParty: '볼 수 없는 약속(F5a, F5c, F6f a2)',
  documentGenerating: '영수증 PDF 만드는 중(F5a b4, F6f b2)',
  documentFailed: '영수증 PDF 실패(F6f a3)',
  helperOff: '도우미 꺼짐(F5c s2)',
  expired: '만료됨(변경 요청) (목업 없음)',
  insufficientBalance: '잔액 부족(F4f a2, F6a a3)',
  fundDailyLimit: '하루 이체 한도(F4f a5)',
  fundMaintenance: '모의은행 점검(F4f a3)',
  fundUnavailable: '은행 연결 안 됨(F4f a12)',
  cancelReplyLost: '취소 요청 응답 못 받음(F4f)',
  kakaoNotLinked: '카카오 미연동 로그인(F1a a1)',
  loginReplacedDevice: '다른 기기 로그인 끊음(F1g)',
  sessionReplaced: '다른 기기에서 로그인됨(F1a)',
  sessionEnded: '로그인 끝남(F1a)',
  loginRateLimited: '로그인 너무 많이 시도(F1g)',
  noMainAccount: '주계좌 없음(F2a a0)',
  qrExpired: 'QR 만료(F2a a1, F2d a1)',
  qrAlreadyUsed: '이미 쓴 QR(F2d a1)',
  qrSelfScan: '내 QR 찍음(F2d a1)',
  connectRejected: '상대가 아니라고 함(F2a a2, F2d a3)',
  inviteeNotFound: '없는 아이디(F2b a1)',
  inviteExpired: '초대 만료(F2b a4, F2c a1)',
  inviteWithdrawn: '초대 거둬짐(F2c a4)',
  inviteDeclined: '초대 거절당함(F2b a5)',
  notInvitee: '내 초대 아님(F2c a2)',
  inviteReplyLost: '초대 응답 못 받음(F2b, F2c)',
  negotiateConflict: '내용 바뀜(F3a a6, F3b a9)',
  agreeUnavailable: '합의 못 마침(F3a a7, F3b a10)',
  offerNotWithdrawable: '거둘 수 없음(F3a a6, F3b a9)',
  counterUsedUp: '역제안 5번 다 씀(F3b a1, F4c, F4h 다시 협상 막힘)',
  safetyReplyLost: '안전 확인 응답 못 받음(F4a, F4h)',
  safetyAnswered: '이미 안전 확인에 답함(F4a, F4h)',
  signOfferChanged: '합의안 바뀜(F4a, F4c, F4h)',
  originalGenerating: '원문 만드는 중(F4c, F4h)',
  originalHashMismatch: '원문 지문 다름(F4c, F4h)',
  originalFetchFail: '원문 받기 실패(F4c, F4h)',
  reopenReplyLost: '다시 협상 응답 못 받음(F4c, F4h)',
  signUnavailable: '서명 저장 못 함(F4c s5, F4h s4)',
  signHashMismatch: '서명 지문 다름(F4c s5, F4h s4)',
  signIdentityMismatch: '서명 본인 아님(F4c a1, F4h a3)',
  signReplyLost: '서명 응답 못 받음(F4c s5, F4h s4)',
  signRequestLost: '서명 요청 사라짐(F4c s5, F4h s4)',
  signedPdfMaking: '차용증 PDF 만드는 중(F4n)',
  signedPdfFail: '차용증 PDF 받기 실패(F4n)',
  signedPdfExpired: '차용증 PDF 주소 만료(F4n)',
  signedPdfBroken: '차용증 PDF가 원문과 다름(F4n)',
  noAccountCandidates: '바꿀 계좌 없음(F10b)',
  accountRegisterFail: '계좌 등록 실패(F10b a2, F1c a3)',
  kakaoAlreadyLinked: '이미 다른 아이디의 카카오(F10c a2)',
  alertReadFail: '상환 알림 못 읽음(F10a, F10h)',
  alertSaveFail: '상환 알림 저장 못 함(F10a, F10h)',
  alertNoDays: '상환 알림 날 없음(F10h)',
  inboxBorrower: '이하린 알림함(F9a)',
  inboxEmpty: '알림 하나도 없음(F9a b3, F9b b1)',
  inboxReadFail: '알림함 못 읽음(F9a a1)',
  inboxReadAllFail: '모두 읽음 못 함(F9a, F9b)',
  identityFailed: '본인인증 창 실패(F1b a2, F1h)',
  accountNotFound: '가입한 아이디 없음(F1h a3)',
  loginIdTaken: '이미 쓰는 아이디(F1b a5)',
  signupUnderage: '만 19세 미만(F1b a3)',
  signupDuplicate: '이미 가입한 사람(F1b a4)',
  signupResume: '진행하던 가입 있음(F1b a7)',
  signupResultUnknown: '본인인증 결과 모름(F1b a8)',
  signupExpired: '가입 시간 지남(F1b)',
  bankSlow: '은행 답이 늦음(F1c a2)',
  signupNoAccount: '가입 때 등록된 계좌 없음(F1c)',
  signupFinishFail: '가입 마치기 실패(F1d a4)',
  pinLocked: 'PIN 잠김(F1i a2, F10g)',
};

const initialFlags: DevFlags = {
  networkError: false,
  emptyList: false,
  overdue: false,
  changePending: false,
  rejected: false,
  changeQuotaUsedUp: false,
  repayDueToday: false,
  repayConfirming: false,
  notParty: false,
  documentGenerating: false,
  documentFailed: false,
  expired: false,
  helperOff: false,
  insufficientBalance: false,
  fundDailyLimit: false,
  fundMaintenance: false,
  fundUnavailable: false,
  cancelReplyLost: false,
  kakaoNotLinked: false,
  loginReplacedDevice: false,
  sessionReplaced: false,
  sessionEnded: false,
  loginRateLimited: false,
  noMainAccount: false,
  qrExpired: false,
  qrAlreadyUsed: false,
  qrSelfScan: false,
  connectRejected: false,
  inviteeNotFound: false,
  inviteExpired: false,
  inviteWithdrawn: false,
  inviteDeclined: false,
  notInvitee: false,
  inviteReplyLost: false,
  negotiateConflict: false,
  agreeUnavailable: false,
  offerNotWithdrawable: false,
  counterUsedUp: false,
  safetyReplyLost: false,
  safetyAnswered: false,
  signOfferChanged: false,
  originalGenerating: false,
  originalHashMismatch: false,
  originalFetchFail: false,
  reopenReplyLost: false,
  signUnavailable: false,
  signHashMismatch: false,
  signIdentityMismatch: false,
  signReplyLost: false,
  signRequestLost: false,
  signedPdfMaking: false,
  signedPdfFail: false,
  signedPdfExpired: false,
  signedPdfBroken: false,
  noAccountCandidates: false,
  accountRegisterFail: false,
  kakaoAlreadyLinked: false,
  alertReadFail: false,
  alertSaveFail: false,
  alertNoDays: false,
  inboxBorrower: false,
  inboxEmpty: false,
  inboxReadFail: false,
  inboxReadAllFail: false,
  identityFailed: false,
  accountNotFound: false,
  loginIdTaken: false,
  signupUnderage: false,
  signupDuplicate: false,
  signupResume: false,
  signupResultUnknown: false,
  signupExpired: false,
  bankSlow: false,
  signupNoAccount: false,
  signupFinishFail: false,
  pinLocked: false,
};

type DevState = DevFlags & {
  toggle: (flag: DevFlag) => void;
  reset: () => void;
};

export const useDevState = create<DevState>()((set) => ({
  ...initialFlags,
  toggle: (flag) => set((state) => ({ [flag]: !state[flag] })),
  reset: () => set(initialFlags),
}));

/** 훅 밖(목업 함수 등)에서 지금 스위치 값을 읽는다 */
export function getDevFlags(): DevFlags {
  const { toggle: _toggle, reset: _reset, ...flags } = useDevState.getState();
  return flags;
}
