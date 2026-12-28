// 디자인 토큰, 값은 피그마 1208 실측(12.09, 진성민), 근거 docs/design-tokens.md, 주인 진성민(12.15 조정)
// 피그마 화면에 스타일·변수가 연결돼 있지 않아서 앱 화면 노드의 실제 값을 세어 정했다.
// 12.15 결 반영: 판, 타일, 주 버튼, 꺼진 버튼, 알림창 값은 12.15 결(F4a 1848:1650 등)로 바꿨다(design-tokens.md 7절).
// 실제 부품(Button 등)은 src/ui/README.md 참고. 이 파일은 RN 을 import 하지 않는다(node 테스트에서 읽음).

/** 색. 그라데이션은 아래 gradients, 그림자 색은 shadow 문자열 안에 있다. */
export const colors = {
  // 바탕과 면
  /** 긴 화면 바탕, 하단 고정 바 (829회). 홈 시안 v2·시작 화면은 surface(흰색) */
  bg: '#F7F7F1',
  /** 입력칸, 칩, 알림창 카드, PIN 키, 홈 바탕 (1,258회) */
  surface: '#FFFFFF',
  /** 빈 회차 막대 바닥 (70회) */
  sunken: '#ECEBE3',
  /** 탭 묶음 바닥 (28회) */
  track: '#D9DDC6',
  /** 짙은 안내 바 면 = inkStrong 과 같은 값 (91회) */
  dark: '#2B2F22',

  // 글자
  /** 제목, 입력값, 금액 (4,362회) */
  ink: '#101B38',
  /** 단계 카드 제목, PIN 숫자, 흰 버튼 글자 (951회) */
  inkStrong: '#2B2F22',
  /** 라벨, 설명, 글자 버튼 (4,440회) */
  muted: '#5B6150',
  /** 「보기 ›」, 지난 단계 라벨 (408회) */
  mutedSoft: '#8A8F7A',
  /** 단계 카드 「1 / 5」 (495회) */
  stepMeta: '#6A705A',
  /** 단위 「남음」「만원」 (172회) */
  unit: '#4A4F3E',
  /** 입력칸 안내문 (47회) */
  placeholder: '#A2A693',
  /** 판 머리 글, 값 타일 라벨 14 Bold (12.15 결) */
  labelStrong: '#3F4730',

  // 올리브(주 색)
  /** 올리브. 링크·로고 글자 854회 + 배지·채운 PIN 점 면 884회. 주 버튼은 gradients.action */
  action: '#4E5738',
  /** 주 버튼 그라데이션 위쪽 색 */
  actionTop: '#6A7650',
  /** 주 버튼 두께 그림자 */
  actionShade: '#353C24',
  /** 단계 번호 배지(아직 안 끝남) (130회) */
  khaki: '#8C9474',
  /** 이름 첫 글자 원, 은행 원 (236회) */
  soft: '#E8EBDA',
  /** 상태 칩 「주계좌」「연결됨」 (98회) */
  chipOlive: '#E3E7D2',
  /** 회색 칩 「상대 확인할 때」 (114회) */
  chip: '#EEEFE6',
  /** 빈 PIN 점, 남은 단계 막대 (316회) */
  dotEmpty: '#DDDFD0',
  /** 빈 고르기 원, 기다림 원 테두리 2 (12.15 결) */
  ringEmpty: '#C5CAAE',
  /** 기다림 원 안 점 3개 (12.15 결 F4e) */
  waitDot: '#A3A792',

  // 선
  /** 기본 테두리 1.33: 입력칸, 프로필 알약 (419회) */
  line: '#CDD1B8',
  /** 목록 줄 구분선(아래 선만) (846회) */
  lineSoft: '#EEEFE6',
  /** 회색 칩 테두리 (230회) */
  lineChip: '#D5D8C4',
  /** 남은 회차 칸, 흰 작은 칸 테두리 (246회) */
  lineTile: '#E3E5D6',
  /** 글자 줄 가운데 세로선 1x12 「아이디 찾기 | 비밀번호 재설정」 (1208 F1g 1649:499, F1a 1648:46~54) */
  lineDivider: '#DADDC8',

  // 받을 돈(파랑)
  /** 받을 돈 라벨·아이콘 (87회) */
  lend: '#1F3A70',
  /** 받을 돈 타일 그라데이션 위 */
  lendTop: '#F4F8FF',
  /** 받을 돈 타일 아래, 파랑 안내 상자 (52회) */
  lendBg: '#E6EEFC',
  /** 받을 돈 타일 두께 */
  lendShade: '#BFCDEA',
  /** 받을 쪽 진한 파랑: 홈 상태 알약 연체 앞칸, 상환 캘린더 받을 날 점(12.23 결정) */
  lendDot: '#4A6DB5',

  // 갚을 돈(살구)
  /** 갚을 돈 라벨·아이콘 (12회) */
  repay: '#7A3A0E',
  /** 갚을 돈 타일 그라데이션 위 */
  repayTop: '#FFF8F2',
  /** 갚을 돈 타일 아래 */
  repayBg: '#FDEBDD',
  /** 갚을 돈 타일 두께 */
  repayShade: '#EBC6A8',
  /** 갚을 쪽 진한 살구: 홈 상태 알약 연체 앞칸, 상환 캘린더 갚을 날 점(12.23 결정) */
  repayDot: '#C9672A',

  // 이번 차례(노랑)
  /** 이번 차례 테두리·지금 단계 막대 (157회) */
  due: '#E8B21C',
  /** 이번 차례 날짜 「12/6」, 알림창 머리말 (231회) */
  dueText: '#B7791F',
  /** 이번 차례 회차 칸 (82회) */
  dueBg: '#FFFBEA',
  /** 기다림 배지 면 (55회) */
  dueBadgeBg: '#FFF6D8',
  /** 노랑 배지 글자 「기다리는 중」 (149회) */
  dueBadgeText: '#6B4E00',
  /** 노랑 배지 테두리 (116회) */
  dueBadgeLine: '#E8C65A',
  /** 노랑 배지 안 점 6x6 (153회) */
  dueDot: '#B98C0E',
  /** 지금 단계 막대 바깥 고리 */
  dueRing: '#C99A12',
  /** 안내 바 링크 「바로 보기」, 「+」, 종 채움 (글자 91회) */
  accentYellow: '#F2C230',
  /** 노랑 안내 상자 「테스트 인증 창…」 (163회) */
  noticeBg: '#FFF1C2',

  // 위험·오류
  /** 기한 지남 날짜, 「보낸 초대 거두기」 (79회) */
  danger: '#B8382A',
  /** 연체 배지 면 (11회) */
  dangerBg: '#FBE1DC',
  /** 기한 지남 회차 칸 면 (6회) */
  dangerTileBg: '#FDF0ED',
  /** 기한 지남 회차 칸 테두리 (6회) */
  dangerLine: '#E8A79B',
  /** 「연체 12일」 글자 (5회) */
  overdueText: '#A0301F',
  /** 서명 멈춤 경고 문장 (22회) */
  dangerDeep: '#9A2A1A',
  /** 입력 오류 글자와 테두리 (각 6회) */
  error: '#C0392B',
  /** 홈 종의 안 읽은 알림 숫자 바탕 (피그마 「알림 alert」 2549:65, 12.23). 연체, 오류에는 쓰지 않는다 */
  alertBadge: '#FC0808',

  // 통과·완료(초록)
  /** 통과 칩 글자 「8자 이상」 (180회) */
  ok: '#2F5A1E',
  /** 통과 칩 면 (171회) */
  okBg: '#E2EED8',
  /** 통과 칩·낸 회차 칸 테두리 (268회) */
  okLine: '#B5CC9F',
  /** 입력 확인 문구 「쓸 수 있는 아이디예요」 (33회) */
  okText: '#3F6B2A',
  /** 낸 회차 칸 면 (101회) */
  paidBg: '#F1F7EC',
  /** 서명 전 회차 막대 점선 (2회) */
  unsigned: '#8C97B8',

  // 입력, 맥락 띠, 토스트 (12.15 결)
  /** 입력칸 면, 맥락 띠 면 (F7a .msg .box, F4a .band) */
  field: '#F6F7EF',
  /** 입력칸 테두리 1.5 (F7a .msg .box) */
  fieldLine: '#E1E4D3',
  /** 맥락 띠 위아래 선 (F4a .band) */
  bandLine: '#E6E8DA',
  /** 형광 밑줄 (F4a, F7a mark) */
  highlight: '#FFE07A',
  /** 토스트 둘째 줄 (F7b a6) */
  toastSub: '#C9CBBE',
  /** 흐린 글자: 낸 회차, 글자 수, 지운 금액 (12.15 결) */
  faint: '#A3A792',
  /** 회차 날짜 글자 (F7a 목록 .sr .c span) */
  dateText: '#7A806C',

  // 갚는 중 변경 F7 (12.15 결, 현재_F7a.md E절. 색마다 뜻 하나)
  /** 살구 = 지금 바꾸려는 회차. 칸 그라데 위 */
  changeTop: '#FFF6EE',
  /** 살구 칸 그라데 아래 */
  changeBottom: '#FDEBDD',
  /** 살구 칸 두께 */
  changeShade: '#E0B98F',
  /** 살구 배지 면 「바꿀 회차」 */
  changeBadgeBg: '#FEF7EC',
  /** 살구 배지 테두리 */
  changeBadgeLine: '#F3DEC9',
  /** 노랑 = 새로 생기는 일정. 배지 면 「둘로 나눠요」 */
  newBg: '#FEF1CE',
  /** 새 일정 글자 「2-1회차」 */
  newText: '#734D13',
  /** 새 일정 칸 테두리 */
  newLine: '#F2D98A',
  /** 새 일정 칸 면 */
  newTile: '#FFFAEA',
  /** 노랑 줄기 (F7a 목록 .kid) */
  newStem: '#E2BE55',
  /** 연두 = 끝났거나 맞음. 합계 줄 면(「냈어요」는 꼬리표 없는 faint 글자) */
  okSoft: '#E4ECD4',
  /** 합계 줄 테두리 */
  okSoftLine: '#B9CC9C',
  /** 그대로인 회차 면 (F7a A1-2) */
  keepBg: '#FAFBF6',
  /** 그대로인 회차 테두리 */
  keepLine: '#E0E6D6',
  /** 거절된 안 배지 면 (F7c) */
  rejectBg: '#F1F2EA',
  /** 거절된 안 배지 테두리 (F7c) */
  rejectLine: '#E1E3D6',

  // 연결 F2a 대면(금색), 비대면(연파랑) 카드 (12.10 확정 시안 s1 C2, s2 C3, s3 B1, s4 C3, s5 C3)
  /** 금색 카드 두께 */
  faceShade: '#D9BE62',
  /** 금색 카드 안 줄 구분선 (s4) */
  faceDivider: '#F1E2AE',
  /** 갚기 보내는 돈 카드의 받는 사람 알약 테두리, 카드 나눔 줄 (12.20 F6a s3 2308:337, 2308:341) */
  sendPillLine: '#D9D2B0',
  sendDivider: '#EADFB8',
  /** 금색 번호 원 글자, 「연결」 글자 (s4, s5) */
  faceText: '#8A6A08',
  /** 펄스 링 가운데 원 (s3) */
  pulseCore: '#FFFCEF',
  /** 펄스 링 바깥, 안쪽 고리 (s3, 노랑 #F0BE26 10%, 9%) */
  pulseOuter: 'rgba(240,190,38,0.1)',
  pulseInner: 'rgba(240,190,38,0.09)',
  /** 비대면 카드, 「비대면 계약으로 바꾸기」 테두리와 빈 고르기 원 (s1, s2) */
  nonFaceLine: '#A9BCE3',

  // 기타
  /** 꺼진 주 버튼 면 (12.15 결 F4a `.off`, 1208 #C9CCBC 에서 바꿈) */
  disabled: '#E4E6DA',
  /** 꺼진 주 버튼 글자 (12.15 결, 1208 #6A6E5E 에서 바꿈) */
  disabledText: '#A3A792',
  /** 꺼진 주 버튼 두께 (12.15 결, 1208 #A9AD9A 에서 바꿈) */
  disabledShade: '#D3D6C4',
  /** 알림창 덮개 (161회) */
  dim: 'rgba(0,0,0,0.45)',
  /** 카카오 버튼 면 */
  kakao: '#FEE500',
  /** 카카오 버튼 글자 */
  kakaoText: '#191600',
  /** 카카오 버튼 두께 */
  kakaoShade: '#D8C200',
  /** 하단 탭 라벨 (26회) */
  tabLabel: '#4C5443',
  /** 하단 탭 아이콘 선(비선택) */
  tabIcon: '#59664D',
  /** 홈 회차 막대 날짜(지난·예정) (8회) */
  roundDate: '#000000',
  /** 빈 PIN 점 테두리 2 (12.10 F1d, F1i, F10g 점 빈 1681:91, 면은 surface) */
  pinDotLine: '#A9B08F',
  /** PIN 점과 틀린 횟수 사이 나눔 줄 (12.10 F1i 1649:1083) */
  pinDivider: '#ECEEE3',
  /** 숫자판 잠김 알약 자물쇠 선 (12.10 F1i 보내는 중 1649:1322) */
  lockIcon: '#F1D98A',
  /** 홈 「완납 포함」 작은 스위치 꺼진 바닥 (12.10 F1f 1649:269) */
  toggleOffHome: '#CBCABC',
  /** 홈 이름 알약 면 흰 85% (12.10 F1f 1649:281) */
  namePill: 'rgba(255,255,255,0.85)',
  // ─── 약속 상세, 영수증 (12.18 F5a 2204:24, 12.19 F5c 2243:1558, 12.20 F6f 2327:41) ───
  /** 조용한 배지 「예정」, 영수증 번호 배지, 문서 아이콘 원 (2204:117, 2204:142, 2204:121) */
  badgeQuiet: '#F3F4EC',
  /** 타일 안 파인 줄 「받는 곳」, 「받은 뒤 남은 돈」 (2204:81, 2204:174). 안쪽 그림자는 shadow.inputInset */
  well: '#F4F5EC',
  /** 노란 배지 「이번 차례」, 「확인 중」 (2204:109) */
  dueBadgeSoft: '#FCEFC2',
  /** 회차 원장, 영수증 줄 사이 점선 1.5 (2204:103) */
  ledgerLine: '#E2E4D4',
  /** 노란 상태 타일 셋째 줄 「2/20 14:00까지 답이 없으면…」 (2204:546) */
  stateSub: '#8A6A1C',
  /** 노란 한 칸 알약 「오늘 갚아요」 테두리, 상태 타일 두께 (12.19 F5c b1 2243:2659, 12.18 F5a 2204:541) */
  stateLine: '#E8D49A',
  /** 상환 캘린더 약속 타일 오른쪽 › (F5f 2301:198) */
  chevronSoft: '#8F937F',
  // ─── 약관 원문, 알림 설정 (12.18 F1m 2176:1532, F10h 2188:3391) ───
  /** 약관 형광펜 줄 #F8D864 70% (2176:3211) */
  termsMark: 'rgba(248,216,100,0.7)',
  /** 「다 읽었어요」 빈 네모 테두리 2 (2179:3385) */
  checkLine: '#B5BBA0',
  /** 알림 날에서 갚는 날까지 점선 2 (2188:3500) */
  alertDash: '#B9BEA3',
  /** 알림 미리 보기 둘째 줄 (2188:3449) */
  previewText: '#4A5243',
  // ─── 묶음 조정 7j, 7k, 7l (12.16, 탁유진 17번 더함) ───
  /** 답 상태 칩 「답 기다림」 면, 그 아래 남은 시간 글자 (7k s1). 테두리는 newLine, 글자는 dueBadgeText */
  answerWaitBg: '#FFF3CC',
  answerLeft: '#8A6A35',
  /** 답 상태 칩 「수락했어요」, 「내 서명」 끝난 칸 글자와 칩 테두리 (7k s2, s3). 면은 okSoft */
  answerOkText: '#3F5A1E',
  answerOkLine: '#BFCDA2',
  /** 답 상태 칩 「거절했어요」 면, 테두리, 글자 (7l s1) */
  answerNoBg: '#FBE9E6',
  answerNoLine: '#EDC4BD',
  answerNoText: '#9A2E22',
  /** 사람 알약 38, 조용한 칩 테두리 (7k, 7l) */
  personLine: '#DDE0CF',
  /** 흰 카드 위 사람 알약 40 면 흰 75% (7j) */
  personVeil: 'rgba(255,255,255,0.75)',
  /** 회차 줄기에서 안 바뀐 회차의 빈 점 테두리와 줄 (7j, 7l) */
  railDot: '#B9BDA8',
  railLine: '#D9DCCB',
  /** 「바꾸려던 일정」 칸 면과 테두리 (7l) */
  wantedBg: '#FAFAF6',
  wantedLine: '#ECEDE3',
  /** 아래 시트 닫기 원, 「이 말과 함께 가는 일정」 칸 면 (7j s2) */
  sheetSoft: '#ECEDE4',
  /** 글자 수를 넘긴 입력칸 면 (7j 상태 「100자 넘음」) */
  inputOver: '#FFF8F6',
  /** 한 분에게만 가는 안 꼬리표 면과 글자 (7j s6) */
  onlyBg: '#EEF3FC',
  onlyText: '#3F5FA0',
  /** 아래 시트 덮개 (7j s2, s6) */
  sheetDim: 'rgba(43,47,34,0.45)',
} as const;

