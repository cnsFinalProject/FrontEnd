# API 명세 v0.6.15 에 없는 것

기준: API 명세 초안 v0.6.15(2026-12-14). 목업에 먼저 만든 응답 중 명세에 없는 것과, 화면에 필요한데 명세에 없는 값을 한 줄씩 적는다. 백엔드와 맞출 때 이 목록을 넘긴다.

## 목업과 앱이 명세와 다르게 쓰는 것

| 무엇 | 목업이나 앱에서 쓰는 모양 | 쓰는 화면 | 넘길 사람 | 적은 사람 |
| --- | --- | --- | --- | --- |
| 홈 목업의 오늘과 약속 | 목업 회차가 2027-02-19 기준 이야기라 목업에서는 그 날을 오늘로 센다(`MOCK_TODAY`, `src/api/repay.ts` `appToday`). 홈 목업 약속은 피그마 F1f 사람(최민재, 정유나)과 김서준(서명 대기)을 12.16 에 더해 이하린, 박도윤(연결 목업)까지 5건. 금액 요약(API-TR-01) 목업은 계약 목업과 회차 목업에서 만든다(`src/api/mock/fixtures/repay.ts`) | F1e, F1f | - | 탁유진 |
| 카카오 로그인, 연동 요청 값 | API-USR-14(로그인), 15(연동) 둘 다 `authorizationCode`+`redirectUri` 를 받는데 앱 SDK 흐름은 카카오 액세스 토큰을 보냄. 14, 15 둘 다 백엔드와 맞출 것(담당 탁유진). 토큰 만료와 실패 구분은 아직 `KAKAO_AUTH_FAILED` 하나 | F1a, F10c | 손수연 | 진성민 |
| 초대 거두기와 초대 열기 횟수 | 목업은 「상대가 열기 전에만 거두기」(API-CTR-10, F-CTR-07)와 「한 번만 열기」를 흉내 내지 않는다. 보낸 사람은 받은 사람이 열었든 말든 기다리는 동안 거둘 수 있고, 받은 초대는 몇 번이든 열린다 | F2b a3, F2c s2 | 이우진 | 진성민 |
| QR 새로 받기와 상대 단계 다시 읽기 | QR 은 `useQrToken`(src/api/connect.ts)이 값의 끝(`tokenExpiresAt`) 2초 전에 `refreshQr`(API-CTR-05)로 새로 받는다. 상대 단계(찍음, 맞아요, 조건 보냄)는 실시간 연결(RT-01~05)이 없어 `useContract(id, { refetchInterval })` 로 다시 읽는다: 연결 중 3초, 연결 뒤 조건 기다림 5초, 그 밖 멈춤(F2a). 3분 막대가 0 이 되면 상세를 한 번 바로 다시 읽어 서버가 만료를 판단한다. 시각은 서버 시계로 잰다(F-CTR-05): 응답에 서버 시각이 없어 「갓 만든 QR 값의 끝 = 서버 시각 + 30초」로 서버와 폰 시계 차이를 어림한다(`connectRefresh.ts` `qrClockSkew`). QR 응답에 서버 시각(`serverTime`)을 넣어 줄 수 있는지, 또는 `Date` 헤더를 앱이 읽게 둘지 확인. 다시 읽기는 화면이 보이고 앱이 앞에 있을 때만(`app/_layout.tsx` AppState → focusManager). 실시간이 붙으면 신호 때 무효화하고 다시 읽기는 끊김 대비로만 길게 남긴다. 간격과 요청 제한은 백엔드 확인 | F2a s2~s5, F2b, F2d s3 | 이우진, 손수연 | 진성민 |

## 백엔드와 맞출 것 (명세에 규칙이 없어 앱이 가정한 것)

