// 연체 날짜 알림(F8b, F8d) 목업: 날짜 알림 보내기(API-TR-08), 답하기(API-TR-09), 내역(API-TR-10)과 연체 이야기 약속, 주인 탁유진(12번)
// 백엔드 trade 에는 아직 TR-08, 09, 10 코드가 없어(DB 표만) 목업을 먼저 만들었다(src/api/MISSING.md).
//
// 연체 이야기 약속(피그마 12.20 F8b 2342:48, F8d 2349:49 그대로, 2회차를 나누지 않은 갈래, 오늘 2027-03-01 연체 1일):
//   1049 F8b  이하린이 빌린 쪽(갚기 이야기 F6g b2 약속을 그대로 쓴다. 「지금 갚기」로 F6g 갚기까지 이어진다)
//   1061 F8d  같은 약속을 박도윤(빌려준 사람) 쪽에서 본 모습. 회차 번호가 1049 와 같아 1049 에서 갚으면 여기도 PAID 가 된다
// 날짜 알림은 두 번호가 같이 쓴다(같은 약속). 기본 약속 42, 1042 도 같은 처리를 쓰지만 처음 알림은 없다.
// 1049 처음 알림은 피그마 F8d s1 「3/5(금)」(3/1 오전 10:12 에 보냄, 답 없음). F8b 에서 새로 보내면 그 뒤에 새 줄이 생긴다(옛 알림은 남음).
//
// 목업 상황(개발 모드 연체 주소의 ?devState=, src/api/repay.ts setOverdueDevState). 목록은 OVERDUE_SCENARIOS, 문서는 docs/frontend.md.
// 같은 값이 쪽마다 다른 모습이라(F8b b3 은 갚기 확인 중, F8d b3 은 이미 받음) 주소 값을 쪽에 맞춰 안쪽 상황으로 바꾼다(overdueScenarioOf).
// 개발 메뉴 스위치(답 기다리는 변경 요청, 변경 3번 다 씀, 갚기 확인 중)도 연체 이야기 약속에 같이 건다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  ChangeRequest,
  ContractDetail,
  CreateOverdueNoteRequest,
  Installment,
  InstallmentList,
  OverdueAnswer,
  OverdueNote,
  PartyRole,
  ScheduleItem,
} from '../../../types/index.ts';
import { BORROWER_CONTRACT_ID, confirmingRepayment, harinAsPeer, LENDER_CONTRACT_ID, MOCK_TODAY, postponeRequest } from './contract.ts';
import { F6G_LATE_CONTRACT_ID, repayStoryContract, repayStoryList } from './repayStory.ts';

/** F8b 연체 안내(이하린 쪽). 갚기 이야기 F6g b2 약속과 같은 번호 */
export const F8B_CONTRACT_ID = F6G_LATE_CONTRACT_ID;
/** F8d 사정 알림 받기(박도윤 쪽, 같은 약속) */
export const F8D_CONTRACT_ID = 1061;

/** 같은 약속을 두 쪽에서 보는 번호 묶음. 알림은 묶음(앞 번호)마다 하나의 목록 */
const GROUPS: Readonly<Record<number, number>> = {
  [F8B_CONTRACT_ID]: F8B_CONTRACT_ID,
  [F8D_CONTRACT_ID]: F8B_CONTRACT_ID,
  [BORROWER_CONTRACT_ID]: BORROWER_CONTRACT_ID,
  [LENDER_CONTRACT_ID]: BORROWER_CONTRACT_ID,
};

/** 그 약속의 알림을 두는 묶음 번호. 묶음에 없는 약속(1052 등)은 자기 번호. 보내기, 내역, 답하기가 모두 이 함수로 고른다 */
function groupOf(contractId: number): number {
  return GROUPS[contractId] ?? contractId;
}

/** 빌려준 사람 쪽 번호 */
const LENDER_SIDE = new Set([F8D_CONTRACT_ID, LENDER_CONTRACT_ID]);

/** 연체 이야기 약속(1049, 1061)인지 */
export function isOverdueStory(contractId: number): boolean {
  return contractId === F8B_CONTRACT_ID || contractId === F8D_CONTRACT_ID;
}