/** 그라데이션. 모두 위 → 아래(180deg). [위, 아래] */
export const gradients = {
  /** 주 버튼 (513회) */
  action: ['#6A7650', '#4E5738'],
  /** 흰 타일 카드 (1,063회) */
  tile: ['#FFFFFF', '#FAFAF5'],
  /** 단계 카드(판), 로그인 입력 판, PIN 시트 (534회) */
  plate: ['#EEF1E1', '#DDE2C9'],
  /** 홈 「내 약속」 판 (2회) */
  panel: ['#EEF1E1', '#E3E7D2'],
  /** 원형 뒤로·종 버튼 (254회) */
  round: ['#F1F3E6', '#DCE0C8'],
  /** 행 타일 아이콘 칩 44 (12.15 결 F4a s4) */
  iconChip: ['#F1F3E6', '#E2E6D0'],
  /** 행 타일 아이콘 칩, 봐야 할 것(노랑, 12.15 결 F4a s5) */
  iconChipWarn: ['#FFF6D6', '#FCEBB3'],
  /** 수달 말풍선 (252회) */
  bubble: ['#FFFFFF', '#F7F7F1'],
  /** 흰 입체 버튼, 켜진 방향 탭 (175회) */
  whiteButton: ['#FFFFFF', '#F4F4EE'],
  /** 시트의 연한 올리브 버튼 「돌아가기」 (12.16 7m s2 1971:591) */
  softButton: ['#F4F5EC', '#E6E9D6'],
  /** 이름 첫 글자 원 (113회) */
  avatar: ['#E8EBDA', '#D3D8BE'],
  /** 받을 돈 타일, 빌려줄 돈 카드 (64회) */
  lend: ['#F4F8FF', '#E6EEFC'],
  /** 갚을 돈 타일, 보낸 제안 카드 (86회) */
  repay: ['#FFF8F2', '#FDEBDD'],
  /** 살구 칸 = 지금 바꾸려는 회차 (F7a s1 .apcard) */
  change: ['#FFF6EE', '#FDEBDD'],
  /** 고르기 탭 켜진 칸 (F7a .tabs span.on) = 흰 입체 버튼과 같은 값 */
  segmentOn: ['#FFFFFF', '#F4F4EE'],
  /** 낸 회차 막대 채움 (43회) */
  paid: ['#76805A', '#4E5738'],
  /** 하단 탭 선택 알약 (5회) */
  tabActive: ['#F0F2E4', '#DCE0C8'],
  /** 「가족」 단어 상자 (3회) */
  family: ['#F8D864', '#F0BE26'],
  /** 대면 카드, QR 판, 상대 확인 카드 금색 면 (F2a 12.10) */
  face: ['#FFFDF4', '#FBF3D8'],
  /** 금색 칩 「QR」, 연필 타일 (F2a s1, s5) */
  goldChip: ['#F8D864', '#F0BE26'],
  /** 남은 시간 노랑 막대 (F2a s2) */
  goldBar: ['#F8D864', '#E8B21C'],
  /** 비대면 카드 연파랑 면 (F2a s1) */
  nonFace: ['#F7FAFF', '#E6EEFC'],
  /** 파랑 칩 「ID」, 바꾸기 아이콘 (F2a s1, s2) */
  idChip: ['#7E9BDA', '#5574BF'],
  /** 「비대면 계약으로 바꾸기」 카드 버튼 (F2a s2) */
  switchCard: ['#F4F8FF', '#E3ECFB'],
  /** 펄스 링 가운데 이름 원 (F2a s3) */
  pulseAvatar: ['#FFFFFF', '#F4ECCF'],
  /** 하단 고정 숫자판 판 (12.10 F1d 1681:120, F1i 1649:1120, F10g 1681:512) */
  pinPanel: ['#FBFBF6', '#F1F2E8'],
  /** 홈 「내 약속」 받을 약속 / 갚을 약속 켜진 칸 (12.10 F1f 1649:272) */
  kindOn: ['#FFFFFF', '#F4F4EE'],
  /** 노란 상태 타일 「변경 요청 중」, 「확인 중」 (12.18 F5a 2204:541) */
  stateTile: ['#FFF8DC', '#FCEFC2'],
  /** 「도윤님께 보낼 말」 줄 (12.16 7j s1) */
  messageRow: ['#EFF1E3', '#E5E8D5'],
} as const satisfies Record<string, readonly [string, string]>;