| 무엇 | 앱이 가정한 것 | 지금 명세 | 쓰는 화면 | 넘길 사람 | 적은 사람 |
| --- | --- | --- | --- | --- | --- |
| 지금 할 일(myAction)이 겹칠 때 | 목업은 변경 답하기(`RESPOND_CHANGE`) > 갚기(`REPAY`) > 변경 기다림(`WAIT_CHANGE`) > 상환 기다림(`WAIT_REPAYMENT`) 순으로 하나를 준다 | 코드 정의는 값마다 뜻만 있고, 연체 회차를 갚아야 하는데 변경 요청에도 답해야 하는 것처럼 둘이 겹칠 때 무엇을 주는지 없음 | F1f, F5a, F5c | 이우진 | 진성민 |
| 초대 거절 응답의 끊긴 이유 | 앱은 API-CTR-14 응답을 `{status: 'CANCELLED'}` 로만 받고, 이유가 필요하면 API-CTR-02 의 `endReason`(`INVITE_DECLINED`)을 읽는다 | API-CTR-09, 10 은 「status, endReason」 필수인데 14 는 status(「연결 끊김」)만 있음. 09 의 값도 「연결 끊김 (코드 정의 탭 참고)」라서 앱은 코드 정의대로 `CANCELLED` + `CONNECT_REJECTED` 로 가정 | F2c a3 | 이우진 | 진성민 |
| 연결, 협상 단계 계약의 회차 조회 | 목업은 API-TR-03 에 빈 회차(`principal` 0, `installments` [])를 준다 | API-TR-03 오류는 `NOT_PARTY` 뿐이고, 송금 전이라 trade 에 회차가 없는 계약을 부르면 빈 목록인지 404 인지 없음 | F2a~F2d 뒤 약속 상세 | 최다인 | 진성민 |
| 초대받은 사람의 연결 대기 할 일 | 목업은 초대받은 사람의 `WAITING_PEER` 를 `myAction` = `CONFIRM_PEER` 로 준다(보낸 사람을 확인할 차례, F-CTR-06 「떨어져서 연결할 때는 초대를 연 사람이 보낸 사람을 확인한다」). 보낸 사람은 `WAIT_PEER` | 코드 정의 `myAction` 은 값마다 뜻만 있고, 같은 `WAITING_PEER` 에서 보낸 사람과 받은 사람이 각각 무엇을 받는지 없음 | F2b, F2c | 이우진 | 진성민 |
| 「아니에요」(연결 거절)를 누를 수 있는 때 | 목업은 상대 확인 중 내 차례(`myAction` = `CONFIRM_PEER`)에만 받고, 확인을 기다리는 쪽이 부르면 `INVALID_STATE`(409) | API-CTR-09 접근은 「당사자」뿐이라 두 사람 모두 부를 수 있게 읽힘. 오류는 `INVALID_STATE` 하나 | F2a a3, F2d a2 | 이우진 | 진성민 |
| 찍은 뒤 연결 단계 시간 제한 | 목업과 앱은 명세대로 본다: 연결은 QR 을 처음 연 때부터 3분 뒤 만료이고 찍어도 늘지 않으며, 찍은 뒤(`PEER_JOINED`, `PEER_CONFIRMED`)에도 그 `expiresAt` 이 지나면 `CONNECT_EXPIRED`(끝낸 사람 null)로 끝난다. 찍은 쪽 목업은 박도윤이 QR 을 연 시각을 몰라 찍기 30초 전으로 둔다(`MOCK_PEER_QR_AGE_MS`). 앱은 F2a 가 찍기 전(s2)을 보던 중이면 a1 「QR은 3분 안에 찍어야 해요」, 찍힌 뒤(s3, s4)면 F2e s3, F2d 는 늘 F2e s3 으로 보낸다. 찍은 뒤 만료의 F2e 라벨 줄은 「연결을 마치기 전에 3분이 지났어요」(주소 값 `scanned=1`)이고, F2a 를 이미 끝난 뒤 다시 열었으면 상세의 `joinedAt` 으로 찍힌 뒤인지 본다 | API-CTR-05 「연결은 처음 연 때부터 3분 뒤 만료」, v0.6.30 공통 데이터 정의 `ContractDetail.expiresAt` 「연결 단계(WAITING_PEER, PEER_JOINED, PEER_CONFIRMED)에만 값이 있다」로 기준 시각과 찍은 뒤 만료는 읽힌다. 다만 코드 정의 계약 상태는 `WAITING_PEER` 만 「3분 지나면 끝」이고 `PEER_JOINED` 에는 없어, 실서버가 찍은 뒤에도 같은 시각에 `CONNECT_EXPIRED` 로 끝내는지 한 번 확인. 끝난(`CANCELLED`) 상세에도 `joinedAt` 이 남는지 함께 확인(안 남으면 F2a 를 다시 연 경우만 찍기 전 글) | F2d s3, F2a s3, s4 | 이우진 | 진성민 |
| 찍기 응답을 못 받았을 때 | 앱은 찍기(API-CTR-06)가 네트워크 오류로 끝나면 토스트만 띄우고 카메라를 다시 켠다. 같은 값은 2초 동안 다시 보내지 않고, 그 뒤 다시 보내면 서버가 이미 받은 경우 `JOIN_ALREADY_USED` 를 받아 a1 이 뜬다(서버에는 내가 붙은 계약이 남는데 앱은 번호를 모름). 이 동안 되찾는 길은 홈 목록(API-CTR-01, 「상대 확인 중」 카드)이고, 연결은 3분 뒤 저절로 끝난다. 빌리는 사람의 연결 단계 카드가 갈 곳은 홈 담당과 따로 맞춘다 | 같은 사람이 같은 값을 다시 보낼 때 처음 응답(같은 `contractId`)을 다시 주는지, 또는 `JOIN_ALREADY_USED` 의 `details` 에 내 계약이면 `contractId` 를 넣어 줄 수 있는지 없음 | F2d s1 | 이우진 | 진성민 |
| QR 값 모양 | 앱은 카메라가 읽은 QR 값을 빈 값만 거르고 그대로 보낸다(가게 QR 등 다른 QR 도 서버로 감, `JOIN_EXPIRED` 로 a1) | API-CTR-06 은 「찍은 QR 값」, F-CTR-05 는 「서버가 만든 번호만 들어 있다」뿐이고 길이, 글자 종류, 앞에 붙는 글 등 형식이 없음. 형식을 알면 앱이 다른 QR 을 보내지 않고 거를 수 있음 | F2d s1, a1 | 이우진 | 진성민 |
| 초대 거절이 거둔 초대에 내는 오류 | 목업은 거둔 초대에 API-CTR-14(초대 거절)를 부르면 API-CTR-12, 13 처럼 `INVITE_WITHDRAWN`(410)을 준다 | API 목록의 API-CTR-14 오류는 `NOT_INVITEE`, `INVITE_EXPIRED` 뿐. 오류 코드 탭은 `INVITE_EXPIRED / INVITE_WITHDRAWN`(410)을 API-CTR-12, 13, 14 에 적어 두 탭이 다름 | F2c a3 (거둔 초대 알림창은 화면 PR) | 이우진 | 진성민 |
| 이미 받았거나 거절한 초대를 다시 열 때 | 이미 받았거나 거절한 초대를 API-CTR-12 로 열면 목업은 `INVALID_STATE`(409)를 준다. 앱은 이 기기에서 받거나 거절한 초대 조회를 그 뒤로 다시 부르지 않고(`useInvite` 가 끔, `src/api/connectRefresh.ts`), 받아 둔 초대 값은 화면을 떠나 오래 지나도 캐시에 남겨 다시 열면 그 값을 그린다 | API-CTR-12 오류는 `NOT_INVITEE`, `INVITE_EXPIRED`, `INVITE_WITHDRAWN` 뿐이라, 이미 받았거나 거절한 초대를 열면 무엇을 주는지 명세에 없음 | F2c | 이우진 | 진성민 |
| 받은 초대의 만료 기준 | 목업의 받은 초대(7001)는 목업이 처음 읽힌 때(홈 목록, 계약 상세, 초대 열기 중 먼저)부터 3분. 보낸 때가 목업에 없어서다 | API-CTR-12 `expiresAt` 은 「보낸 때부터 3분」. 실제 서버는 보낸 때 기준이므로 화면은 `expiresAt` 값만 믿고 남은 시간을 잰다 | F2c s2 | 이우진 | 진성민 |
| 내 정보 응답 모양 | 앱은 API-USR-19 응답을 봉투 없는 `Me` 그대로 받는다(공통 규칙 「성공 응답」 결과 객체를 그대로, 봉투 없음) | API 상세의 API-USR-19 응답 칸 이름이 `me`(타입 Me)라 `{ me: Me }` 로도 읽힘 | F2a a0, F10a, F10b | 손수연 | 진성민 |
| 초대 대상 조회의 아이디가 주소에 들어감 | 앱은 명세대로 `GET /join/invitee?loginId=` 로 부른다(`src/api/connect.ts`) | 공통 규칙 「개인정보」는 「이름, 휴대폰, 계좌번호를 URL에 넣지 않는다」이고, 「개인정보 열」은 아이디도 개인정보로 센다. API-CTR-11 은 아이디(개인정보 열 Y)를 query 로 받아 gateway 접근 기록 등에 남을 수 있음. POST 본문으로 옮길지, 아이디는 URL 에 넣어도 되는지 | F2b s1 | 이우진 | 진성민 |
| 홈 상태 알약의 D-N 기준 | 앱이 「다음 갚는 날까지 남은 날」을 한국 날짜로 센다(`src/domain/homeCards.ts` `dDayText`, 12.16 결정). 오늘이면 「오늘」. 날짜가 지났는데 서버가 아직 연체로 안 바꿨으면 「오늘」로 둔다. 연체는 서버의 `overdueDays` 그대로 | API-TR-01 은 `nextDueDate` 만 주고 D-N 값이나 「오늘」의 기준 시각(한국 자정)이 없음. 연체로 바뀌는 시각(자정, 또는 하루 정산 뒤)도 없어 그 사이에 앱과 서버가 하루 다를 수 있음 | F1f | 최다인 | 탁유진 |
| 로그인 오류에 보일 글 | 화면은 `code` 로 글을 고른다. `LOGIN_FAILED` 는 피그마 글 「아이디나 비밀번호가 맞지 않아요」(비밀번호 칸 아래), `SIGNUP_EXPIRED` 는 앱이 정한 「가입 기한이 지났어요. 회원가입을 처음부터 해 주세요」, 그 밖은 서버 `message`(토스트). 목업은 `RATE_LIMITED` 글을 「로그인을 너무 많이 시도했어요. 잠시 뒤 다시 해 주세요.」로 준다 | API-USR-11 오류 코드의 HTTP 상태는 명세 v0.6.22 오류 코드 시트에 있음(`LOGIN_FAILED` 401, `ACCOUNT_WITHDRAWN` 401, `RATE_LIMITED` 429, `SIGNUP_EXPIRED` 410). 사용자에게 보일 글(`message`)은 없음 | F1g | 손수연 | 탁유진 |
| 목업 아이디와 아이디 규칙 | 목업 계정 아이디는 `doyun_park`(내 정보, 계약, 연결 목업이 같이 씀)라 로그인 목업도 이 아이디로 받는다 | API-USR-01 아이디 규칙은 「4~20자, 영문 소문자와 숫자」라 밑줄이 안 됨. 피그마 F1g 예시는 `doyun99`. 목업 아이디를 바꾸면 세 목업을 같이 고친다 | F1g, F2b | 진성민 | 탁유진 |
| 로그인은 됐는데 앱이 토큰을 못 저장했을 때 | 앱은 토큰 저장에 실패하면 `SESSION_SAVE_FAILED` 를 보이고 화면을 옮기지 않는다. 다시 로그인하면 새 세션을 받는다고 본다 | API-USR-11 은 성공하면 다른 기기의 세션을 바로 끝낸다(`replacedOtherDevice`). 앱이 토큰을 저장하지 못하면 옛 기기도 새 기기도 로그인이 풀린 상태가 되는데, 이때 서버가 교체를 되돌리는지, 앱이 따로 알릴 곳이 있는지 없음 | F1g | 손수연 | 탁유진 |
| 약속 수 「n건」 | 내 정보의 「끝난 약속 보기 n건」, F10b 「약속 n건은 그대로」는 API-CTR-01 을 `scope=CLOSED`, `scope=ACTIVE` 로 한 번씩 불러 `totalCount` 를 쓴다 | 약속 수만 따로 주는 API 는 없음. 목록 한 쪽을 다 받아 수만 쓰는 셈이라, 수만 주는 값(예: `/me` 에 넣기)이 있으면 바꿈 | F10a, F10b | 이우진 | 탁유진 |
| 주계좌 바꾸기 동의 | 앱은 API-USR-07 에 `consents` 를 보내지 않는다. `CONSENT_REQUIRED`(422)가 오면 토스트만 보인다 | API-USR-07 `consents` 는 선택이고, 어떤 동의가 언제 필요한지와 동의 화면이 피그마 F10b 에 없음 | F10b | 손수연 | 탁유진 |
| 로그아웃이 서버에서 실패할 때 | 앱은 API-USR-13 이 실패해도(연결 끊김 포함) 이 기기 토큰을 지우고 로그인 화면으로 간다 | API-USR-13 은 204 만 적혀 있고 실패 때 서버 세션이 남는지 없음 | F10a | 손수연 | 탁유진 |
| 본인인증 연결(포트원) | F1h 는 피그마대로 앱 안 입력칸(통신사, 이름, 생년월일, 휴대폰)과 문자 6자리, 3분 막대를 그린다. 모의 모드는 6자리면 통과하고 `mock-iv-번호` 를 본인인증 ID 로 보낸다(`src/lib/identity.ts`). 실제 모드는 「본인인증은 아직 준비 중이에요.」 | API-USR-16 은 포트원 본인인증 ID(`identityVerificationId`)만 받는다. 앱 안 입력칸으로 포트원 문자 인증을 하는지(포트원 화면을 띄우면 이 입력칸은 없어짐), 문자 보내기와 번호 확인을 누가 부르는지 | F1h s1 | 손수연 | 탁유진 |
| 인증번호 다시 받기 제한 | 앱은 누를 때마다 새로 보내고 타이머를 3:00 부터 다시 센다. 횟수, 기다림 제한은 두지 않음 | 없음 | F1h s1, a1, a2 | 손수연 | 탁유진 |
| 계정 찾기 오류 상태 번호 | 목업은 `IDENTITY_NOT_VERIFIED`, `IDENTITY_MISMATCH`, `VERIFICATION_TOKEN_INVALID`, `PASSWORD_POLICY`, `PASSWORD_CONFIRM_MISMATCH`, `PASSWORD_SAME_AS_BEFORE` 를 400, `ACCOUNT_NOT_FOUND` 를 404 로 둔다. 앱은 코드로만 나눈다 | 코드 이름만 있고 HTTP 상태 번호가 없음 | F1h, F1h 이어서 | 손수연 | 탁유진 |
| 가입한 계정이 없는 본인인증 | 목업은 API-USR-16 은 통과시키고 API-USR-17 에서 `ACCOUNT_NOT_FOUND` 로 a3 를 연다 | API-USR-16 이 계정 없는 사람에게 오류를 주는지(주면 코드) 없음 | F1h a3 | 손수연 | 탁유진 |
| 재설정 실패 때 토큰 | 목업은 비밀번호 규칙, 확인 다름, 지금 비밀번호와 같음일 때 토큰을 쓰지 않고 남긴다(다시 설정하기 가능). 앱도 그렇게 보고 같은 토큰으로 다시 보낸다 | API-USR-18 실패 때 재설정 토큰(5분, 한 번)이 없어지는지 없음. 없어지면 a1 「다시 설정하기」 뒤 a2 가 뜸 | F1h 이어서 a1 | 손수연 | 탁유진 |
| 카카오 연동 인증 | 모의 모드는 고정 인증값(`mock-kakao-code`)을 보낸다. 실제 모드는 카카오 SDK 가 아직 없어 「카카오 연결은 아직 준비 중이에요.」를 보인다(`src/lib/kakao.ts`) | 위 「카카오 로그인, 연동 요청 값」 줄과 같음 | F10c | 손수연 | 탁유진 |
| 제안 거두기의 version (M1) | 앱은 API-CTR-16 에 body `{version}`(API-CTR-02 에서 받은 값)을 싣는다(`src/api/negotiate.ts` `withdrawOffer`). 서버가 받지 않으면 빼기만 하면 된다 | API 상세의 API-CTR-16 은 응답(offer)만 있고 body 가 없는데, 오류에는 `VERSION_CONFLICT` 가 있음 | F3a a3, a3b, F3b a6 | 이우진 | 진성민 |
| 협상 요청 뒤 새 version (M2) | API-CTR-15, 16, 18, 19 응답에 새 `version` 이 없어서, 앱은 성공, 실패 모두 뒤 API-CTR-02 를 다시 읽고 그동안 버튼을 잠근다(F2 연결과 같음) | API-CTR-15 응답 = offer, counterRemaining, turnExpiresAt / 16 = offer / 18 = status, contractNo, summary / 19 = status, endReason | F3a, F3b | 이우진 | 진성민 |
| 바뀐 칸 이름 규칙 (M3) | 앱은 `changedFields` 를 보조로만 쓰고, API-CTR-17 로 받은 직전 제안(거둔 제안 빼고)과 직접 비교해 바뀐 칸(빌릴 돈, 갚을 기한, 첫 갚는 날, 회차 수)에 이전 값을 줄 그어 보인다 | 「amount, dueDate, installments[2].amount 등」 예만 있고 회차 수가 바뀌거나 날짜만 바뀐 때의 이름이 없음 | F3a s3, s4, F3b s3, s4 | 이우진 | 진성민 |
| 24시간 지나 끝났을 때 누가 답하지 않았는지 (M4) | `EXPIRED` 면 `endedByRole` 은 null 이고, 끝날 때의 `turnRole` 이 상세에 남는다고 보고 내 차례였으면 F3c r3(「내가 답하지 않아」), 상대 차례였으면 F3d d2 를 고른다 | `endedByRole` 은 「끝낸 사람」뿐이고 시간이 지나 끝난 때의 값이 없음 | F3c r3, F3d d2 | 이우진 | 진성민 |
| 끝난 협상 상세에 남는 값 (M5) | `ENDED` 상세에도 `latestOffer`, `turnRole`, `counterRemaining` 이 남는다고 본다(F3f s1 「18:40에 보낸 역제안」, d2, d3 판정). 안 남으면 API-CTR-17 로 바꾼다 | `turnRole`, `latestOffer`, `counterRemaining` 설명이 「협상 중일 때」뿐 | F3c, F3d | 이우진 | 진성민 |
| 첫 제안 전 남은 역제안 수 (M6) | 목업은 연결 뒤 첫 제안 전에도 `counterRemaining` 5 를 준다. 앱은 서버 값을 그대로 「N번 남음」으로 보이고, null 이면 그 줄을 숨긴다 | 「두 사람 합쳐 남은 역제안 수」뿐이고 첫 제안 전 값(5 인지 null 인지) 규칙이 없음 | F3a s1, F3b | 이우진 | 진성민 |
| 받은 제안이 거둬졌을 때 (M7) | 상대가 거두면 받는 쪽은 `WAIT_OFFER` + `latestOffer`(상대의 `WITHDRAWN` 제안)로 온다고 본다. 앱은 기다림 구역을 보이고 토스트 「하린님이 제안을 거뒀어요」를 띄운다(피그마에 화면 없음) | RT-06 `OFFER_WITHDRAWN` 만 있고, 받는 쪽 상세가 어떻게 바뀌는지 없음 | F3a, F3b 받는 쪽 | 진성민(화면) | 진성민 |
| 내 제안을 거둔 뒤 차례 | 거두면 내 `myAction` = `PROPOSE`, `latestOffer` = 내가 거둔 제안(`WITHDRAWN`)으로 온다고 본다. 앱은 거둔 조건을 채운 쓰기 칸을 다시 보인다(역제안을 거뒀으면 상대의 앞 제안에 바로 합의하는 길은 없음) | API-CTR-16 「차례는 다시 나에게 온다」뿐이고, 역제안을 거뒀을 때 상대의 앞 제안에 다시 답할 수 있는지(`RESPOND_OFFER` 로 돌아가는지) 없음 | F3a, F3b | 이우진 | 진성민 |
| 끝내는 이유 이름 (M8) | 요청은 API-CTR-19 `reason` = `REJECT`, `PEER_DENIED`, `QUIT`, 상태는 `endReason` = `REJECTED`, `PEER_DENIED`, `QUIT` 로 둘 다 명세 이름 그대로 타입에 둔다 | 요청은 `REJECT`, 코드 정의 endReason 은 `REJECTED` 로 이름이 다름 | F3a a5, F3b a3 | 이우진(기록만) | 진성민 |
| 협상 다시 읽기 | 실시간 알림(RT-06, 07)이 없어 협상 화면은 내 `myAction` 이 `WAIT_OFFER` 일 때 API-CTR-02 를 5초마다 다시 읽고, 그 밖에는 멈춘다(연결 F2a 조건 기다림과 같음). 그 사이 상대가 움직이면 누른 요청이 409 로 막혀 「내용이 바뀌었어요」(F3a a6, F3b a9)가 뜬다 | RT-06 `OFFER_SENT`, `OFFER_WITHDRAWN`, RT-07 `AGREED`, `REOPENED`, `ENDED` | F3a, F3b | 이우진 | 진성민 |
| 협상 횟수가 0 일 때 | 앱은 `counterRemaining` 이 0 이면 「역제안」을 막고 F3b a1(「이제 이 조건에 합의하거나 거절만 할 수 있어요」)을 띄운다. 계약 파기 화면은 서버가 `COUNTER_LIMIT_EXCEEDED` 를 줄 때만 연다 | API-CTR-15 「역제안은 두 사람 합쳐 5번이고 넘기면 계약 파기」, 기능명세 미정 50행(0 이면 합의, 거절만인지) 열림 | F3a s3, F3b s1, s4 | 이우진 | 진성민 |
| 최대 회차와 회차 날짜 | 앱은 마지막 회차 = 갚을 기한, 앞 회차는 한 달씩 거꾸로(말일이면 말일, 4/30 → 3/31 → 2/28) 채우고, 회차 수는 오늘 뒤 날짜만 남도록 최대 min(12, 남은 달 수)로 막는다(`src/domain/schedule.ts` `scheduleFromDue`, `maxInstallmentsUntil`). 원 단위 나머지는 마지막 회차에 더한다 | API-CTR-15 는 「한 달에 1번까지, 날짜는 위에서 아래로 늘어남」만, 기능명세 F-CTR-10 「남은 달 수 이하」, 미정 33행(나머지) 열림 | F3a s1, s4, F3b s2 | 팀 | 진성민 |