/** 날짜 알림을 쓰는 약속인지(이야기 약속과 기본 약속 42, 1042) */
export function hasOverdueNotes(contractId: number): boolean {
  return GROUPS[contractId] !== undefined;
}

// ─── 목업 상황 ───────────────────────────────────────

/**
 * 안쪽 상황. 주소 값과 쪽에 따라 고른다(overdueScenarioOf).
 *   pending 답 기다리는 변경 요청(F8b b1), quota 변경 3번 다 씀(F8b b4), confirming 갚기 확인 중(F8b b3),
 *   paid 2회차를 3/1 에 갚아 연체가 풀림(F8b b2, F8d b3), loadFail 약속을 못 불러옴(a3),
 *   sendFail 알림 보내기가 한 번 끊김(F8b a2), answerFail 답 보내기가 한 번 끊김(F8d a2),
 *   sendLost, answerLost 서버는 저장했는데 응답과 이어지는 확인 읽기를 한 번씩 잃음(F8b, F8d a2-lost),
 *   resent 다시 알린 알림(F8d b1), acked, declined 이미 답함(F8d b2), empty 받은 알림 없음
 */
export type OverdueScenario =
  | 'pending'
  | 'quota'
  | 'confirming'
  | 'paid'
  | 'loadFail'
  | 'sendFail'
  | 'sendLost'
  | 'answerFail'
  | 'answerLost'
  | 'resent'
  | 'acked'
  | 'declined'
  | 'empty';

/** 주소 ?devState= 로 여는 값(docs/frontend.md). s2, s3 은 F8b 처음 구역이라 화면이 쓴다 */
export const OVERDUE_DEV_STATES = {
  borrower: ['s2', 's3', 'a2', 'a2-lost', 'a3', 'b1', 'b2', 'b3', 'b4'],
  lender: ['a2', 'a2-lost', 'a3', 'b1', 'b2', 'b2-declined', 'b3', 'empty'],
} as const;

const BORROWER_SCENARIO: Readonly<Record<string, OverdueScenario>> = {
  a2: 'sendFail',
  'a2-lost': 'sendLost',
  a3: 'loadFail',
  b1: 'pending',
  b2: 'paid',
  b3: 'confirming',
  b4: 'quota',
};

const LENDER_SCENARIO: Readonly<Record<string, OverdueScenario>> = {
  a2: 'answerFail',
  'a2-lost': 'answerLost',
  a3: 'loadFail',
  b1: 'resent',
  b2: 'acked',
  'b2-declined': 'declined',
  b3: 'paid',
  empty: 'empty',
};

/** 주소 값을 그 약속 쪽의 안쪽 상황으로. 모르는 값이나 없는 값이면 null(정상) */
export function overdueScenarioOf(value: unknown, contractId: number): OverdueScenario | null {
  if (typeof value !== 'string') return null;
  const table = LENDER_SIDE.has(contractId) ? LENDER_SCENARIO : BORROWER_SCENARIO;
  return table[value] ?? null;
}

type NoteMock = {
  scenario: OverdueScenario | null;
  /** 묶음 번호 → 보낸 알림(보낸 순서) */
  notes: Map<number, OverdueNote[]>;
  /** 한 번 끊긴 요청(sendFail, answerFail 은 처음 한 번만 끊긴다) */
  dropped: Set<string>;
  seq: number;
  /** 앞으로 끊길 내역 읽기(API-TR-10) 수. sendLost, answerLost 는 응답을 잃은 뒤 확인 읽기 한 번을 끊는다 */
  listFails: number;
};

const noteMock: NoteMock = { scenario: null, notes: new Map(), dropped: new Set(), seq: 0, listFails: 0 };

/** 시험과 개발 메뉴 「처음으로」용 */
export function resetOverdueMock(): void {
  noteMock.scenario = null;
  noteMock.notes.clear();
  noteMock.dropped.clear();
  noteMock.seq = 0;
  noteMock.listFails = 0;
}

/** 시험용: 다음 내역 읽기(API-TR-10) 한 번을 연결 끊김으로 */
export function failNextOverdueList(): void {
  noteMock.listFails += 1;
}