/**
 * RN 0.88 과 react-native-web 이 읽는 `backgroundImage` 문자열로 바꾼다.
 * 쓰는 법: `style={{ backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action) }}`
 * (backgroundColor 는 그라데이션을 못 그리는 환경의 대비용으로 아래쪽 색을 같이 준다)
 */
export function linearGradient([top, bottom]: readonly [string, string]): string {
  return `linear-gradient(180deg, ${top}, ${bottom})`;
}

/** app/_layout.tsx 의 useFonts 로 불러오는 글꼴 이름. 키 이름과 값이 같아야 한다. */
export const fonts = {
  regular: 'NotoSansKR_400Regular',
  medium: 'NotoSansKR_500Medium',
  bold: 'NotoSansKR_700Bold',
  /** 큰 금액 숫자 (1,512회) */
  black: 'NotoSansKR_900Black',
  /** 제목·말풍선·단계 카드 제목 (1,982회) */
  jua: 'Jua_400Regular',
  /** 하단 큰 주 버튼 (390회) */
  doHyeon: 'DoHyeon_400Regular',
} as const;

type TextToken = {
  fontFamily: (typeof fonts)[keyof typeof fonts];
  fontSize: number;
  /** 피그마가 auto 인 것은 비워 둔다 */
  lineHeight?: number;
  letterSpacing?: number;
};