## 화면에 필요한데 명세에 없는 값 (목업에도 아직 넣지 않음)

화면 PR 에서 쓸 때 목업에 더하고 위 표로 옮긴다.

| 무엇 | 화면에 보이는 것 | 지금 명세 | 쓰는 화면 | 넘길 사람 | 적은 사람 |
| --- | --- | --- | --- | --- | --- |
| 연결 만료 알림 | 3분이 지나 끝난 QR, 초대 | 실시간 알림 RT-01~05 에 만료 신호가 없음. 앱이 `expiresAt` 으로 시간을 재고 API-CTR-02 를 다시 부르는 것으로 둠 | F2a a1, F2b a4 | 이우진, 손수연 | 진성민 |
| 로그인 전 초대 안내와 푸시로 열기 | 「박도*님이 보냈어요」, 푸시를 누르면 초대 확인(F2c s2) | 로그인 전에는 API 를 부르지 않고 푸시 문구만 보임(API-CTR-12). 푸시를 눌러 열 때 받는 `Notification.link` 의 `screen` 은 `TRANSFER_RESULT`, `CONTRACT_DETAIL` 만 있어 초대 열기 화면 값이 없음. `Notification.contractId` 는 원문이 「계약과 관련된 알림의 식별자. 비계약 알림의 null·생략 규칙은 확인 필요.」 | F2c s1, s2 | 손수연 | 진성민 |
| 보낸 초대의 상대 휴대폰 뒤 4자리 | 보낸 뒤 화면의 상대 휴대폰 뒤 4자리 | 목업의 보낸 초대 상세(API-CTR-02) `peer` 는 이름 일부와 아이디만 채우고 휴대폰 일부가 없음. 명세 `Peer` 에 `phoneMasked` 칸은 있지만 보낸 뒤 받기 전(WAITING_PEER, INVITE)에 채우는지 없고, 뒤 4자리는 보내기 전 API-CTR-11 `phoneLast4` 에만 있음. F2b 보냄 화면에 필요하면 확인 | F2b | 이우진 | 진성민 |