/** 상황을 바꾸면 알림 목록도 그 상황의 처음 모습으로 돌린다 */
export function setMockOverdueScenario(scenario: OverdueScenario | null): void {
  if (noteMock.scenario === scenario) return;
  noteMock.scenario = scenario;
  noteMock.notes.clear();
  noteMock.dropped.clear();
  noteMock.seq = 0;
  noteMock.listFails = 0;
}

export function mockOverdueScenario(): OverdueScenario | null {
  return noteMock.scenario;
}

// ─── 이야기 약속 ───────────────────────────────────────

/** 3/1 한국 12:00 에 2회차를 갚은 모습(F8b b2, F8d b3 「하린님이 3/1에 2회차를 갚았어요」) */
const PAID_AT = `${MOCK_TODAY}T03:00:00Z`;

/** 회차에 목업 상황을 얹는다. paid 는 밀린 회차를 PAID, confirming 은 결과를 모르는 갚기 */
function applyListScenario(contractId: number, list: InstallmentList, flags: DevFlags): InstallmentList {
  const scenario = noteMock.scenario;
  let next = list;
  if (scenario === 'paid') {
    const late = next.installments.filter((item) => item.status === 'OVERDUE');
    const paid = late.reduce((sum, item) => sum + item.amount, 0);
    next = {
      ...next,
      installments: next.installments.map((item) =>
        item.status === 'OVERDUE' ? { ...item, status: 'PAID' as const, overdueDays: 0, paidAt: PAID_AT, payable: false } : item,
      ),
      paid: next.paid + paid,
      remaining: next.remaining - paid,
    };
  }
  if ((scenario === 'confirming' || flags.repayConfirming) && !next.pendingRepayment) {
    const target = next.installments.find((item) => item.status === 'OVERDUE');
    if (target) {
      next = {
        ...next,
        installments: next.installments.map((item) => ({ ...item, payable: false })),
        pendingRepayment: { ...confirmingRepayment, contractId, installmentId: target.installmentId, amount: target.amount },
      };
    }
  }
  return next;
}

/** 이야기 약속의 회차(API-TR-03). 빌려준 쪽은 갚을 수 있는 회차가 없다. 이야기 약속이 아니면 null */
export function overdueStoryList(contractId: number, flags: DevFlags, now = Date.now()): InstallmentList | null {
  if (!isOverdueStory(contractId)) return null;
  const base = repayStoryList(F8B_CONTRACT_ID, now);
  if (!base) return null;
  const list = applyListScenario(contractId, base, flags);
  if (contractId === F8B_CONTRACT_ID) return list;
  const pending = list.pendingRepayment ? { ...list.pendingRepayment, contractId } : null;
  return { ...list, installments: list.installments.map((item): Installment => ({ ...item, payable: false })), pendingRepayment: pending };
}

const toItem = ({ label, dueDate, amount }: ScheduleItem): ScheduleItem => ({ label, dueDate, amount });

/** 이하린이 보낸 「2회차 날짜 미루기」 요청(답 기다림). 42 의 미루기 요청 모양에 이 약속 회차를 넣음 */
function pendingPostpone(list: InstallmentList): ChangeRequest {
  const before = list.installments.filter((item) => item.status !== 'PAID').map(toItem);
  return {
    ...postponeRequest,
    before,
    after: before.map((item) => (item.label === '2' ? { ...item, dueDate: '2027-03-12' } : item)),
  };
}

/** 이야기 약속의 상세(API-CTR-02). 1061 은 1049 를 박도윤 쪽에서 본 모습. 이야기 약속이 아니면 null */
export function overdueStoryContract(contractId: number, flags: DevFlags, now = Date.now()): ContractDetail | null {
  if (!isOverdueStory(contractId)) return null;
  const base = repayStoryContract(F8B_CONTRACT_ID, now);
  const list = overdueStoryList(contractId, flags, now);
  if (!base || !list) return null;
  const scenario = noteMock.scenario;
  if (scenario === 'loadFail') throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
  // 다 갚아 끝난 약속(갚기 목업이 COMPLETED, 할 일 NONE 으로 바꿈)은 할 일과 변경 상황을 덮어쓰지 않는다
  if (base.status === 'COMPLETED') {
    return contractId === F8D_CONTRACT_ID ? { ...base, contractId, myRole: 'LENDER', peer: harinAsPeer } : base;
  }
  let next: ContractDetail =
    contractId === F8D_CONTRACT_ID ? { ...base, contractId, myRole: 'LENDER', peer: harinAsPeer, myAction: 'WAIT_REPAYMENT' } : base;
  if (contractId === F8B_CONTRACT_ID) {
    const due = list.installments.some((item) => item.payable);
    next = { ...next, myAction: due ? 'REPAY' : 'WAIT_REPAYMENT' };
  }
  if ((scenario === 'pending' || flags.changePending) && next.changeLimits) {
    next = {
      ...next,
      pendingChange: pendingPostpone(list),
      changeLimits: { ...next.changeLimits, requestsInCurrent: 1 },
      myAction: contractId === F8B_CONTRACT_ID ? 'WAIT_CHANGE' : 'RESPOND_CHANGE',
    };
  }
  if ((scenario === 'quota' || flags.changeQuotaUsedUp) && next.changeLimits) {
    next = { ...next, changeLimits: { ...next.changeLimits, changesUsed: next.changeLimits.changesMax } };
  }
  return next;
}