/** 글자 단계. 색은 넣지 않는다(쓰는 곳에서 colors 로). */
export const typography = {
  /** 카드 안 큰 질문 (327회) */
  display: { fontFamily: fonts.jua, fontSize: 22, lineHeight: 28.6 },
  /** 앱바 제목. 1208 은 Jua 20(342회), 12.15 결은 Jua 21 */
  title: { fontFamily: fonts.jua, fontSize: 21, letterSpacing: -0.2 },
  /** 구역 큰 문장 한두 줄 (12.15 결 F4e, F4f Jua 24) */
  headline: { fontFamily: fonts.jua, fontSize: 24, lineHeight: 31.2, letterSpacing: -0.2 },
  /** 변경 완료 가운데 두 줄 제목 「2회차 일정이 바뀌었어요」 Jua 28 (12.15 7d s1) */
  changedTitle: { fontFamily: fonts.jua, fontSize: 28, lineHeight: 35, letterSpacing: -0.2 },
  /** 끝 화면 가운데 두 줄 제목 「서명을 멈추고 협상을 끝냈어요」 Jua 30 (12.15 F4b 1856:2009) */
  endTitle: { fontFamily: fonts.jua, fontSize: 30, lineHeight: 39, letterSpacing: -0.2 },
  /** 말풍선 본문, 알림창 제목 (457회) */
  bubble: { fontFamily: fonts.jua, fontSize: 21, lineHeight: 27.3 },
  /** 머리 말풍선 큰 문장, 옛 12.10 F2a 틀 Jua 18 (새 머리는 bubble Jua 21) */
  bubbleSm: { fontFamily: fonts.jua, fontSize: 18, lineHeight: 23.4 },
  /** 머리 말풍선 사람 줄 이름 원 22 (Jua 12) */
  avatarXs: { fontFamily: fonts.jua, fontSize: 12 },
  /** 홈 시안 v2 말풍선 */
  bubbleHome: { fontFamily: fonts.jua, fontSize: 19, lineHeight: 24.7 },
  /** 단계 카드 제목 (495회) */
  section: { fontFamily: fonts.jua, fontSize: 17 },
  /** 목록 줄, 알림창 본문 (1,060회) */
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21 },
  /** 목록 값 (692회) */
  bodyStrong: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 21 },
  /** 행 타일 제목. 시안 800 은 Noto 700 으로, 줄 높이는 피그마 글 상자 24.9 (12.15 결 F7a s4) */
  rowTitle: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 25 },
  /** 행 타일 둘째 줄 (12.15 결) */
  rowSub: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19.6 },
  /** 행 타일 오른쪽 알약 「내 차례」 (12.15 결) */
  rowPill: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
  /** 입력칸 라벨, 정보 알약 글자 (F7a .msg .k 13.5 Bold) */
  fieldLabel: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 19.5 },
  /** 여러 줄 입력값. 시안 CSS 는 15 지만 피그마 F7b s2 「덧붙이는 말」을 재면 14 (한 줄에 「…보내 주세요.」가 들어감) */
  fieldText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21 },
  /** 글자 수 「28 / 100」 (F7a .msg2 .n) */
  count: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17 },
  /** 맥락 띠 둘째 줄, 판 아래 안내, 토스트 둘째 줄 13 Medium (F4a .band) */
  note: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18.85 },
  /** 판 안 두 줄 안내 13 Medium, 줄 높이 20 (12.20 F6e 2321:338 「2회차를 2-1회차, 2-2회차로 나눴어요」) */
  noteLoose: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 20 },
  /** 사람 알약 이름 17 Bold (결 규칙 2절) */
  profileName: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24 },
  /** 이름 첫 글자 원 32 (Jua 16) */
  avatarSm: { fontFamily: fonts.jua, fontSize: 16 },
  /** 갚기 받는 사람 알약 이름 첫 글자 원 28 (Jua 15, 12.20 F6a s3 2308:339) */
  avatarSend: { fontFamily: fonts.jua, fontSize: 15, lineHeight: 19 },
  /** 이름 첫 글자 원 36 (Jua 17) */
  avatarMd: { fontFamily: fonts.jua, fontSize: 17 },
  /** 이름 첫 글자 원 44 (Jua 20) */
  avatarLg: { fontFamily: fonts.jua, fontSize: 20 },
  /** 토스트 첫 줄, 고르기 칩 글자 15 Bold (F7b a6, .chips2) */
  toastTitle: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21 },
  /** 흰 타일 안 제목 「거절 이유」 (F7b .rs .h b 15.5, 800 은 700 으로) */
  cardTitle: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 20 },
  /** 회차 이름 「2회차」 (F7a 목록 .sr .c b 15.5, 800 은 700 으로) */
  scheduleName: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 20 },
  /** 나뉜 회차 이름 「2-1회차」 (.kid .c b 14.5) */
  scheduleKid: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 19 },
  /** 회차 금액 (.sr .a Black 17) */
  scheduleAmount: { fontFamily: fonts.black, fontSize: 17, lineHeight: 22 },
  /** 나뉜 회차 금액 (.kid .a Black 16) */
  scheduleKidAmount: { fontFamily: fonts.black, fontSize: 16, lineHeight: 21 },
  /** 배지 「둘로 나눠요」 「거절된 안」 (.bd 12.5, 800 은 700 으로) */
  badge: { fontFamily: fonts.bold, fontSize: 12.5, lineHeight: 17 },
  /** 도착 띠 글자 (12.10 F2d 띠) */
  notice: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
  /** 입력값 (343회) */
  value: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24 },
  /** 입력 라벨, 칩 (1,264회) */
  label: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 18 },
  /** 도움말, 설명 (1,021회) */
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18 },
  /** 「1 / 5」, 「필수」 배지 (1,734회) */
  meta: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 16.5 },
  /** 「보기 ›」, 날짜 (497회) */
  metaRegular: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16.5 },
  /** 긴 화면 하단 큰 주 버튼 (336회) */
  button: { fontFamily: fonts.doHyeon, fontSize: 22 },
  /** 시작·홈 주 버튼 (14회) */
  buttonHome: { fontFamily: fonts.doHyeon, fontSize: 21 },
  /** 알림창 버튼 (318회) */
  buttonAlert: { fontFamily: fonts.bold, fontSize: 15 },
  /** 흰 버튼, 프로필 이름 (316회) */
  buttonWhite: { fontFamily: fonts.bold, fontSize: 16 },
  /** 큰 흰 입체 버튼 58 (12.15 결 F4e 「홈에서 기다리기」) */
  buttonWhiteLg: { fontFamily: fonts.doHyeon, fontSize: 20 },
  /** 행 타일 오른쪽 「›」 (12.15 결 .chev) */
  chevron: { fontFamily: fonts.regular, fontSize: 20, lineHeight: 24 },
  /** 밑줄 글자 버튼 「약속 취소」 (12.15 결) */
  link: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24 },
  /** 글자 버튼 (397회) */
  buttonText: { fontFamily: fonts.bold, fontSize: 13 },
  /** 타일 큰 숫자 「30」「3시간」 (104회) */
  amountXL: { fontFamily: fonts.black, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  /** 홈 카드 금액 「9만원」 (3장) */
  amount: { fontFamily: fonts.black, fontSize: 38, letterSpacing: -1 },
  /** 갚기 보내는 돈 카드 금액 「3만원」 (12.20 F6a s3 2308:336, 92x46. 줄 높이를 피그마 글 상자에 맞춤) */
  amountSend: { fontFamily: fonts.black, fontSize: 38, lineHeight: 46, letterSpacing: -1 },
  /** 카드 금액 (78회) */
  amountCard: { fontFamily: fonts.black, fontSize: 30, lineHeight: 34.5, letterSpacing: -1 },
  /** 도움받을 곳 번호 「112」 Black 28 (12.15 F4b 1856:2011) */
  helpNumber: { fontFamily: fonts.black, fontSize: 28, lineHeight: 34 },
  /** 홈 돈 타일 「39」 (8회) + 단위는 amountTileUnit */
  amountTile: { fontFamily: fonts.black, fontSize: 26, letterSpacing: -0.5 },
  /** 홈 돈 타일 「만원」 */
  amountTileUnit: { fontFamily: fonts.bold, fontSize: 17, letterSpacing: -0.5 },
  /** 「30만원」 중간 금액 (142회) */
  amountMd: { fontFamily: fonts.black, fontSize: 22, lineHeight: 33 },
  /** 강조 값, 회차 칸 금액 (467회) */
  amountSm: { fontFamily: fonts.black, fontSize: 15, lineHeight: 22.5 },
  /** 다음 회차 타일 금액 「3만원」 (12.18 F5a 2204:80) */
  amountNext: { fontFamily: fonts.black, fontSize: 24, lineHeight: 29 },
  /** 회차 원장 회차 이름과 금액, 문서 타일 제목 Bold 15 (12.18 F5a 2204:90, 2204:126) */
  ledgerName: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 18 },
  /** 「남음」 단위. 색은 colors.unit */
  unit: { fontFamily: fonts.bold, fontSize: 13 },
  /** PIN 숫자 (281회, 1208 옛 숫자판). 12.10 숫자판 키는 pinKey */
  pin: { fontFamily: fonts.bold, fontSize: 20 },
  /** 숫자판 키 숫자 (12.10 F1d 키 7 1681:124, 글 상자 높이 38) */
  pinKey: { fontFamily: fonts.doHyeon, fontSize: 30, lineHeight: 38 },
  /** 계좌 칩 「내 주계좌」 (12.10 F1i 1649:1067, 칩 높이 29 = 글 17 + 위아래 6) */
  chip: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 17 },
  /** 시작 화면 로고 (1회) */
  logo: { fontFamily: fonts.jua, fontSize: 44, lineHeight: 48.4, letterSpacing: -0.5 },
  /** 홈 헤더 로고 (3회) */
  logoHome: { fontFamily: fonts.jua, fontSize: 26, letterSpacing: -0.5 },
  /** 대면, 비대면 카드 제목 Jua 40 가운데 (F2a s1 12.10 사용자 수정) */
  methodTitle: { fontFamily: fonts.jua, fontSize: 40, lineHeight: 48 },
  /** 가운데 큰 문장 Jua 26 (F2a s3) */
  headlineLg: { fontFamily: fonts.jua, fontSize: 26, lineHeight: 33.8 },
  /** 상대 이름, 확인 값 Jua 28 (F2a s3 .nm 26, s4 .c b 28) */
  peerValue: { fontFamily: fonts.jua, fontSize: 28, lineHeight: 32 },
  /** 휴대폰 확인 값 Jua 24 (F2a s4 .c b.n) */
  peerPhone: { fontFamily: fonts.jua, fontSize: 24, lineHeight: 28, letterSpacing: 0.5 },
  /** 펄스 링 이름 첫 글자 Jua 38 (F2a s3) */
  pulseInitial: { fontFamily: fonts.jua, fontSize: 38 },
  /** QR 남은 시간 「2:59」 Jua 30 (F2a s2) */
  qrClock: { fontFamily: fonts.jua, fontSize: 30, lineHeight: 34 },
  /** 홈 로고 아래 「BaroBorrow」 (12.10 F1f 1649:228) */
  logoSub: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 12, letterSpacing: 0.6 },
  /** 홈 말풍선 큰 줄 「약속 3건, 같이 챙겨요」 (12.10 F1f 1649:363) */
  homeLine: { fontFamily: fonts.jua, fontSize: 18, lineHeight: 23 },
  /** 홈 빈 판 설명 「빌려줄 때도, 빌릴 때도 여기서 시작해요」 (12.10 F1e 1681:833) */
  homeSub: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  /** 홈 돈 타일 「약속 2건」 (12.10 F1f 1649:250) */
  tileCount: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 13 },
  /** 홈 「받을 약속 2」 고르기 글 (12.10 F1f 1649:273) */
  kind: { fontFamily: fonts.black, fontSize: 14, lineHeight: 17 },
  /** 홈 회차 막대 날짜 「11/6」 (12.10 F1f 1649:288) */
  barDate: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 12 },
  /** 약속 상세 회차 막대 아래 회차 금액 「2-1회 7만원」 (12.20 F6e 2321:334~337, 나눈 회차가 있을 때만) */
  barNote: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 12 },
  /** 홈 카드 완납 「완납」 (디자인 규칙 3.6 금액 변형) */
  doneMark: { fontFamily: fonts.jua, fontSize: 30, lineHeight: 36 },
  /** 하단 탭 라벨 (1397:505, 12.10 F1f 1649:351) */
  tabLabel: { fontFamily: fonts.bold, fontSize: 12.6, lineHeight: 15 },
  /** 내 정보 프로필 원 첫 글자 「도」 Jua 30 (12.10 F10a 1649:34 프로필 원 62) */
  avatarXl: { fontFamily: fonts.jua, fontSize: 30 },
  /** 내 정보 줄 오른쪽 큰 값 「4건」 Do Hyeon 26 (12.10 F10a 「끝난 약속 보기」) */
  menuCount: { fontFamily: fonts.doHyeon, fontSize: 26, lineHeight: 33 },
  /** 찾은 아이디 「doy****」 Do Hyeon 46 (12.10 F1h s2 1649:543) */
  loginIdLg: { fontFamily: fonts.doHyeon, fontSize: 46, lineHeight: 54 },
  /** 상환 캘린더 날짜 숫자 (F5f 2301:158). 고른 날과 오늘은 rowTitle(Bold 17) */
  calendarDay: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 25 },
  /** 상환 캘린더 약속 한 줄 「3회차 3만원 받을 날」 (F5f 2301:203) */
  calendarLine: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 26 },
  /** 상환 캘린더 같이 받는 회차, 못 불러온 판 설명 (F5f 2301:205, 2301:508). 날짜는 calendarNoteStrong */
  calendarNote: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  calendarNoteStrong: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22 },
  /** 상환 캘린더 「12월 10일엔 약속이 없어요」 (F5f 2301:391) */
  calendarNone: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 24 },
  /** 약관 글, 형광펜 문장과 소제목, 개인정보 요약 이름. 줄 높이 22 (12.18 F1m 2176:3194, 2176:3213, 2176:3232) */
  terms: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 22 },
  termsStrong: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 22 },
  termsKey: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 22 },
  /** 끝난 약속 「찾기」 버튼 Do Hyeon 16 (12.20 F9d 2366:55) */
  findButton: { fontFamily: fonts.doHyeon, fontSize: 16 },
  /** 끝난 약속 기간 줄과 목록 줄 「›」 Medium 22 (12.20 F9d 2366:55) */
  chevronRow: { fontFamily: fonts.medium, fontSize: 22, lineHeight: 26 },
  /** 끝난 약속 줄 금액 타일 라벨 「받은 돈」 Bold 11 (12.20 F9d 2366:55) */
  rowTileLabel: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 13 },
  /** 끝난 약속 줄 금액 타일 「30만원」 Black 19 (12.20 F9d 2366:55) */
  rowTileAmount: { fontFamily: fonts.black, fontSize: 19, lineHeight: 23, letterSpacing: -0.5 },
  /** 끝난 약속 빈 결과 설명 Regular 13, 줄 높이 19 (12.20 F9d b2, b3) */
  noteRegular: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19 },
  /** 문서 줄 아래 한 줄 「도윤님과 같은 문서예요」 Medium 12 (12.20 F9c 2362:652) */
  noteSm: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18 },
  /** 판 아래 두 줄 안내 Medium 12, 줄 높이 20 (12.20 F9e 2370:392) */
  noteSmLoose: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 20 },
  /** 완납 확인서 회차 표 영수증 번호, 좁은 화면(폭 380 미만)만. 390 은 count (12.20 F9c 2362:221) */
  countSm: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 15 },
  /** 묶음 조정 말풍선 큰 줄, 약속 카드 제목 Jua 19.5 (12.16 7j s1) */
  planTitle: { fontFamily: fonts.jua, fontSize: 19.5, lineHeight: 26.9, letterSpacing: -0.2 },
  /** 묶음 조정 확인 판 겹친 이름 원 Jua 19 (12.16 7j s1) */
  avatarPair: { fontFamily: fonts.jua, fontSize: 19 },
  /** 회차 줄기 금액 Bold 20 (12.16 7j s1) */
  railAmount: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 24, letterSpacing: -0.3 },
  /** 보낼 말 줄 「›」, 시트 닫기 「×」 Regular 26 (12.16 7j s1, s2) */
  markLg: { fontFamily: fonts.regular, fontSize: 26, lineHeight: 31 },
  /** 아래 시트 제목 Jua 23 (12.16 7j s2, s6) */
  sheetTitle: { fontFamily: fonts.jua, fontSize: 23, lineHeight: 29.9 },
  /** 보낼 말 입력 Regular 16 (12.16 7j s2) */
  messageInput: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24.8 },
  /** 「지금 안」 꼬리표 Bold 11.5 (12.16 7j s6) */
  optionNow: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 15 },
  /** 안내 글, 「바꾸려던 일정」 값, 다른 안 상세 Medium 13.5 (12.16 7j s6, 7k, 7l) */
  noteMd: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 19.5 },
  /** 끝난 묶음 아래 안내 14.5 (12.16 7l). 첫 줄은 Bold */
  noteLg: { fontFamily: fonts.medium, fontSize: 14.5, lineHeight: 21.8 },
  noteLgStrong: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 21.8 },
  /** 거절하면서 남긴 말 Medium 15.5 (12.16 7l s1) */
  refusalText: { fontFamily: fonts.medium, fontSize: 15.5, lineHeight: 23 },
  /** 끝난 시각, 그대로인 회차 날짜 Bold 16.5 와 금액 Black 18 (12.16 7l) */
  endedDate: { fontFamily: fonts.bold, fontSize: 16.5, lineHeight: 22 },
  endedAmount: { fontFamily: fonts.black, fontSize: 18, lineHeight: 24 },
  /** 거절 이유 시트 제목 Jua 25 (12.16 7m s2 1971:559) */
  sheetTitleLg: { fontFamily: fonts.jua, fontSize: 25, lineHeight: 32.5, letterSpacing: -0.2 },
  /** 받은 말, 덧붙이는 말 Regular 15 (12.16 7m s1 1971:163, s2 1971:582) */
  noteText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22.5, letterSpacing: -0.5 },
  /** 「바뀐 곳」 값 15.5: 그대로인 값과 새 값 Bold, 지운 값과 「→」 Medium (12.16 7m s1 1971:182~189) */
  changedValue: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 22 },
  changedOld: { fontFamily: fonts.medium, fontSize: 15.5, lineHeight: 22 },
} as const satisfies Record<string, TextToken>;

/** 둥글기. 높이 절반(14.33, 11.25 …)은 pill 하나로 쓴다. */
export const radius = {
  /** 회차 막대 8 */
  xs: 4,
  /** 「가족」 단어 상자 */
  sm: 8,
  /** PIN 키, 방향 탭, 배지 원 (878회) */
  md: 12,
  /** 입력칸, 회차 칸, 노랑 안내 상자 (914회) */
  lg: 14,
  /** 알림창 버튼, 글자 버튼 (520회) */
  btnSm: 15,
  /** 시작·홈 주 버튼 54~56, 짙은 안내 바, 하단 탭 칸 (335회) */
  btn: 16,
  /** 하단 큰 주 버튼 58 (557회) */
  btnLg: 17,
  /** 흰 타일 카드, PIN 판, 홈 돈 타일 (1,213회) */
  card: 20,
  /** 원형 버튼 44, 홈 약속 카드 (277회) */
  cardLg: 22,
  /** 알림창 카드 (184회) */
  dialog: 26,
  /** 단계 카드(판), 홈 판 (795회) */
  plate: 28,
  /** 배지 「둘로 나눠요」 (F7a .bd r9) */
  badge: 9,
  /** 고르기 탭 켜진 칸 (F7a .tabs span r13) */
  segment: 13,
  /** 진행바 칸 6 높이 (12.15 결) */
  bar: 3,
  /** 칩, 배지 */
  pill: 999,
} as const;

/** 형광 밑줄: 글자 아래 52%~92% 만 칠한다(F4a, F7a mark). 웹은 backgroundImage, 앱은 backgroundColor highlight 로 대신 */
export const highlightMark = 'linear-gradient(180deg, transparent 52%, #FFE07A 52%, #FFE07A 92%, transparent 92%)';

/** 홈 아래 버튼 뒤 흰 가림판: 위 13% 동안 투명 → 흰색, 그 아래 흰색 (12.10 F1f 1684:49, 스크롤된 카드를 가림) */
export const fadeToWhite = 'linear-gradient(180deg, rgba(255,255,255,0) 0%, #FFFFFF 13%, #FFFFFF 100%)';

/**
 * 상태 알약 색표 (디자인 규칙 2.2, 홈 시안 코드 TH). 보는 사람 기준 받을(lender) 파랑, 갚을(borrower) 살구.
 * front/back = 앞칸, 뒤칸 면, frontText/backText = 글자, line = 테두리 1.5. 한 칸 알약(서명 대기, 완납 등)은 front 만 쓴다.
 * 갚을 연체 앞칸은 홈 코드 진한 살구 #C9672A (12.16 사용자 결정, 디자인 규칙 8장 미정 8번).
 * 갚을 쪽 「서명 대기」 같은 한 칸 알약은 피그마에 없어 받을 쪽과 같은 규칙(타일 위 색)으로 둔다.
 */
export const statusPill = {
  lender: {
    repaying: { front: '#E6EEFC', frontText: '#1F3A70', back: '#D3E0F8', backText: '#1F3A70', line: '#BFCDEA' },
    overdue: { front: colors.lendDot, frontText: '#FFFFFF', back: '#D3E0F8', backText: '#1F3A70', line: '#3F5FA0' },
    waiting: { front: '#F4F8FF', frontText: '#1F3A70', back: '#F4F8FF', backText: '#1F3A70', line: '#BFCDEA' },
    done: { front: '#E8EBDA', frontText: '#3F4730', back: '#E8EBDA', backText: '#3F4730', line: '#CDD1B8' },
  },
  borrower: {
    repaying: { front: '#FDEBDD', frontText: '#7A3A0E', back: '#F8D8BF', backText: '#7A3A0E', line: '#EBC6A8' },
    overdue: { front: colors.repayDot, frontText: '#FFFFFF', back: '#F8D8BF', backText: '#7A3A0E', line: '#A9531F' },
    waiting: { front: '#FFF8F2', frontText: '#7A3A0E', back: '#FFF8F2', backText: '#7A3A0E', line: '#EBC6A8' },
    done: { front: '#E8EBDA', frontText: '#3F4730', back: '#E8EBDA', backText: '#3F4730', line: '#CDD1B8' },
  },
} as const;

/** 말풍선 모서리 18/18/18/6 (287회) */
export const bubbleCorners = {
  borderTopLeftRadius: 18,
  borderTopRightRadius: 18,
  borderBottomRightRadius: 18,
  borderBottomLeftRadius: 6,
} as const;

/**
 * 그림자(입체). RN 0.88(새 구조) 과 react-native-web 둘 다 `boxShadow` 문자열을 그대로 받는다.
 * 0 이 아닌 길이에는 px 를 붙여야 RN 이 읽는다. inset 도 된다.
 * 쓰는 법: `style={{ boxShadow: shadow.tile }}`
 */