// ─── 날짜 알림 (API-TR-08, 09, 10) ─────────────────────

/** 1049 처음 알림: 피그마 F8d s1(3/1 오전 10:12, 「3/5(금)에 2회차를 갚을게요.⏎월급이 3월 5일에 들어와요.」) */
const FIRST_NOTE: OverdueNote = {
  noteId: 8101,
  payDate: '2027-03-05',
  reason: '월급이 3월 5일에 들어와요',
  message: '3/5(금)에 2회차를 갚을게요.\n월급이 3월 5일에 들어와요.',
  installments: [{ installmentId: 4902, label: '2', dueDate: '2027-02-28', amount: 100_000 }],
  answer: null,
  createdAt: `${MOCK_TODAY}T01:12:00Z`,
  answeredAt: null,
};

/** F8d b1 다시 알린 알림(피그마 가안 3/8(월), 3/1 오후 8:30) */
const RESENT_NOTE: OverdueNote = {
  ...FIRST_NOTE,
  noteId: 8102,
  payDate: '2027-03-08',
  message: '3/8(월)에 2회차를 갚을게요.\n월급이 3월 5일에 들어와요.',
  createdAt: `${MOCK_TODAY}T11:30:00Z`,
};

/** 답한 시각(F8d b2 「3/1에 「알겠어요」로 답했어요」) */
const ANSWERED_AT = `${MOCK_TODAY}T02:00:00Z`;

/** 그 상황의 처음 알림 목록. 기본 약속(42 묶음)은 처음 알림이 없다 */
function firstNotes(group: number): OverdueNote[] {
  if (group !== F8B_CONTRACT_ID) return [];
  switch (noteMock.scenario) {
    case 'empty':
      return [];
    case 'resent':
      return [FIRST_NOTE, RESENT_NOTE];
    case 'acked':
      return [{ ...FIRST_NOTE, answer: 'ACK', answeredAt: ANSWERED_AT }];
    case 'declined':
      return [{ ...FIRST_NOTE, answer: 'DECLINE', answeredAt: ANSWERED_AT }];
    default:
      return [FIRST_NOTE];
  }
}

function notesOf(group: number): OverdueNote[] {
  let list = noteMock.notes.get(group);
  if (!list) {
    list = firstNotes(group).map((note) => ({ ...note, installments: note.installments.map((item) => ({ ...item })) }));
    noteMock.notes.set(group, list);
  }
  return list;
}

const lostConnection = () => apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);

/** 상황이 「한 번 끊김」이면 그 약속(또는 알림)의 처음 요청 한 번만 끊는다. 다시 보내면 된다 */
function dropOnce(kind: OverdueScenario, key: string): void {
  if (noteMock.scenario !== kind || noteMock.dropped.has(key)) return;
  noteMock.dropped.add(key);
  throw lostConnection();
}

/** sendLost, answerLost: 서버는 저장했는데 응답을 잃음(처음 한 번). 이어지는 확인 읽기도 한 번 끊겨 앱은 결과를 모른 채 a2 를 보인다 */
function loseReplyOnce(kind: OverdueScenario, key: string): void {
  if (noteMock.scenario !== kind || noteMock.dropped.has(key)) return;
  noteMock.dropped.add(key);
  noteMock.listFails += 1;
  throw lostConnection();
}