export const shadow = {
  /** 흰 타일 카드. 12.15 결(F4a, F4e .tile). 1208 은 두께 3 #CDD1B8 */
  tile: 'inset 0 2px 0 #FFFFFF, 0 4px 0 #D3D7BF, 0 9px 14px rgba(78,87,56,0.13)',
  /** 판 안 흰 타일 가운데 지금 할 것: 테두리 2 와 함께 (12.16 7m s4c 1971:961) */
  tileCurrent: '0 4px 0 #BFC5A3, 0 9px 14px rgba(78,87,56,0.16)',
  /** 홈 약속 카드 (19회) */
  tileHome: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 4px 0 #CDD1B8, 0 10px 18px rgba(78,87,56,0.15)',
  /** 판. 12.15 결(F4a, F4e .tray). 1208 은 두께 5 #C5CAAE */
  plate: 'inset 0 3px 0 rgba(255,255,255,0.8), 0 6px 0 #CDD2B5, 0 14px 22px rgba(78,87,56,0.14)',
  /** 큰 주 버튼. 12.15 결(F4a, F4e .btn, 피그마 0 5 0 #353C24). 1208 은 두께 6 */
  cta: 'inset 0 2px 0 rgba(255,255,255,0.25), 0 5px 0 #353C24, 0 10px 16px rgba(53,60,36,0.25)',
  /** 큰 주 버튼 누르는 동안(두께를 줄여 눌린 모양) */
  ctaPressed: 'inset 0 2px 0 rgba(255,255,255,0.25), 0 2px 0 #353C24, 0 4px 8px rgba(53,60,36,0.2)',
  /** 알림창 주 버튼 (12.15 결 .dlg .b1) */
  ctaSm: 'inset 0 2px 0 rgba(255,255,255,0.22), 0 4px 0 #353C24',
  /** 알림창 위험 주 버튼(빨강). 12.15 시안에 없어 ctaSm 모양에 dangerDeep 두께 */
  ctaSmDanger: 'inset 0 2px 0 rgba(255,255,255,0.22), 0 4px 0 #9A2A1A',
  /** 수달 말풍선 (252회) */
  bubble: 'inset 0 2px 0 #FFFFFF, 0 3px 0 #D9DACB, 0 8px 16px rgba(78,87,56,0.16)',
  /** 원형 뒤로 버튼 (12.15 결 .back, 퍼짐 더함) */
  round: 'inset 0 2px 0 #FFFFFF, 0 3px 0 #C9CDB4, 0 6px 10px rgba(78,87,56,0.16)',
  /** 흰 입체 버튼, ± (88 + 77회, 두께 3~4) */
  whiteButton: 'inset 0 2px 0 #FFFFFF, 0 3px 0 #C9CDB4',
  /** 큰 흰 입체 버튼 58 (12.15 결 F4e .btn.w, 흰 타일과 같은 두께) */
  whiteButtonLg: 'inset 0 2px 0 #FFFFFF, 0 4px 0 #D3D7BF, 0 9px 14px rgba(78,87,56,0.13)',
  /** 행 타일 아이콘 칩 (12.15 결 .ic) */
  iconChip: 'inset 0 2px 0 #FFFFFF, 0 3px 0 #CDD1B8',
  /** 행 타일 노랑 아이콘 칩 (12.15 결 .row.y .ic) */
  iconChipWarn: 'inset 0 2px 0 #FFFFFF, 0 3px 0 #E8CF7A',
  /** 행 타일 오른쪽 체크 원 26 (12.15 결 .ck) */
  check: '0 2px 0 #3A4229',
  /** 행 타일 오른쪽 기다림 원 26, 빈 고르기 원 (테두리 2 대신 안쪽 그림자) */
  ringEmpty: 'inset 0 0 0 2px #C5CAAE',
  /** 입력칸 테두리 1.5 (F7a .msg .box) / 입력 중 / 오류 */
  field: 'inset 0 0 0 1.5px #E1E4D3',
  fieldFocus: 'inset 0 0 0 1.5px #4E5738',
  fieldError: 'inset 0 0 0 1.5px #C0392B',
  /** 흰 테두리 알약: 사람 알약, 정보 알약, 고르기 칩 (1.5 #CDD1B8) */
  pillLine: 'inset 0 0 0 1.5px #CDD1B8',
  /** 고르기 탭 바닥 (F7a .tabs) */
  segmentTrack: 'inset 0 2px 4px rgba(78,87,56,0.22)',
  /** 고르기 탭 켜진 칸 (F7a .tabs span.on) */
  segmentOn: 'inset 0 1px 0 #FFFFFF, 0 3px 0 #C9CDB4, 0 6px 10px rgba(78,87,56,0.15)',
  /** 이유 칩 꺼짐 / 켜짐 (F7b .chips2) */
  choice: 'inset 0 0 0 1.5px #E1E4D3',
  choiceOn: 'inset 0 2px 0 rgba(255,255,255,0.22), 0 3px 0 #353C24',
  /** 살구 칸 (F7a .apcard) */
  change: 'inset 0 2px 0 rgba(255,255,255,0.8), 0 4px 0 #E0B98F, 0 10px 18px rgba(78,87,56,0.14)',
  /** 새 일정 칸 테두리 (F7a .grp) */
  newTile: 'inset 0 0 0 1.5px #F2D98A',
  /** 합계 줄 칸 테두리 (F7a .f2.sumr .in) */
  okSoft: 'inset 0 0 0 1.5px #B9CC9C',
  /** 그대로인 회차 칸 테두리 (F7a A1-2) */
  keep: 'inset 0 0 0 1px #E0E6D6',
  /** 합계 줄 안 맞음 칸 테두리(12.15 시안에 없어 기한 지남 칸 색) */
  sumBad: 'inset 0 0 0 1.5px #E8A79B',
  /** 거절된 안 배지 테두리 (F7c) */
  rejectBadge: 'inset 0 0 0 1px #E1E3D6',
  /** 살구 배지 테두리 (F7a .bdg.ap) */
  changeBadge: 'inset 0 0 0 1px #F3DEC9',
  /** PIN 키 (315회) */
  key: '0 2px 0 #D5D8C4',
  /** 입력칸 (290회) */
  inputInset: 'inset 0 2px 3px rgba(78,87,56,0.1)',
  /** 빈 PIN 점 (158회) */
  dotInset: 'inset 0 2px 3px rgba(78,87,56,0.25)',
  /** 빈 회차 막대 (30회+) */
  barInset: 'inset 0 2px 3px rgba(78,87,56,0.2)',
  /** 받을 돈 타일 (61회, 홈 값) */
  lendTile: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 3px 0 #BFCDEA, 0 6px 10px rgba(78,87,56,0.12)',
  /** 갚을 돈 타일 (83회, 홈 값) */
  repayTile: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 3px 0 #EBC6A8, 0 6px 10px rgba(78,87,56,0.12)',
  /** 홈 회차 막대 이번 차례 바깥 고리(퍼짐만, 3회) */
  dueRing: '0 0 0 2px #E8B21C',
  /** 단계 진행 막대 지금 단계 고리(퍼짐만, 85회) */
  dueRingStep: '0 0 0 1.5px #C99A12',
  /** 하단 탭 v2 판 */
  tabbar: '0 3px 0 rgba(212,217,202,0.85), 0 8px 13px rgba(60,67,44,0.16), inset 0 2px 0 rgba(255,255,255,0.75)',
  /** 대면 금색 카드: 흰 안선 + 올리브 2 테두리 + 금색 두께 (F2a 12.10 .yc) */
  faceCard: 'inset 0 0 0 2.5px rgba(255,255,255,0.95), inset 0 3px 0 #FFFFFF, 0 0 0 2px #4E5738, 0 8px 0 #D9BE62, 0 18px 26px rgba(140,110,20,0.3)',
  /** 내 정보 프로필 카드: 흰 안선 + 금색 두께 5 + 퍼짐 (12.10 F10a 1649:34, 테두리 1.5 #E8C65A 는 borderWidth 로) */
  profileCard: 'inset 0 3px 0 #FFFFFF, 0 5px 0 #D9BE62, 0 14px 22px rgba(140,110,20,0.18)',
  /** 고른 새 계좌 카드: 흰 안선 + 금색 두께 6 (12.10 F10b s2, 테두리 2 #E8B21C 는 borderWidth 로) */
  pickedAccount: 'inset 0 3px 0 #FFFFFF, 0 6px 0 #D9BE62',
  /** 카카오 노랑 버튼 두께 4 (12.10 F10c 「카카오 계정 연결하기」) */
  kakaoButton: 'inset 0 2px 0 #FFF38A, 0 4px 0 #D8C200',
  /** 고르지 않은 금색 카드(올리브 테두리 없음) */
  faceCardOff: 'inset 0 3px 0 #FFFFFF, 0 6px 0 #E6D38E, 0 12px 20px rgba(140,110,20,0.15)',
  /** 고른 비대면 카드 */
  nonFaceCard: 'inset 0 0 0 2.5px rgba(255,255,255,0.95), inset 0 3px 0 #FFFFFF, 0 0 0 2px #4E5738, 0 8px 0 #A9BCE3, 0 18px 26px rgba(31,58,112,0.2)',
  /** 고르지 않은 비대면 카드 (F2a s1) */
  nonFaceCardOff: 'inset 0 3px 0 #FFFFFF, 0 6px 0 #C3D2EE, 0 12px 20px rgba(31,58,112,0.12)',
  /** 금색 칩 「QR」, 연필 타일 (흰 테두리는 borderWidth 로) */
  goldChip: '0 4px 0 #B98C0E, 0 9px 14px rgba(185,140,14,0.35)',
  /** 파랑 칩 「ID」 */
  idChip: '0 4px 0 #34529A, 0 9px 14px rgba(52,82,154,0.3)',
  /** QR 흰 속판 (F2a s2 .wp) */
  qrBoard: 'inset 0 0 0 1.5px #F1DE9C, 0 2px 0 #EAD9A0',
  /** 금색 번호 원, 시각 알약 (F2a s1 단계 번호, s4 .c i, s3 .tm) */
  goldRing: 'inset 0 0 0 2px #E8CF7A, 0 2px 0 #E0CB86',
  /** 채운 금색 번호 원, 노랑 막대 두께 */
  goldFill: '0 2px 0 #B98C0E',
  /** 남은 시간 막대 바닥 */
  goldTrack: 'inset 0 2px 3px rgba(140,110,20,0.2)',
  /** 펄스 링 가운데 이름 원 (F2a s3 .av) */
  pulseAvatar: 'inset 0 0 0 2px #4E5738, 0 4px 0 #D9BE62',
  /** 「비대면 계약으로 바꾸기」 카드 버튼 (F2a s2) */
  switchCard: 'inset 0 2px 0 #FFFFFF, 0 5px 0 #A9BCE3, 0 10px 16px rgba(31,58,112,0.12)',
  /** 비대면 카드 빈 고르기 원 */
  nonFaceRing: 'inset 0 0 0 2px #A9BCE3',
  /** 꺼진 주 버튼 (12.15 결 F4a `.btn.off`, 1208 은 0 4 0 #A9AD9A) */
  disabled: 'inset 0 2px 0 #FFFFFF, 0 4px 0 #D3D6C4',
  /** 도우미 질문 칩, 48 흰 버튼 「고치기」 (12.22 F5d s3 2444:215, s4 2444:328). 탁유진 15번 더함 */
  chipWhite: 'inset 0 2px 0 #FFFFFF, 0 4px 0 #C9CDB4, 0 8px 14px rgba(78,87,56,0.14)',
  /** 숫자판 키 108x58 (12.10 F1d 키 7 1681:123). 1208 옛 키는 key */
  pinKey: 'inset 0 2px 0 #FFFFFF, 0 4px 0 #C9CDB4, 0 8px 14px rgba(78,87,56,0.1)',
  /** 숫자판 키 누르는 동안(두께를 줄여 눌린 모양, 흰 입체 버튼과 같은 결) */
  pinKeyPressed: 'inset 0 2px 0 #FFFFFF, 0 2px 0 #C9CDB4',
  /** 하단 고정 숫자판 판 위로 퍼지는 그림자 (12.10 F1d 1681:120) */
  pinPanel: '0 -6px 18px rgba(78,87,56,0.12)',
  /** 숫자판 잠김 알약 (12.10 F1i 보내는 중 1649:1321) */
  lockPill: '0 6px 14px rgba(43,46,33,0.25)',
  /** 틀린 횟수 막대 빈 칸 (12.10 F1i 1649:1085) */
  triesCell: 'inset 0 2px 2px rgba(78,87,56,0.18)',
  /** 갚기 a1 알림창 틀린 횟수 막대 빈 칸 (12.20 F6a 2308:875, 안쪽 아래로 1.5 흐림 2) */
  triesCellDialog: 'inset 0 1.5px 2px rgba(78,87,56,0.18)',
  /** 스위치 켜짐 바닥 (12.10 F10a 상환 알림 1649:75) */
  toggleOn: 'inset 0 2px 3px rgba(53,60,36,0.35)',
  /** 스위치 손잡이 (12.10 F10a 1649:76) */
  toggleKnob: '0 2px 3px rgba(0,0,0,0.2)',
  /** 홈 돈 타일 판 (12.10 F1f 1649:241) */
  homePlate: 'inset 0 3px 0 rgba(255,255,255,0.75), inset 0 -4px 0 rgba(78,87,56,0.14), 0 5px 0 #C5CAAE, 0 12px 22px rgba(78,87,56,0.2)',
  /** 홈 빈 판 「첫 약속을 기다리고 있어요」 (12.10 F1e 1681:830) */
  firstPlate: 'inset 0 3px 0 rgba(255,255,255,0.75), inset 0 -4px 0 rgba(78,87,56,0.12), 0 5px 0 #C5CAAE, 0 12px 22px rgba(78,87,56,0.16)',
  /** 홈 「내 약속」 판(위만 둥근, 아래로 이어짐) (12.10 F1f 1649:265) */
  homePanel: 'inset 0 3px 0 rgba(255,255,255,0.75), 0 -4px 14px rgba(78,87,56,0.12)',
  /** 홈 받을 약속 카드 (12.10 F1f 1649:279) */
  lendCard: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 4px 0 #A9BCE2, 0 10px 18px rgba(78,87,56,0.12)',
  /** 홈 갚을 약속 카드 (12.10 F1f 1649:297) */
  repayCard: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 4px 0 #E0B98F, 0 10px 18px rgba(78,87,56,0.12)',
  /** 홈 주 버튼 「+ 가족한테 돈 빌리기」 (12.10 F1f 1649:333, F1e 1681:834) */
  ctaHome: 'inset 0 2px 0 rgba(255,255,255,0.25), inset 0 -2px 0 rgba(0,0,0,0.12), 0 6px 0 #353C24, 0 14px 22px rgba(53,60,36,0.38)',
  /** 홈 주 버튼 누르는 동안(두께를 줄여 눌린 모양) */
  ctaHomePressed: 'inset 0 2px 0 rgba(255,255,255,0.25), inset 0 -2px 0 rgba(0,0,0,0.12), 0 2px 0 #353C24, 0 5px 10px rgba(53,60,36,0.3)',
  /** 「가족」 단어 상자 (12.10 F1f 1649:337) */
  family: 'inset 0 2px 0 rgba(255,255,255,0.55), 0 2px 0 #B98C0E',
  /** 홈 받을 약속 / 갚을 약속 켜진 칸 (12.10 F1f 1649:272) */
  kindOn: 'inset 0 2px 0 #FFFFFF, 0 3px 0 #C9CDB4, 0 5px 8px rgba(78,87,56,0.15)',
  /** 낸 회차 막대 채움 안쪽 빛 (12.10 F1f 1649:290) */
  barPaid: 'inset 0 2px 0 rgba(255,255,255,0.35)',
  /** 홈 「완납 포함」 작은 스위치 바닥 (12.10 F1f 1649:269) */
  toggleHome: 'inset 0 2px 3px rgba(16,27,56,0.22)',
  /** 홈 작은 스위치 손잡이 (12.10 F1f 1649:270) */
  toggleHomeKnob: '0 1px 2px rgba(16,27,56,0.25)',
  /** 하단 탭 선택 알약 두께 (1397:500, 12.10 F1f 1649:345) */
  tabActive: '0 2px 0 rgba(182,190,158,0.8)',
  /** 노란 상태 타일 (12.18 F5a 2204:541) */
  stateTile: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 3px 0 #E8D49A, 0 8px 14px rgba(78,87,56,0.1)',
  /** 작은 배지, 칩 두께 2 「영수증 ›」, 「내 주계좌」 (12.18 F5a 2204:93, 2204:83) */
  badge: '0 2px 0 rgba(78,87,56,0.1)',
  /** 묶음 조정 말풍선 (12.16 7j s1) */
  bundleBubble: 'inset 0 2px 0 #FFFFFF, 0 4px 0 #D3D7BF, 0 10px 16px rgba(78,87,56,0.13)',
  /** 묶음 조정 약속 카드와 확인 판 (12.16 7j s1). 확인 판은 퍼짐만 1~2 넓어 같은 값을 쓴다 */
  bundleCard: 'inset 0 2px 0 #FFFFFF, 0 5px 0 #C9CDB4, 0 9px 14px rgba(78,87,56,0.12)',
  /** 「2월 28일에 모자랄 돈」 살구 칸 (12.16 7j s1) */
  lackTile: 'inset 0 2px 0 #FFFFFF, 0 4px 0 #E0B98F',
  /** 「도윤님께 보낼 말」 줄 (12.16 7j s1) */
  messageRow: 'inset 0 2px 0 rgba(255,255,255,0.7), 0 3px 0 #CDD1B8',
  /** 흰 카드 위 사람 알약 40 (12.16 7j s1) */
  personPill: '0 2px 0 #E2E4D4',
  /** 아래에서 올라온 시트와 그 안 흰 칸 (12.16 7j s2, s6) */
  sheetUp: '0 -8px 24px rgba(43,47,34,0.2)',
  sheetTile: '0 4px 0 #C9CDB4',
  /** 시트의 연한 올리브 버튼과 눌렀을 때 (12.16 7m s2 1971:591) */
  softButton: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 4px 0 #C9CDB4',
  softButtonPressed: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 2px 0 #C9CDB4',
} as const;

/** 간격. 피그마에 자동 레이아웃이 거의 없어 좌표로 잰 값 */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 6,
  s: 8,
  /** 가장 흔한 세로 간격 (1,988회) */
  m: 10,
  md: 12,
  /** 카드 안 왼쪽 여백 (1,244회) */
  base: 14,
  lg: 16,
  xl: 20,
  gutter: 24,
  /** 단계 카드 사이 (386회) */
  section: 28,
  dialog: 32,
} as const;

/** 화면 틀 */
export const layout = {
  /** 기본 화면 (390 폭 300장, 실화면 높이 844) */
  screen: { width: 390, height: 844 },
  statusBar: 44,
  header: 56,
  /** 앱바 높이(12.15 결 .ab 52, 원형 뒤로 44 + 제목) */
  appBar: 52,
  /** 앱바, 진행바 좌우 여백 (12.15 결 16/16) */
  appBarX: 16,
  /** 하단 고정 바 = 버튼 58 + 위 14 + 아래 여유 */
  bottomBar: 98,
  /** 긴 화면 좌우 여백 = 판 12 + 판 안 12 (24/24, 1,650회) */
  screenX: 24,
  /** 맥락 띠 안쪽 좌우 (F4a .band 20) */
  bandX: 20,
  /** 토스트 아래 여백(하단 탭 위) */
  toastBottom: 96,
  /** 개발 모드에서 토스트를 DEV 버튼(아래 72 + 높이 32) 위로 더 올리는 값 */
  devButtonLift: 56,
  /** 단계 카드(판) 좌우 여백 (12/12, 528회) */
  plateX: 12,
  /** 홈 시안 v2 좌우 여백 (16/16) */
  screenXHome: 16,
  /**
   * 하단 탭 판 아래 여백: 844 화면 아래 끝에서 14 (12.10 F1f 1649:343, 판 766~830).
   * 피그마 844 안에 아이폰 홈 표시줄 34 가 들어 있어서, 안전 영역 아래 값이 34 를 넘는 만큼만 더 올린다(TabBar)
   */
  tabBarBottom: 14,
  /** 피그마 화면 아래 안전 영역(아이폰 홈 표시줄) */
  homeIndicator: 34,
  /** 홈 주 버튼과 하단 탭 사이 (12.10 F1f 버튼 752, 탭 766) */
  tabBarGap: 14,
  /** 하단 큰 버튼 좌우 여백 (20/20) */
  bottomButtonX: 20,
  /** 알림창 카드 좌우 여백 (32/32) */
  dialogX: 32,
} as const;