/** API-TR-10 그 약속의 날짜 알림(보낸 순서). 보낸 알림이 없는 약속이면 빈 목록 */
export function mockOverdueNotes(contractId: number): OverdueNote[] {
  return notesOf(groupOf(contractId));
}

/** API-TR-10 목업 응답. 끊기기로 한 읽기면 연결 끊김(failNextOverdueList, sendLost) */
export function mockListOverdueNotes(contractId: number): OverdueNote[] {
  if (noteMock.listFails > 0) {
    noteMock.listFails -= 1;
    throw lostConnection();
  }
  return mockOverdueNotes(contractId);
}

/**
 * API-TR-08 날짜 알림 보내기. 빌린 사람만(ROLE_NOT_ALLOWED), 밀린 회차가 있어야(NOT_OVERDUE).
 * 보낼 때 밀린 회차를 같이 저장한다. 날짜 범위는 명세에 없어 검사하지 않는다(src/api/MISSING.md).
 * myRole 과 회차는 api/repay.ts 가 상세와 회차 목업에서 읽어 넘긴다
 */
export function mockCreateOverdueNote(
  contractId: number,
  myRole: PartyRole,
  list: InstallmentList,
  body: CreateOverdueNoteRequest,
): OverdueNote {
  dropOnce('sendFail', `send|${contractId}`);
  if (myRole !== 'BORROWER') throw apiError('ROLE_NOT_ALLOWED', '빌린 사람만 갚을 날을 남길 수 있어요.', 403);
  const late = list.installments.filter((item) => item.status === 'OVERDUE');
  if (late.length === 0) throw apiError('NOT_OVERDUE', '밀린 회차가 없어요.', 409);
  const notes = notesOf(groupOf(contractId));
  noteMock.seq += 1;
  // 목업 시각: 이야기 날짜의 한국 12:00 부터 1분씩(실제 시계를 쓰면 피그마의 3/1 과 어긋남).
  // 이미 있는 알림(resent 의 오후 8:30 등)보다는 늘 뒤라 새 알림이 최신이 된다
  const noon = Date.parse(`${MOCK_TODAY}T03:00:00Z`) + noteMock.seq * 60_000;
  const createdAt = new Date(Math.max(noon, ...notes.map((one) => Date.parse(one.createdAt) + 60_000))).toISOString();
  const note: OverdueNote = {
    noteId: 8200 + noteMock.seq,
    payDate: body.payDate,
    reason: body.reason?.trim() ? body.reason.trim() : null,
    message: body.message?.trim() ? body.message.trim() : null,
    installments: late.map(({ installmentId, label, dueDate, amount }) => ({ installmentId, label, dueDate, amount })),
    answer: null,
    createdAt,
    answeredAt: null,
  };
  notes.push(note);
  loseReplyOnce('sendLost', `lost|${contractId}`);
  return note;
}

/**
 * API-TR-09 날짜 알림에 답하기. 이미 답했으면 ALREADY_ANSWERED.
 * 목업은 로그인한 사람(박도윤)이 빌려준 사람이라고 본다. 실제 서버는 빌려준 사람만 받는다(ROLE_NOT_ALLOWED)
 */
export function mockAnswerOverdueNote(noteId: number, answer: OverdueAnswer): OverdueNote {
  dropOnce('answerFail', `answer|${noteId}`);
  // 처음 알림이 있는 묶음과, 알림을 보낸 적 있는 모든 약속에서 찾는다
  for (const group of new Set([...Object.values(GROUPS), ...noteMock.notes.keys()])) {
    const note = notesOf(group).find((item) => item.noteId === noteId);
    if (!note) continue;
    if (note.answer) throw apiError('ALREADY_ANSWERED', '이미 답한 알림이에요.', 409);
    note.answer = answer;
    note.answeredAt = `${MOCK_TODAY}T02:00:00Z`;
    loseReplyOnce('answerLost', `lostAnswer|${noteId}`);
    return note;
  }
  // 명세 TR-09 에 없는 번호의 오류가 따로 없어 공통 「없는 대상」 404 모양을 쓴다(src/api/MISSING.md)
  throw apiError('NOTE_NOT_FOUND', '알림을 찾을 수 없어요.', 404);
}