/** 부품 크기 (12.15 결) */
export const size = {
  /** 큰 주 버튼, 흰 입체 버튼 높이 (350x58) */
  button: 58,
  /** 알림창 주 버튼 높이 (286x50) */
  buttonDialog: 50,
  /** 글자 버튼, 알림창 보조 버튼 누르는 높이(손가락 크기) */
  touch: 44,
  /** 원형 뒤로 버튼 */
  roundButton: 44,
  /** 뒤로 아이콘 */
  backIcon: 20,
  /** 행 타일 아이콘 칩 */
  iconChip: 44,
  /** 옛 판 머리줄 번호 배지 */
  badge: 24,
  /** 행 타일 아이콘 칩 안 그림 */
  icon: 24,
  /** 행 타일 오른쪽 체크 원, 기다림 원 */
  checkCircle: 26,
  /** 체크 원 안 체크 */
  checkIcon: 15,
  /** 기다림 원 안 점 */
  waitDot: 3.5,
  /** 진행바 칸 높이 */
  progressBar: 6,
  /** 알림창 카드 폭 */
  dialog: 326,
  /** 도착 띠 아래 남은 시간 줄 */
  noticeProgress: 3,
  /** 이름 첫 글자 원. Xs 는 머리 말풍선 사람 줄 */
  avatarXs: 22,
  avatarSm: 32,
  avatarMd: 36,
  avatarLg: 44,
  /** 사람 알약 높이 (108x42) */
  profilePill: 42,
  /** 한 줄 입력칸 높이 (F7a .fld .in 46) */
  field: 46,
  /** 고르기 탭 칸 높이 (F7a .tabs span 40) */
  segment: 40,
  /** 이유 칩 높이 (F7b .chips2 46) */
  choice: 46,
  /** 정보 알약 높이 (F7a .cnt2 30) */
  infoPill: 30,
  /** 행 타일 오른쪽 알약 높이 (F7b .me 28) */
  rowPill: 28,
  /** 합계 줄 칸 높이 (F7b .f2.sumr .in 44) */
  sumBox: 44,
  /** 합계 줄 라벨 폭 (F7a .f2 .k 58) */
  sumLabel: 58,
  /** 합계 줄 체크 (피그마 F7a 합계 줄 svg 16, 선 3/24) */
  sumCheck: 16,
  /** 합계 줄 상태 칸 : 금액 칸 폭 비율 (피그마 F7a s3 남은 돈 줄 124 : 110, flex 값으로 쓴다) */
  sumState: 124,
  sumAmount: 110,
  /** 회차 줄기 가로 길이, 굵기, 왼쪽 위치 (F7a .kid) */
  stemWidth: 12,
  stemLine: 2,
  stemX: 24,
  /** 나뉜 회차 줄 왼쪽 여백 (.kid padding-left 44) */
  kidX: 44,
  /** 답 고르기 줄 높이, 빈 원 (12.15 F4a 1848:1651 .opt 54, .r 22) */
  answerRow: 54,
  answerRing: 22,
  /** 끝 화면 가운데 수달 폭 (12.15 F4b 1856:2008 118×149) */
  otterEnd: 118,
  /** 기본 수달 폭 (오른쪽 큰 문장 옆 88~116, 가운데 끝 화면 120) */
  otterSide: 104,
  otterCenter: 120,
  /** 머리 말풍선 폭 (옛, 새 머리 같음 224) */
  bubble: 224,
  /** 머리 말풍선 수달 폭 (128×124, 12.16 새 규격) */
  otterHead: 128,
  /** 머리 말풍선 돈 건네는 수달 140×140 (12.20 F6a s1 2308:135, s2 2308:255) */
  otterHand: 140,
  /** 머리 말풍선 안경 수달의 보이는 폭 (12.20 F9a 2353:75. 칸은 140×135 이지만 그림 둘레가 비어 있다) */
  otterGlasses: 125,
  /**
   * 머리 말풍선 잘라 그린 수달 칸 122×120 과 그 안 그림 폭 150 (12.19 F5b 2235:1274, 12.20 F6e 2321:63, 지갑 수달).
   * 피그마 CROP [[0.8133,0,0],[0,0.6622,0]]: 그림의 왼쪽 위 폭 81.33%, 높이 66.22% 만 보인다(122 / 0.8133 = 150)
   */
  otterCropWidth: 122,
  otterCropHeight: 120,
  otterCropImage: 150,
  /** 알림창 위로 고개 내민 수달 폭 124(키 120)와 카드 윗선에 걸치는 깊이 18 (12.20 F6a a3 2308:1060 「수달 상반신 아쉬움」, 카드 위끝 357, 수달 아래끝 375) */
  otterDialog: 124,
  otterDialogOverlap: 18,
  /** F2a 금색, 파랑 칩 「QR」「ID」 (s1) */
  methodChip: 52,
  /** F2a 단계 번호 원, 상대 확인 번호 원 */
  numCircle: 28,
  /** F2a QR 그림 한 변 (s2 QR 판 안 약 200) */
  qrCode: 200,
  /** F2a 남은 시간 막대 높이 */
  timeBar: 12,
  /** F2a 펄스 링 바깥, 안쪽, 가운데 (s3 156, 124, 90) */
  pulseRing: 156,
  pulseRingInner: 124,
  pulseRingCore: 90,
  /** F2a 펄스 링 이름 원 (s3 84) */
  pulseAvatar: 84,
  /** F2a 연필 타일 (s5 60) */
  iconTile: 60,
  /** 숫자판 키 높이 (12.10 F1d 108x58, 폭은 3칸 나눔) */
  pinKey: 58,
  /** 갚기 PIN 판 「PIN을 잊었어요」 흰 알약 높이 (12.20 F6a s3 2308:331 133x40) */
  forgotPill: 40,
  /** 갚기 받는 사람 알약 이름 첫 글자 원 (12.20 F6a s3 2308:338 28) */
  avatarSend: 28,
  /** 숫자판 키 가로 사이 (12.10 F1d 키 7 → 키 2, 세로 사이는 spacing.m) */
  pinKeyGap: 9,
  /** PIN 점 (12.10 F1d 22, 사이 spacing.xl) */
  pinDot: 22,
  /** 틀린 횟수 막대 칸 (12.10 F1i 26x8, 사이 spacing.xs) */
  triesCellWidth: 26,
  triesCellHeight: 8,
  /** 스위치 바닥, 손잡이 (12.10 F10a 50x30, 손잡이 24, 안쪽 3) */
  toggleWidth: 50,
  toggleHeight: 30,
  toggleKnob: 24,
  /** 홈 「완납 포함」 작은 스위치 (12.10 F1f 34x20, 손잡이 16, 안쪽 2) */
  toggleSmWidth: 34,
  toggleSmHeight: 20,
  toggleSmKnob: 16,
  /** 하단 탭 판 높이, 칸 86x54, 선택 알약 54x28, 아이콘 24 (1397:629, 12.10 F1f 1649:343) */
  tabBar: 64,
  tabCellWidth: 86,
  tabCell: 54,
  tabPillWidth: 54,
  tabPillHeight: 28,
  tabIcon: 24,
  /** 홈 주 버튼 높이 (342x54) */
  buttonHome: 54,
  /** 홈 돈 타일 높이 (161x87) */
  moneyTile: 87,
  /** 홈 돈 타일, 카드 머리 아이콘 */
  tileIcon: 26,
  /** 홈 이름 알약 118x46, 안 이름 원 36 (12.10 F1f 1649:281) */
  namePillWidth: 118,
  namePill: 46,
  /** 홈 회차 막대 높이 (12.10 F1f 8, 사이 4) */
  homeBar: 8,
  /** 홈 받을 약속 / 갚을 약속 칸 높이 (161x40, 바닥 48) */
  kind: 40,
  /** 「가족」 단어 상자 50x28 */
  familyWidth: 50,
  familyHeight: 28,
  /** 홈 수달: 약속 있는 홈 132(키 128), 빈 홈 191(키 186) (12.10 F1f 1649:264, F1e 1681:831) */
  otterHome: 132,
  otterHomeEmpty: 191,
  /** 홈 말풍선 폭 (12.10 F1f 1649:235 179x66) */
  homeBubble: 179,
  /** 내 정보 프로필 원 62, 줄 아이콘 원 38, 머리 수달 168(키 154) (12.10 F10a 1649:34) */
  avatarXl: 62,
  menuIcon: 38,
  otterProfile: 168,
  /** 내 정보 줄 타일 높이 60 (12.10 F10a 342x60) */
  menuRow: 60,
  /** 찾은 아이디 프로필 원 48 (12.10 F1h s2) */
  avatarFound: 48,
  /** 회차 원장 줄 높이 60, 세로 막대 8x30 (12.18 F5a 2204:87, 2204:88) */
  ledgerRow: 60,
  ledgerBarWidth: 8,
  ledgerBar: 30,
  /** 작은 배지 높이 「영수증 ›」, 「이번 차례」, 칩 「내 주계좌」 (12.18 F5a 2204:93) */
  smallBadge: 28,
  /** 파인 줄 높이 44, 영수증 남은 돈 파인 줄 60 (12.18 F5a 2204:81, 2204:174) */
  well: 44,
  wellLg: 60,
  /** 영수증 표 줄 높이 (12.18 F5a 2204:147) */
  receiptRow: 40,
  /** 차용증, 도우미 타일 아이콘 원 (12.18 F5a 2204:121) */
  docIcon: 40,
  /** 약속 상세 작은 상태 알약 높이 (12.18 F5a 2204:70) */
  smallPill: 30,
  /** 상환 캘린더 (F5f 2301:142): 달 넘기기 원, 날짜 원, 한 주 높이, 약속 점, 말풍선 폭 */
  calendarNav: 40,
  calendarDay: 40,
  calendarWeek: 56,
  calendarDot: 6,
  calendarBubble: 222,
} as const;

/** 테두리 굵기. 피그마는 1.33(=4/3) */
export const borderWidth = {
  hairline: 1.33,
  /** 사람 알약, 링크 알약, 테두리 태그 (12.15 결) */
  pill: 1.5,
  selected: 2,
} as const;

/** 흐림 */
export const opacity = {
  /** 대체된 이전 차용증 카드 (12.16 7d s2 78%) */
  replaced: 0.78,
  /** 잠긴 숫자판 (12.10 F1i 보내는 중 1649:1296 35%), 꺼진 스위치도 같게(피그마에 꺼진 스위치 없음) */
  locked: 0.35,
  /** 못 누르는 버튼과 아직 못 쓰는 타일 (12.18 F5a b2 2204:575 「일정 바꾸자고 하기」, b4 2204:636 「PDF 만드는 중」 40%) */
  faded: 0.4,
} as const;
