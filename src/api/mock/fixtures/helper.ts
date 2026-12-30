// 상환 일정 도우미(F5d)와 약속 두 개를 함께 바꾸기(7j, 7k, 7l) 목업: 이야기 약속 둘과 도우미 실행, 질문, 요청안(API-AI-03~08), 주인 탁유진(15번)
// 백엔드에는 아직 도우미가 없어 목업을 먼저 만들었다(src/api/MISSING.md).
//
// 이야기(피그마 12.22 F5d 2444:71, 이하린이 빌린 쪽, 오늘 2027-02-21, 지금 있는 돈 7만 2천원, 월급은 매달 5일):
//   1071 박도윤 30만원 3회, 1회차 냄(1/31), 2회차 2/28 10만원, 3회차 3/31 10만원. 변경은 쓰지 않음
//   1072 정유나 8만원 2회, 1회차 3/9 4만원, 2회차 5/9 4만원
// 약속 상세나 연체 화면에서 들어오면(setMockHelperEntry) 고르기 목록의 첫 약속이 들어온 그 약속이 된다(42, 1046~1049 등). 오늘도 그 약속의 오늘이다.
//   모자란 돈은 그 약속의 회차와 있는 돈으로 셈한다: 있는 돈으로 되면 「괜찮아요」, 연체(1049)면 날짜 미루기 안.
//
// 흐름: 만들기 → 단계 셋(하나에 STEP_MS) → 질문(기억한 답이 있어도 목업은 늘 묻는다) → 답하면 단계 둘 → 요청안 → 보내기 → 답 기다림. 취소하면 요청안으로 돌아온다.
//   약속 둘을 고르면 질문이 둘이고 둘째에 「이 약속만 바꿔요」가 아니면 요청안이 두 장이다(7j). 「다른 안」은 첫 약속만 바꾸는 한 장.
// 목업 상황(개발 모드 ?devState=, HELPER_SCENARIOS): 그 화면에서 시작하거나, 다음 요청 한 번이 그 오류로 끝난다. 목록은 docs/frontend.md.
// 시각은 이야기 날짜 한국 12:01(보낸 때 12:00)에 멈춰 있어 「23시간 남음」이 피그마와 같다. 단계가 나아가는 것만 실제 시계를 쓴다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError, isApiError } from '../../client.ts';
import { callName } from '../../../domain/people.ts';
import { longDate, shortDate, shortDateWithDay } from '../../../domain/dates.ts';
import { moneyTight } from '../../../domain/money.ts';
import type {
  ApiError,
  AssistantAnswer,
  AssistantContract,
  AssistantDraft,
  AssistantDraftItem,
  AssistantDraftOption,
  AssistantLatest,
  AssistantQuestion,
  AssistantRunAccepted,
  AssistantWarning,
  ChangeEndReason,
  ChangeRequest,
  ChangeType,
  ContractDetail,
  CreateChangeRequest,
  DocumentList,
  DocumentSignature,
  Installment,
  InstallmentList,
  ScheduleItem,
} from '../../../types/index.ts';
import { mockAssistantSettings, mockRememberAnswer, mockUpdateAssistantSettings, resetAssistantMock } from './assistant.ts';
import { receivedStoryDocuments } from './bundleReceived.ts';
import { changeStoryDocuments } from './changeStory.ts';
import { answerMockChange, appliedMockChanges, isMockPeerUnsigned, lastMockChange, mockCreateBatch, mockCreateChange, mockPaperVersion, resetChangeMock, seedMockChange, setMockChangeLimits, setMockLenderUnsigned, setMockMySignature, undoMockAccept } from './change.ts';
import { confirmingRepayment, MOCK_TODAY, yunaContract } from './contract.ts';
import { F6G_LATE_CONTRACT_ID, repayStoryToday, wholeStory } from './repayStory.ts';

/** 박도윤에게 빌린 약속(도우미 이야기) */
export const HELPER_DOYUN_CONTRACT_ID = 1071;
/** 정유나에게 빌린 약속(도우미 이야기, 이하린 쪽) */
export const HELPER_YUNA_CONTRACT_ID = 1072;

const STORY_TODAY = '2027-02-21';
/** 거절된 다음 날(b7, b11) */
const AFTER_REJECT_TODAY = '2027-02-22';
/** 지금 있는 돈 */
const BALANCE = 72_000;
/** 단계 하나에 걸리는 시간(실제 시계) */
export const HELPER_STEP_MS = 1_200;

const STEPS = ['약속 읽기', '남은 회차와 변경 요청 횟수 보기', '최근 3달 들어온 돈 보기(날짜·금액만)', '일정 다시 계산', '요청안 정리'];
const INCOME_MEMORY = '돈이 들어오는 날';

// ─── 이야기 약속 ───────────────────────────────────────

const doyun = wholeStory(HELPER_DOYUN_CONTRACT_ID, 7100, { payable: false });

const yunaItem = (installmentId: number, label: string, dueDate: string): Installment => ({
  installmentId,
  label,
  dueDate,
  amount: 40_000,
  status: 'SCHEDULED',
  overdueDays: 0,
  paidAt: null,
  payable: false,
  receiptDocumentId: null,
});

const yunaDetail: ContractDetail = { ...yunaContract, contractId: HELPER_YUNA_CONTRACT_ID, contractNo: 'L-20270209-0031' };

const YUNA_SIGNED_AT = '2027-02-09T03:00:00Z';

const STORIES: Readonly<Record<number, { detail: ContractDetail; items: Installment[]; disbursedAt: string; documents: DocumentList }>> = {
  [HELPER_DOYUN_CONTRACT_ID]: { detail: doyun.contract, items: doyun.installments, disbursedAt: '2026-11-19T10:05:00Z', documents: doyun.documents },
  [HELPER_YUNA_CONTRACT_ID]: {
    detail: yunaDetail,
    items: [yunaItem(7201, '1', '2027-03-09'), yunaItem(7202, '2', '2027-05-09')],
    disbursedAt: '2027-02-09T04:00:00Z',
    documents: {
      items: [
        {
          documentId: 9721,
          docNo: 'L-20270209-0031',
          verifyCode: 'BR-2027-MOCK-0031',
          signedAt: YUNA_SIGNED_AT,
          kind: 'SIGNED',
          version: 1,
          changeId: null,
          changeType: null,
          superseded: false,
          installmentLabel: null,
          status: 'READY',
          createdAt: YUNA_SIGNED_AT,
        },
      ],
      signatureRecord: {
        contractNo: 'L-20270209-0031',
        signatures: [
          { role: 'LENDER', name: '정유나', signedAt: YUNA_SIGNED_AT },
          { role: 'BORROWER', name: '이하린', signedAt: YUNA_SIGNED_AT },
        ],
      },
    },
  },
};

/** 이야기 약속에 적용된 새 일정들(단일 요청과 묶음, 두 사람이 서명함, 된 순서). 다른 약속은 빈 목록 */
const appliedChanges = (contractId: number): ChangeRequest[] => (STORIES[contractId] ? appliedMockChanges(contractId) : []);

/** 수락한 상대가 먼저, 적용됐으면 내 서명까지 */
const signaturesOf = ({ answeredAt, createdAt, appliedAt }: ChangeRequest): DocumentSignature[] => [
  { role: 'LENDER', signedAt: answeredAt ?? createdAt },
  ...(appliedAt ? [{ role: 'BORROWER' as const, signedAt: appliedAt }] : []),
];

/**
 * 도우미가 보낸 요청의 새 차용증. 1071 의 단일 요청(b8 → 7a 서명)은 박도윤이 서명한 뒤부터, 새 일정이 되면(APPLIED) 단일과 묶음 모두 내 서명까지.
 * 서명 중인 묶음은 여기서 주지 않는다(내가 서명한 장은 change.ts withMockChanges 가 얹음).
 * 그 뒤 보낸 요청이 거절되거나 거둬져도 마지막으로 적용된 판은 남는다. 없으면 null
 */
export function helperNewPaper(contractId: number): ContractDetail['document'] {
  const last = contractId === HELPER_DOYUN_CONTRACT_ID ? lastMockChange(contractId) : null;
  const signing = last?.status === 'ACCEPTED' && last.batchId === null && !isMockPeerUnsigned(contractId) ? last : null;
  const applied = appliedChanges(contractId);
  const change = signing ?? applied.at(-1);
  return change ? { version: signing ? mockPaperVersion(contractId) : applied.length + 1, signOrder: ['LENDER', 'BORROWER'], signatures: signaturesOf(change) } : null;
}

/** 도우미 이야기 약속의 상세(변경 요청은 api/contract.ts 가 얹는다). 아니면 null */
export function helperStoryContract(contractId: number): ContractDetail | null {
  const detail = STORIES[contractId]?.detail;
  if (!detail) return null;
  const applied = appliedChanges(contractId);
  const limits = detail.changeLimits;
  return {
    ...detail,
    document: helperNewPaper(contractId) ?? detail.document,
    ...(applied.length > 0
      ? { contractNo: `${detail.contractNo}-${applied.length + 1}`, changeLimits: limits && { ...limits, changesUsed: limits.changesUsed + applied.length, splitsUsed: limits.splitsUsed + applied.filter(({ type }) => type === 'SPLIT').length } }
      : null),
  };
}

/** 그 판 차용증의 일정. 도우미 이야기 약속이 아니면 null */
export function helperStoryTerms(contractId: number, version: number): Installment[] | null {
  const story = STORIES[contractId];
  return story ? scheduleAfter(story.items, appliedChanges(contractId).slice(0, Math.max(0, version - 1)), state.paidId === contractId).items : null;
}

/** 새 일정이 적용됐으면 갚은 회차 뒤를 새 일정으로. 회차 번호는 바뀔 때마다 새로 준다(firstId 부터) */
function withApplied(items: Installment[], applied: ChangeRequest, firstId: number): Installment[] {
  const paid = items.filter(({ status }) => status === 'PAID');
  const base = items.find(({ status }) => status !== 'PAID') as Installment;
  return [...paid, ...applied.after.map((row, index) => ({ ...base, ...row, installmentId: firstId + index }))];
}

/** 적용된 새 일정을 차례로 얹는다. 요청을 보내기 전에 낸 회차(요청의 before 에 없음)는 낸 채로 남긴다. unpaid 는 낸 회차를 아직 얹지 않았는지 */
function scheduleAfter(items: Installment[], changes: readonly ChangeRequest[], paidOne: boolean): { items: Installment[]; unpaid: boolean } {
  let now = items;
  let unpaid = paidOne;
  for (const [index, change] of changes.entries()) {
    const next = now.find(({ status }) => status === 'SCHEDULED');
    if (unpaid && next && !change.before.some(({ label }) => label === next.label)) {
      now = payNext(now);
      unpaid = false;
    }
    now = withApplied(now, change, items[0].installmentId + 10 * (index + 1));
  }
  return { items: now, unpaid };
}

/** 다음 회차를 낸 모습(a9: 요청안을 보는 사이 다른 기기에서 갚음) */
function payNext(items: readonly Installment[]): Installment[] {
  const next = items.findIndex((item) => item.status === 'SCHEDULED');
  return items.map((item, index) => (index === next ? { ...item, status: 'PAID', paidAt: mockHelperNow() } : item));
}

/** 도우미 이야기 약속의 회차. 아니면 null */
export function helperStoryList(contractId: number): InstallmentList | null {
  const story = STORIES[contractId];
  if (!story) return null;
  const { items: now, unpaid } = scheduleAfter(story.items, appliedChanges(contractId), state.paidId === contractId);
  const items = unpaid ? payNext(now) : now;
  const confirming = state.confirmingId === contractId ? items.find((item) => item.status === 'SCHEDULED') : undefined;
  const sum = (items: readonly Installment[]) => items.reduce((total, item) => total + item.amount, 0);
  const principal = sum(items);
  const paid = sum(items.filter((item) => item.status === 'PAID'));
  return { principal, paid, remaining: principal - paid, installments: items, pendingRepayment: confirming ? { ...confirmingRepayment, contractId, installmentId: confirming.installmentId, amount: confirming.amount } : null, disbursedAt: story.disbursedAt };
}

/** 도우미 이야기 약속(1071, 1072), 묶음 조정 요청을 받은 약속(7m 1081), 갚는 중 변경 이야기(1091, 1092)의 문서 목록. 아니면 undefined */
export function helperStoryDocuments(contractId: number): DocumentList | undefined {
  const story = STORIES[contractId];
  if (!story) return receivedStoryDocuments(contractId) ?? changeStoryDocuments(contractId);
  const { documents, detail } = story;
  const applied = appliedChanges(contractId);
  const last = applied.at(-1);
  if (!last || !documents.signatureRecord) return documents;
  // 서명 기록은 지금 차용증(마지막으로 적용된 판) 것이다
  const names = documents.signatureRecord.signatures;
  const signatures = signaturesOf(last).map((one) => ({ ...one, name: names.find(({ role }) => role === one.role)?.name ?? '' }));
  return { ...documents, signatureRecord: { contractNo: `${detail.contractNo}-${applied.length + 1}`, signatures } };
}

// ─── 목업 상황 ─────────────────────────────────────────

/** 처음 화면이 정해진 상황(s2~b13, 7j~7l, 묶음 서명 7k-sign-)과 다음 요청이 그 오류로 끝나는 상황(a3, a5~a12, lost, 7j-a1~a5) */
export const HELPER_SCENARIOS = [
  's1', 's1-fine', 's2', 's3', 's4', 's5',
  'a1', 'a1-revise', 'a1-again', 'a2', 'a3', 'a4', 'a5', 'a5-expired', 'a6', 'a7', 'a8', 'a9', 'a10', 'a11', 'a11-lost', 'a12',
  'b1', 'b2', 'b3', 'b4', 'b5', 'b5-income', 'b6', 'b6-invalid', 'b7', 'b7-expired', 'b7-sign', 'b7-changed', 'b7-ended', 'b8', 'b8-wait', 'b11', 'b12', 'b13',
  '7j', '7j-added', '7j-one', '7j-short', '7j-warning', '7j-income', '7j-again', '7j-a1', '7j-a2', '7j-a3', '7j-a4', '7j-a5', '7j-limit', '7j-lost',
  '7k', '7k-one', '7k-wait-sign', '7k-all', '7k-a3', '7k-a4', '7k-live',
  // 묶음 서명(27번): 한 장만 서명됨, 둘째 장 실패, 둘째 장 결과 모름(저장됨, 저장 안 됨), 인증 10분 지남, 서명 기한 지남, 상대가 수락 취소, 남은 돈 바뀜
  '7k-sign-one', '7k-sign-fail', '7k-sign-lost', '7k-sign-lost-none', '7k-sign-late', '7k-sign-expired', '7k-sign-undo', '7k-sign-balance',
  '7l', '7l-noreason', '7l-expired', '7l-sign', '7l-changed',
] as const;
export type HelperScenario = (typeof HELPER_SCENARIOS)[number];

export function isHelperScenario(value: unknown): value is HelperScenario {
  return typeof value === 'string' && (HELPER_SCENARIOS as readonly string[]).includes(value);
}

/** 약속의 상세와 회차(변경 요청과 갚기 결과를 얹은 것)를 주는 함수. api/assistant.ts 가 넘긴다 */
export type HelperSource = {
  detail: (contractId: number) => ContractDetail | null;
  list: (contractId: number) => InstallmentList | null;
};

type Plan = 'split' | 'postpone' | 'tooMuch' | 'later';

type Run = {
  runId: string;
  contractIds: number[];
  startedAt: number;
  /** 질문에 답한 때(실제 시계). 다시 부탁은 처음부터 답한 것으로 */
  answeredAt: number | null;
  /** 다음에 물을 질문 0, 1. 다 물었으면 null */
  asking: number | null;
  answers: string[];
  /** 요청안 모양. 다시 부탁하면 later 나 tooMuch */
  plan: Plan;
  /** 멈춘 채 둔다(s2, a2) */
  frozen: boolean;
  /** 모자라지 않은 약속만 골라 요청안 없이 끝남 */
  noShortfall: boolean;
  /** 다 살펴본 뒤 요청안 대신 실패로 끝난다(a1-revise, a1-again) */
  fails: boolean;
  /** 다시 부탁한 말을 들어줄 수 없어 앞의 요청안을 그대로 두고 끝난다 */
  declines: boolean;
  /** 내가 고르지 않았지만 도우미가 같이 바꾼 약속(7j-added) */
  added: number[];
  errorCode: string | null;
  warnings: AssistantWarning[];
  draftId: string | null;
};

type Rejection = NonNullable<AssistantLatest['lastRejection']>;

const fresh = () => ({
  scenario: 's1' as HelperScenario,
  /** 다음 요청 하나를 이 상황으로 끝낸다(쓰면 비움) */
  once: null as HelperScenario | null,
  entryId: HELPER_DOYUN_CONTRACT_ID as number,
  today: null as string | null,
  balance: BALANCE,
  /** 요청안을 보는 사이 다음 회차를 갚은 약속(a9). 없으면 null */
  paidId: null as number | null,
  /** 결과를 기다리는 갚기가 있는 약속(7k-a3). 없으면 null */
  confirmingId: null as number | null,
  /** 화면을 보는 동안 저절로 일어날 일(7k-a4, 7k-live). at 은 실제 시계 */
  events: [] as { at: number; run: () => void }[],
  noContracts: false,
  /** 보낸 때가 지금부터 몇 분 전인지 */
  sentAgo: 1,
  seq: 0,
  run: null as Run | null,
  draft: null as (AssistantDraft & { sent: { contractId: number; changeId: number }[]; warnings: AssistantWarning[] }) | null,
  rejection: null as Rejection | null,
  keys: new Map<string, { fingerprint: string; result: AssistantRunAccepted | ApiError }>(),
  /** 화면 상황 준비를 아직 안 했으면 true(약속 읽기 함수가 있을 때 만든다) */
  pending: false,
});

let state = fresh();

/** 처음으로(테스트, 상황을 바꿀 때) */
export function resetHelperMock(): void {
  state = fresh();
  resetChangeMock();
}

/** 목업 상황을 고른다. 모르는 값이면 처음부터(s1) */
export function setMockHelperScenario(value: unknown): void {
  resetHelperMock();
  resetAssistantMock();
  state.scenario = isHelperScenario(value) ? value : 's1';
  state.pending = state.scenario !== 's1';
}

/**
 * 약속 상세나 연체 화면에서 들어온 약속을 고르기 목록의 첫 약속으로 둔다(개발 모드 목업 전용).
 * 그 약속이 내가 빌린 상환 중 약속이 아니면 그대로 둔다. 다른 약속으로 바뀌면 앞의 실행과 요청안은 처음으로
 */
export function setMockHelperEntry(contractId: number, source: HelperSource): void {
  if (contractId === state.entryId || contractId === HELPER_YUNA_CONTRACT_ID) return;
  const detail = source.detail(contractId);
  if (!detail || detail.myRole !== 'BORROWER' || detail.status !== 'REPAYING') return;
  const { scenario, pending } = state;
  state = { ...fresh(), scenario, pending, entryId: contractId };
}

/** 도우미 화면의 목업 「오늘」(들어온 약속의 오늘) */
export function mockHelperToday(): string {
  return state.today ?? contractToday(state.entryId);
}

const contractToday = (contractId: number) => (STORIES[contractId] ? STORY_TODAY : (repayStoryToday(contractId) ?? MOCK_TODAY));

/** 도우미 이야기 약속의 오늘. 아니면 null */
export function helperStoryToday(contractId: number): string | null {
  return STORIES[contractId] ? (contractId === state.entryId || contractId === HELPER_YUNA_CONTRACT_ID ? mockHelperToday() : STORY_TODAY) : null;
}

/** 이야기 시각: 오늘 한국 12:01. 보낸 때는 12:00 이라 답 기한이 23시간 남는다 */
export const mockHelperNow = (): string => `${mockHelperToday()}T03:01:00Z`;
/** 도우미 이야기 약속의 「지금」(7a 서명의 남은 시간). 아니면 null */
export const helperStoryNow = (contractId: number): number | null => {
  const today = helperStoryToday(contractId);
  return today === null ? null : Date.parse(`${today}T03:01:00Z`);
};
const agoFrom = (iso: string, minutes: number) => new Date(Date.parse(iso) - minutes * 60_000).toISOString();
const sentAt = () => agoFrom(mockHelperNow(), state.sentAgo);

// ─── 셈 ────────────────────────────────────────────────

const pad = (value: number) => String(value).padStart(2, '0');

/** 그날 다음에 오는 월급날(매달 5일) */
function nextIncome(after: string): string {
  const [year, month, day] = after.split('-').map(Number);
  if (day < 5) return `${year}-${pad(month)}-05`;
  return month === 12 ? `${year + 1}-01-05` : `${year}-${pad(month + 1)}-05`;
}

const live = (list: InstallmentList) =>
  list.installments.filter((item) => item.status !== 'PAID' && item.status !== 'SUPERSEDED').sort((a, b) => a.dueDate.localeCompare(b.dueDate));

function contractIds(source: HelperSource): number[] {
  if (state.noContracts) return [];
  const entry = source.detail(state.entryId);
  // 들어온 약속의 상대가 정유나면 정유나 약속을 두 번 보이지 않는다
  return entry?.peer?.name === '정유나' ? [state.entryId] : [state.entryId, HELPER_YUNA_CONTRACT_ID];
}

/** 이 약속에서 모자란 돈. 월급날 전에 갚을 날이 오는 회차만 본다. 밀린 회차는 있는 돈과 견준다 */
function lackingOf(list: InstallmentList): { item: Installment; lacking: number } | null {
  const item = live(list)[0];
  if (!item) return null;
  if (item.status !== 'OVERDUE' && item.dueDate >= nextIncome(mockHelperToday())) return null;
  const lacking = item.amount - state.balance;
  return lacking > 0 ? { item, lacking } : null;
}

const isLate = (list: InstallmentList) => live(list).some((item) => item.status === 'OVERDUE');

/** 그날 갚을 돈 전부(빌린 약속 모두, 안 낸 회차) */
const neededOn = (date: string, source: HelperSource): number =>
  contractIds(source).reduce((sum, id) => {
    const list = source.list(id);
    return sum + (list ? live(list).filter((item) => item.dueDate === date).reduce((total, item) => total + item.amount, 0) : 0);
  }, 0);

function contractRow(contractId: number, source: HelperSource): AssistantContract | null {
  const detail = source.detail(contractId);
  const list = source.list(contractId);
  if (!detail || !list) return null;
  const limits = detail.changeLimits;
  const usedUp = limits ? limits.changesUsed >= limits.changesMax : false;
  const lack = lackingOf(list);
  const late = live(list).find((item) => item.status === 'OVERDUE');
  return {
    contractId,
    lenderName: detail.peer?.name ?? '',
    // 서버처럼 연체와 모자람만 준다. 답 기다림, 변경 다 씀, 괜찮음은 null 이고 앱이 채운다(domain/helper pickRow)
    statusLine: late ? `연체 ${late.overdueDays}일` : lack ? `${moneyTight(lack.lacking)} 모자람` : null,
    selectable: !detail.pendingChange && !usedUp,
    pendingChangeStatus: detail.pendingChange ? (detail.pendingChange.status === 'ACCEPTED' ? 'ACCEPTED' : 'PENDING') : null,
    shortfall: lack ? { date: lack.item.dueDate, needed: neededOn(lack.item.dueDate, source), balance: state.balance, lacking: lack.lacking } : null,
  };
}

// ─── 요청안 ────────────────────────────────────────────

const asSchedule = (items: readonly Installment[]): ScheduleItem[] => items.map(({ label, dueDate, amount }) => ({ label, dueDate, amount }));

const peerCallOf = (detail: ContractDetail) => `${callName(detail.peer?.name ?? '')}님`;

/** 나누기: 먼저 낼 돈과 나머지, 나머지를 내는 날 */
function splitItem(detail: ContractDetail, list: InstallmentList, first: number, secondDate: string, why: string, checked = true): AssistantDraftItem {
  const [item, ...rest] = live(list);
  const second = item.amount - first;
  const after: ScheduleItem[] = [
    { label: `${item.label}-1`, dueDate: item.dueDate, amount: first },
    { label: `${item.label}-2`, dueDate: secondDate, amount: second },
    ...asSchedule(rest),
  ];
  return {
    contractId: detail.contractId,
    checked,
    before: asSchedule([item, ...rest]),
    after,
    why,
    message: `${peerCallOf(detail)}, ${shortDate(item.dueDate)}에 ${moneyTight(first)} 먼저 보내고\n${shortDate(secondDate)}에 ${moneyTight(second)} 보낼게요.`,
  };
}

/** 미루기: 다음 회차를 그날로 */
function postponeItem(detail: ContractDetail, list: InstallmentList, date: string): AssistantDraftItem {
  const [item, ...rest] = live(list);
  return {
    contractId: detail.contractId,
    checked: true,
    before: asSchedule([item, ...rest]),
    after: [{ label: item.label, dueDate: date, amount: item.amount }, ...asSchedule(rest)],
    why: `${shortDate(date)} 월급이 들어온 뒤\n${moneyTight(item.amount)}을 한 번에 갚을 수 있어요`,
    message: `${peerCallOf(detail)}, ${item.label}회차 ${moneyTight(item.amount)}은\n${shortDate(date)}에 보낼게요.`,
  };
}

const okChecks = { totalSame: true, lastDateSame: true, payable: true, payableReason: null };

const option = (title: string, kind: ChangeType, items: AssistantDraftItem[], checks: AssistantDraftOption['checks'] = okChecks): AssistantDraftOption => ({ title, kind, items, checks });

/** 두 약속을 모두 내가 골랐을 때의 이유 */
const WHY_TOGETHER = '두 약속 갚는 날이 가까워서 같이 맞췄어요';

function makeOptions(ids: readonly number[], plan: Plan, source: HelperSource, added: readonly number[] = []): AssistantDraftOption[] {
  const detail = source.detail(ids[0]) as ContractDetail;
  const list = source.list(ids[0]) as InstallmentList;
  const item = live(list)[0];
  const payday = nextIncome(mockHelperToday());
  const name = `${item.label}회차`;
  /** 같이 바꾸는 둘째 약속(정유나). 하나만 골랐으면 없음 */
  const together = () =>
    ids.slice(1, 2).map((id) => {
      const other = source.list(id) as InstallmentList;
      const mine = !added.includes(id);
      const why = mine ? WHY_TOGETHER : `${peerCallOf(detail)} 약속을 갚으면 ${longDate(live(other)[0].dueDate)}에 모자라서 같이 바꿔요`;
      return splitItem(source.detail(id) as ContractDetail, other, 22_000, '2027-04-06', why, mine);
    });
  if (isLate(list)) {
    // 밀린 회차는 나눌 첫날이 이미 지나 날짜만 미룬다. 어려운 날이 있으면 닷새 뒤(3/10)
    const date = plan === 'later' ? `${payday.slice(0, 8)}10` : payday;
    const items = [postponeItem(detail, list, date), ...together()];
    if (items.length > 1 && added.length === 0 && plan !== 'later') items[0].why = WHY_TOGETHER;
    return [option(items.length > 1 ? `요청안 ${items.length}장` : `${name} 날짜를 미뤄요`, 'POSTPONE', items)];
  }
  if (plan === 'postpone') return [option(`${name} 날짜를 미뤄요`, 'POSTPONE', [postponeItem(detail, list, payday)])];
  if (plan === 'tooMuch') {
    const first = 80_000;
    const checks = { ...okChecks, payable: false, payableReason: `${shortDate(item.dueDate)}에 있는 돈보다 ${moneyTight(first - BALANCE)} 많아요` };
    const why = `부탁하신 대로\n${shortDate(item.dueDate)}에 ${moneyTight(first)}을 먼저 내요`;
    return [option(ids.length > 1 ? '요청안 2장' : `${name}를 둘로 나눠요`, 'SPLIT', [splitItem(detail, list, first, payday, why), ...together()], checks)];
  }
  const most = Math.min(state.balance, item.amount - 10_000);
  // 약속 하나면 만원 단위로 7만원(F5d s4), 둘이면 있는 돈 모두 7만 2천원(7j)
  const first = ids.length > 1 ? most : Math.floor(most / 10_000) * 10_000;
  const date = plan === 'later' ? `${payday.slice(0, 8)}10` : payday;
  const why =
    plan === 'later'
      ? `${shortDate(payday)}는 어렵다고 해서\n${moneyTight(item.amount - first)}은 ${shortDateWithDay(date)}에 내요`
      : `${shortDate(payday)} 월급이 들어온 뒤\n남은 ${moneyTight(item.amount - first)}을 갚을 수 있어요`;
  const items = [splitItem(detail, list, first, date, why)];
  if (ids.length > 1) {
    // 다시 부탁한 안(later)은 바꾼 까닭을 그대로 보이고 「다른 안」이 없다
    if (plan === 'later') return [option('요청안 2장', 'SPLIT', [...items, ...together()])];
    const main = added.length === 0 ? { ...items[0], why: WHY_TOGETHER } : items[0];
    return [option('요청안 2장', 'SPLIT', [main, ...together()]), option(`${name}를 둘로 나눠요`, 'SPLIT', items)];
  }
  const main = option(`${name}를 둘로 나눠요`, 'SPLIT', items);
  // 거절 뒤 다시 짠 안은 하나만. 처음 짠 안은 날짜 미루기를 「다른 안」으로 둔다
  return plan === 'later' ? [main] : [main, ...makeOptions(ids, 'postpone', source)];
}

function makeDraft(run: Run, source: HelperSource): void {
  const [main, ...options] = makeOptions([...run.contractIds, ...run.added], run.plan, source, run.added);
  state.seq += 1;
  const left = main.items.flatMap(({ contractId }) => source.detail(contractId)?.changeLimits ?? []).map((limits) => Math.max(0, limits.requestsMax - limits.requestsInCurrent));
  state.draft = {
    draftId: `mock-draft-${state.seq}`,
    status: 'READY',
    ...main,
    options,
    changeRequestsLeft: left.length > 0 ? Math.min(...left) : 0,
    sent: [],
    warnings: run.warnings,
  };
  run.draftId = state.draft.draftId;
}

// ─── 실행이 나아가는 모습 ─────────────────────────────────

function newRun(contractIds: number[], now: number, extra: Partial<Run> = {}): Run {
  state.seq += 1;
  const run: Run = {
    runId: `mock-run-${state.seq}`,
    contractIds,
    startedAt: now,
    answeredAt: null,
    asking: 0,
    answers: [],
    plan: 'split',
    frozen: false,
    noShortfall: false,
    fails: false,
    declines: false,
    added: [],
    errorCode: null,
    warnings: [],
    draftId: null,
    ...extra,
  };
  state.run = run;
  return run;
}

/** 끝난 단계 수(질문 앞 셋, 답한 뒤 둘) */
function stepsDone(run: Run, now: number): number {
  if (run.draftId || run.errorCode) return STEPS.length;
  if (run.frozen) return 2;
  if (run.asking === null) return Math.min(5, 3 + Math.floor((now - (run.answeredAt ?? run.startedAt)) / HELPER_STEP_MS));
  return Math.min(3, Math.floor((now - run.startedAt) / HELPER_STEP_MS));
}

function runStatus(run: Run, now: number): 'RUNNING' | 'NEEDS_USER' | 'SUCCEEDED' | 'FAILED' {
  if (run.errorCode) return 'FAILED';
  if (run.draftId) return 'SUCCEEDED';
  const done = stepsDone(run, now);
  if (run.noShortfall) return done >= 3 ? 'SUCCEEDED' : 'RUNNING';
  if (run.asking !== null) return done >= 3 && !run.frozen ? 'NEEDS_USER' : 'RUNNING';
  return done >= STEPS.length ? 'SUCCEEDED' : 'RUNNING';
}

const recentIncome = [
  { date: '2026-12-05', amount: 420_000 },
  { date: '2027-01-05', amount: 420_000 },
  { date: '2027-02-05', amount: 420_000 },
];

function questionOf(run: Run, source: HelperSource): AssistantQuestion {
  if (run.asking === 1) {
    return {
      questionId: `${run.runId}-q2`,
      topic: 'SHARE_DELAY',
      text: '다른 약속도 같이 바꿀까요?',
      chips: ['같이 미뤄도 돼요', '이 약속만 바꿔요', '잘 모르겠어요'],
      recentIncome,
      previousAnswer: run.answers[0] ?? null,
    };
  }
  const list = source.list(run.contractIds[0]);
  const after = list && isLate(list) ? mockHelperToday() : (list && live(list)[0]?.dueDate) || mockHelperToday();
  const payday = nextIncome(after < mockHelperToday() ? mockHelperToday() : after);
  return {
    questionId: `${run.runId}-q1`,
    topic: 'NEXT_INCOME_DATE',
    text: '다음 돈은 언제 들어와요?',
    chips: [`${shortDate(payday)} 월급`, '잘 모르겠어요', '직접 쓸게요'],
    recentIncome,
    incomeNote: '매달 5일쯤 월급이 들어왔어요',
  };
}

/** 보낸 요청의 상태를 요청안에 옮긴다: 확정 DONE, 거절과 기한 지남 REJECTED, 취소 READY */
function followSent(): void {
  const draft = state.draft;
  if (!draft || draft.status !== 'SENT') return;
  const changes = draft.sent.map(({ contractId }) => ({ contractId, change: lastMockChange(contractId) }));
  const refused = changes.find(({ change }) => change?.status === 'REJECTED' || change?.status === 'EXPIRED');
  if (refused?.change) {
    draft.status = 'REJECTED';
    state.rejection = { contractId: refused.contractId, date: mockHelperToday(), answer: refused.change.status === 'REJECTED' ? 'REJECTED' : 'EXPIRED', reason: refused.change.rejectMessage ?? null };
  } else if (changes.every(({ change }) => change?.status === 'WITHDRAWN')) draft.status = 'READY';
  else if (changes.every(({ change }) => change?.status === 'APPLIED')) draft.status = 'DONE';
}

function settle(source: HelperSource, now: number): void {
  if (state.pending) {
    state.pending = false;
    prepare(source, now);
  }
  for (const event of state.events.filter((one) => one.at <= now)) event.run();
  state.events = state.events.filter((one) => one.at > now);
  const run = state.run;
  if (run && !run.draftId && !run.errorCode && !run.noShortfall && run.asking === null && runStatus(run, now) === 'SUCCEEDED') {
    // 새 안이 READY 가 될 때 앞의 안이 없어진다(명세 AI-08). 실패하거나 그만두면 앞의 안이 그대로 남는다
    if (run.fails) run.errorCode = 'UPSTREAM_UNAVAILABLE';
    else if (run.declines && state.draft) {
      // 서버(runs.py decline)처럼 앞 요청안의 경고에 이어 붙인다
      run.draftId = state.draft.draftId;
      run.warnings = [...state.draft.warnings, { code: 'REVISE_DECLINED' }];
    } else makeDraft(run, source);
  }
  followSent();
}

/** API-AI-03 마지막 실행과 화면 고르기에 쓰는 값 */
export function mockAssistantLatest(forceOff: boolean, source: HelperSource, now = Date.now()): AssistantLatest {
  settle(source, now);
  const { run, draft } = state;
  const status = run ? runStatus(run, now) : null;
  const done = run ? stepsDone(run, now) : 0;
  const shownDraft = draft && !run?.noShortfall ? draft : null;
  return {
    assistantEnabled: mockAssistantSettings(forceOff).enabled,
    run:
      run && status
        ? {
            runId: run.runId,
            status,
            contractIds: run.contractIds,
            steps: STEPS.map((name, index) => ({ name, done: index < done })),
            noShortfall: run.noShortfall,
            errorCode: run.errorCode,
            startedAt: mockHelperNow(),
            warnings: run.warnings,
          }
        : null,
    question: run && status === 'NEEDS_USER' ? questionOf(run, source) : null,
    draft: shownDraft
      ? {
          draftId: shownDraft.draftId,
          status: shownDraft.status,
          title: shownDraft.title,
          kind: shownDraft.kind,
          items: shownDraft.items,
          options: shownDraft.options,
          checks: shownDraft.checks,
          changeRequestsLeft: shownDraft.changeRequestsLeft,
        }
      : null,
    lastRejection: state.rejection,
    contracts: contractIds(source).flatMap((contractId) => contractRow(contractId, source) ?? []),
  };
}

/** 개발 모드에서 묶음 서명 화면을 주소로 바로 열 때: 아직 준비하지 않은 상황을 지금 만든다 */
export const settleHelperMock = (source: HelperSource, now = Date.now()): void => settle(source, now);

/** 지금 목업 상황 */
export const helperScenario = (): HelperScenario => state.scenario;

/** 결과를 기다리는 갚기가 있는 약속인지(7k-a3) */
export const helperConfirming = (contractId: number): boolean => state.confirmingId === contractId;

// ─── 요청 ──────────────────────────────────────────────

const lostConnection = () => apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);

/** 이 상황이 걸려 있으면 한 번만 참. 묶음 서명 목업(batchPaper.ts)도 쓴다 */
export function takeOnce(...names: HelperScenario[]): boolean {
  if (!state.once || !names.includes(state.once)) return false;
  state.once = null;
  return true;
}

/** 같은 요청번호면 첫 결과를 다시 준다. 내용이 다르면 IDEMPOTENCY_KEY_REUSED */
function withKey(key: string, fingerprint: string, work: () => AssistantRunAccepted): AssistantRunAccepted {
  const seen = state.keys.get(key);
  if (seen) {
    if (seen.fingerprint !== fingerprint) throw apiError('IDEMPOTENCY_KEY_REUSED', '같은 요청번호로 다른 내용을 보냈어요.', 422);
    if (isApiError(seen.result)) throw { ...seen.result };
    return { ...seen.result };
  }
  let result: AssistantRunAccepted | ApiError;
  try {
    result = work();
  } catch (error) {
    if (!isApiError(error)) throw error;
    result = error;
  }
  state.keys.set(key, { fingerprint, result });
  if (isApiError(result)) throw { ...result };
  return { ...result };
}

function checkEnabled(forceOff: boolean): void {
  if (!mockAssistantSettings(forceOff).enabled) throw apiError('CONSENT_REQUIRED', '도우미가 꺼져 있어요.', 422);
}

/** API-AI-04 요청안 만들기 */
export function mockStartRun(forceOff: boolean, contractIdList: readonly number[], key: string, source: HelperSource, now = Date.now()): AssistantRunAccepted {
  settle(source, now);
  return withKey(key, `run|${[...contractIdList].join(',')}`, () => {
    checkEnabled(forceOff);
    const rows = contractIds(source).map((id) => contractRow(id, source));
    const picked = rows.filter((row) => row && contractIdList.includes(row.contractId));
    if (contractIdList.length === 0 || picked.length !== contractIdList.length || picked.some((row) => !row?.selectable)) {
      throw apiError('CONTRACT_NOT_SELECTABLE', '지금은 고를 수 없는 약속이에요.', 409);
    }
    if (takeOnce('a3')) newRun([...contractIdList], now);
    if (state.run && ['RUNNING', 'NEEDS_USER'].includes(runStatus(state.run, now))) throw apiError('RUN_IN_PROGRESS', '이미 요청안을 만들고 있어요.', 409);
    // 모자라거나 밀린 약속을 앞에 둔다(요청안과 질문이 그 약속부터)
    const needs = (id: number) => {
      const list = source.list(id);
      return list !== null && (isLate(list) || lackingOf(list) !== null);
    };
    const ordered = [...contractIdList].sort((a, b) => Number(needs(b)) - Number(needs(a)));
    const fails = takeOnce('a1-again');
    const run = newRun(ordered, now, fails ? { fails, asking: null, answeredAt: now } : { noShortfall: !ordered.some(needs) });
    // s1-fine: 모자라지 않으면 만드는 중을 거치지 않고 바로 끝난다(명세 API-AI-04)
    if (state.scenario === 's1-fine' && run.noShortfall) run.startedAt = now - 3 * HELPER_STEP_MS;
    return { runId: run.runId, status: runStatus(run, now) };
  });
}

/** API-AI-05 답하기 */
export function mockAnswerRun(runId: string, body: AssistantAnswer, source: HelperSource, now = Date.now()): { status: 'RUNNING' } {
  settle(source, now);
  const run = state.run;
  if (!run || run.runId !== runId) throw apiError('RUN_NOT_FOUND', '실행을 찾을 수 없어요.', 404);
  if (runStatus(run, now) !== 'NEEDS_USER' || questionOf(run, source).questionId !== body.questionId) throw apiError('INVALID_STATE', '이미 답한 질문이에요.', 409);
  run.answers.push(body.value);
  if (body.remember) mockRememberAnswer(null, INCOME_MEMORY, body.value, mockHelperNow());
  if (run.asking === 0 && run.contractIds.length > 1) {
    // 둘째 질문은 잠깐 살펴본 뒤에(단계 하나)
    run.asking = 1;
    run.startedAt = now - 2 * HELPER_STEP_MS;
    return { status: 'RUNNING' };
  }
  if (run.asking === 1 && body.value !== '같이 미뤄도 돼요') run.contractIds = run.contractIds.slice(0, 1);
  run.asking = null;
  run.answeredAt = now;
  return { status: 'RUNNING' };
}

/** API-AI-06 이 안 버리기 */
export function mockDiscardDraft(draftId: string, source: HelperSource, now = Date.now()): void {
  settle(source, now);
  const draft = state.draft;
  if (!draft || draft.draftId !== draftId) throw apiError('DRAFT_NOT_FOUND', '요청안을 찾을 수 없어요.', 404);
  if (draft.status !== 'READY') throw apiError('INVALID_STATE', '이미 보낸 요청안이에요.', 409);
  draft.status = 'DISCARDED';
}

/** API-AI-07 그만두기. 끝난 실행이면 INVALID_STATE */
export function mockStopRun(runId: string, source: HelperSource, now = Date.now()): void {
  settle(source, now);
  const run = state.run;
  if (!run || run.runId !== runId) throw apiError('RUN_NOT_FOUND', '실행을 찾을 수 없어요.', 404);
  if (!['RUNNING', 'NEEDS_USER'].includes(runStatus(run, now))) throw apiError('INVALID_STATE', '이미 끝났어요.', 409);
  run.errorCode = 'STOPPED_BY_USER';
}

/** API-AI-08 다시 부탁. 부탁에 「8만」이 있으면 있는 돈보다 많은 안(b6), 「줄여」나 「빼」가 있으면 들어줄 수 없어 앞의 안 그대로, 아니면 나중 날을 늦춘 안 */
export function mockReviseDraft(draftId: string, text: string, key: string, source: HelperSource, now = Date.now()): AssistantRunAccepted {
  settle(source, now);
  return withKey(key, `revise|${draftId}|${text}`, () => {
    const draft = state.draft;
    if (!draft || draft.draftId !== draftId) throw apiError('DRAFT_NOT_FOUND', '요청안을 찾을 수 없어요.', 404);
    if (draft.status !== 'READY') throw apiError('INVALID_STATE', '이미 보낸 요청안이에요.', 409);
    if (state.run && ['RUNNING', 'NEEDS_USER'].includes(runStatus(state.run, now))) throw apiError('RUN_IN_PROGRESS', '이미 요청안을 만들고 있어요.', 409);
    // 두 장이면 두 약속 모두 다시 만든다. 도우미가 같이 바꾼 약속(checked false)은 그대로 같이 바꾼 약속으로
    const idsOf = (checked: boolean) => draft.items.filter((item) => item.checked === checked).map((item) => item.contractId);
    const run = newRun(idsOf(true), now, {
      added: idsOf(false),
      asking: null,
      answeredAt: now,
      plan: text.includes('8만') ? 'tooMuch' : 'later',
      fails: takeOnce('a1-revise'),
      declines: /줄여|빼/.test(text),
    });
    return { runId: run.runId, status: 'RUNNING' };
  });
}

/** 보내기가 되면 요청안을 보냄으로. 요청안 번호가 다르면 그대로 */
function markSent(draftId: string | undefined, sent: { contractId: number; changeId: number }[]): void {
  const draft = state.draft;
  if (!draft || draft.draftId !== draftId) return;
  draft.status = 'SENT';
  draft.sent = sent;
}

/** 도우미 요청안 보내기(API-CTR-29, 34)에 걸린 목업 상황. api/change.ts 가 보내기 전에 부른다 */
function beforeSend(first: ContractDetail, list: InstallmentList): void {
  const fail = (code: string, message: string, status = 409, details: Record<string, unknown> = {}): never => {
    const error = apiError(code, message, status);
    error.details = { contractId: first.contractId, ...details };
    throw error;
  };
  if (takeOnce('a11')) throw lostConnection();
  if (takeOnce('7j-a5')) fail('VALIDATION_FAILED', '보낸 값을 확인해 주세요.', 400);
  if (takeOnce('b6-invalid', '7j-a3')) fail('SCHEDULE_INVALID', '새 일정을 다시 확인해 주세요.', 422);
  if (takeOnce('a7')) {
    seedMockChange(first, list, { type: 'POSTPONE', newSchedule: postponeItem(first, list, '2027-03-05').after }, sentAt(), 'LENDER');
    fail('CHANGE_ALREADY_OPEN', '이미 답을 기다리는 요청이 있어요.');
  }
  if (takeOnce('a8', '7j-a1')) fail('REPAYMENT_IN_PROGRESS', '갚은 돈을 확인하고 있어요.', 409, { transferId: 7212 });
  // 남은 돈이 바뀌면 이어지는 검사(합계)가 SCHEDULE_INVALID 로 막는다
  if (takeOnce('a9')) state.paidId = first.contractId;
  if (takeOnce('a10')) fail('SAME_AS_REJECTED', '거절된 것과 같은 안이에요.', 422);
}

/** API-CTR-29 목업: 도우미 상황 → 변경 요청 저장 → 요청안 SENT. a11-lost 면 저장했는데 응답을 잃음 */
export function mockSendChange(contractId: number, body: CreateChangeRequest, source: HelperSource) {
  const detail = source.detail(contractId);
  const list = source.list(contractId);
  if (!detail || !list) throw apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
  if (body.source === 'AI') beforeSend(detail, list);
  const saved = mockCreateChange({ detail, list: source.list(contractId) ?? list }, body, sentAt(), mockHelperToday());
  markSent(body.assistantDraftId, [{ contractId, changeId: saved.change.changeId }]);
  if (takeOnce('a11-lost')) throw lostConnection();
  return saved;
}

/** API-CTR-34 목업 */
export function mockSendBatch(items: readonly (CreateChangeRequest & { contractId: number })[], assistantDraftId: string, source: HelperSource) {
  const sides = items.map((item) => {
    const detail = source.detail(item.contractId);
    const list = source.list(item.contractId);
    if (!detail || !list) throw apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
    return { detail, list, body: { ...item, source: 'AI' as const } };
  });
  if (sides[0]) beforeSend(sides[0].detail, sides[0].list);
  const saved = mockCreateBatch(sides, sentAt(), mockHelperToday());
  markSent(assistantDraftId, saved.changes.map((change, index) => ({ contractId: items[index].contractId, changeId: change.changeId })));
  if (takeOnce('7j-lost')) throw lostConnection();
  return saved;
}

/** 요청 거두기 앞의 목업 상황: 상대가 먼저 수락한 것으로(a5), 그사이 답 기한이 지난 것으로(a5-expired) */
export function beforeWithdraw(changeId: number): void {
  if (takeOnce('a5-expired')) answerMockChange(changeId, 'EXPIRED', sentAt());
  if (takeOnce('a5')) answerMockChange(changeId, 'ACCEPTED', sentAt());
}

// ─── 상황 준비 ─────────────────────────────────────────

/** 요청안이 만들어진 상태까지 */
function readyDraft(ids: number[], source: HelperSource, now: number, extra: Partial<Run> = {}): void {
  makeDraft(newRun(ids, now, { asking: null, answeredAt: now, ...extra }), source);
}

function sendReady(source: HelperSource): void {
  const draft = state.draft as AssistantDraft;
  const items = draft.items.map((item) => ({ contractId: item.contractId, type: 'SPLIT' as const, newSchedule: item.after, message: item.message, source: 'AI' as const, assistantDraftId: draft.draftId }));
  if (items.length > 1) mockSendBatch(items, draft.draftId, source);
  else mockSendChange(items[0].contractId, items[0], source);
}

/** 거절이 아니라 기한이 지나 끝난 상황과 그 이유 */
const ENDED: Partial<Record<HelperScenario, ChangeEndReason | null>> = { 'b7-expired': 'ANSWER_EXPIRED', 'b7-sign': 'SIGN_EXPIRED', 'b7-changed': 'SCHEDULE_CHANGED', 'b7-ended': null };

function prepare(source: HelperSource, now: number): void {
  const { scenario } = state;
  // b13 은 연체 이야기 약속(F8b 와 같은 1049, 오늘 3/1)으로 연다
  if (scenario === 'b13') state.entryId = F6G_LATE_CONTRACT_ID;
  const id = state.entryId;
  const pair = [id, HELPER_YUNA_CONTRACT_ID];
  const change = () => lastMockChange(id)?.changeId ?? 0;
  if (scenario === 's2' || scenario === 'a2') newRun([id], now, { frozen: true });
  if (scenario === 's3') newRun([id], now - 3 * HELPER_STEP_MS);
  if (scenario === 'b12') newRun(pair, now - 3 * HELPER_STEP_MS, { asking: 1, answers: ['3/5 월급'] });
  if (scenario === 'a1') newRun([id], now, { errorCode: 'UPSTREAM_UNAVAILABLE' });
  if (scenario === 'b1') mockUpdateAssistantSettings({ enabled: false });
  if (scenario === 'b3') state.noContracts = true;
  if (scenario === 'b2') {
    state.balance = 200_000;
    newRun([id], now - 3 * HELPER_STEP_MS, { noShortfall: true });
  }
  if (scenario === 'b4') {
    const detail = source.detail(id) as ContractDetail;
    const list = source.list(id) as InstallmentList;
    seedMockChange(detail, list, { type: 'POSTPONE', newSchedule: postponeItem(detail, list, '2027-03-05').after }, sentAt());
    setMockChangeLimits(HELPER_YUNA_CONTRACT_ID, { changesUsed: 3 });
  }
  if (['s4', 's5', 'a1-revise', 'a4', 'a5', 'a5-expired', 'a6', 'a7', 'a8', 'a9', 'a10', 'a11', 'a11-lost', 'a12', 'b6-invalid', 'b8', 'b8-wait'].includes(scenario)) readyDraft([id], source, now);
  if (scenario === 'b5') readyDraft([id], source, now, { warnings: [{ contractId: HELPER_YUNA_CONTRACT_ID, lenderName: '정유나' }] });
  if (scenario === 'b5-income') readyDraft([id], source, now, { warnings: [{ code: 'INCOME_UNKNOWN' }] });
  if (scenario === 'b6') readyDraft([id], source, now, { plan: 'tooMuch' });
  // 요청안을 만든 뒤 횟수가 다 찬 모습: 보내면 a6, a12
  if (scenario === 'a6') setMockChangeLimits(id, { changesUsed: 3 });
  if (scenario === 'a12') setMockChangeLimits(id, { requestsInCurrent: 3 });
  if (scenario === 'b8' || scenario === 'b8-wait') state.sentAgo = 210;
  if (['s5', 'a4', 'a5', 'a5-expired', 'b8', 'b8-wait'].includes(scenario)) sendReady(source);
  if (scenario.startsWith('b7') || scenario === 'b11' || scenario === 'a1-again') {
    readyDraft([id], source, now);
    sendReady(source);
    state.today = AFTER_REJECT_TODAY;
    const due = live(source.list(id) as InstallmentList)[0]?.dueDate ?? AFTER_REJECT_TODAY;
    const reproposeUntil = new Date(Date.parse(`${due}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const ended = ENDED[scenario];
    if (ended !== undefined) answerMockChange(change(), 'EXPIRED', sentAt(), { endReason: ended });
    else answerMockChange(change(), 'REJECTED', sentAt(), { reason: '3/5는 어려워요', reproposeUntil });
    followSent();
    if (scenario === 'b11') readyDraft([id], source, now, { plan: 'later' });
  }
  // 서명 기한이 피그마와 같게(21시간) 시각을 뒤로 둔다
  if (scenario === 'b8' || scenario === 'b8-wait') answerMockChange(change(), 'ACCEPTED', agoFrom(mockHelperNow(), 150));
  if (scenario === 'b8-wait') setMockLenderUnsigned(id);
  if (scenario.startsWith('7')) prepareBundle(pair, source, now);
  if (['a1-revise', 'a1-again', 'a3', 'a5', 'a5-expired', 'b6-invalid', 'a7', 'a8', 'a9', 'a10', 'a11', 'a11-lost', '7j-a1', '7j-a3', '7j-a5', '7j-lost'].includes(scenario)) state.once = scenario;
  // 묶음 서명의 상황은 서명을 보낼 때 한 번 일어난다(batchPaper.ts)
  if (scenario.startsWith('7k-sign-') && scenario !== '7k-sign-one') state.once = scenario;
}

/** 답을 기다린 지 몇 분: 7k 는 23시간 54분, 7k-one 은 10시간 50분 남는다(피그마) */
const SENT_AGO: Partial<Record<HelperScenario, number>> = { '7k': 6, '7k-live': 6, '7k-one': 790 };
/** 수락한 지 10분이라 서명 기한이 23시간 50분 남는다(피그마 7k s3) */
const ACCEPTED_AGO = 10;
/** 묶음이 끝난 까닭. 여기 없는 7l 은 거절 */
const BUNDLE_ENDED: Partial<Record<HelperScenario, ChangeEndReason>> = { '7l-expired': 'ANSWER_EXPIRED', '7l-sign': 'SIGN_EXPIRED', '7l-changed': 'SCHEDULE_CHANGED' };

/** 약속 두 개를 함께 바꾸는 상황(7j 보내기, 7k 진행 상황, 7l 취소됨) */
function prepareBundle(pair: number[], source: HelperSource, now: number): void {
  const { scenario } = state;
  const [first, second] = pair;
  const changeOf = (id: number) => lastMockChange(id)?.changeId ?? 0;
  const extra: Partial<Run> = {
    ...(scenario === '7j-short' ? { plan: 'tooMuch' as const } : null),
    ...(scenario === '7j-income' ? { warnings: [{ code: 'INCOME_UNKNOWN' }] } : null),
    ...(scenario === '7j-warning' ? { warnings: [{ lenderName: '최민재' }] } : null),
  };
  if (scenario === '7j-added') readyDraft([first], source, now, { ...extra, added: [second] });
  else readyDraft(pair, source, now, extra);
  const draft = state.draft;
  // 요청안은 한 장이고 「다른 안」이 두 장
  if (scenario === '7j-one' && draft) {
    const [single] = draft.options;
    const { title, kind, items, checks } = draft;
    Object.assign(draft, single, { options: [{ title, kind, items, checks }] });
  }
  // 첫 약속에 상대가 보낸 요청이 있다: 보내면 a2 에 그 이름이 보인다
  if (scenario === '7j-a2') {
    const detail = source.detail(first) as ContractDetail;
    const list = source.list(first) as InstallmentList;
    seedMockChange(detail, list, { type: 'POSTPONE', newSchedule: postponeItem(detail, list, '2027-03-05').after }, sentAt(), 'LENDER');
  }
  if (scenario === '7j-a4') setMockChangeLimits(second, { requestsInCurrent: 3 });
  if (scenario === '7j-limit') setMockChangeLimits(second, { changesUsed: 3 });
  if (scenario.startsWith('7j') && scenario !== '7j-again') return;

  state.sentAgo = SENT_AGO[scenario] ?? 60;
  sendReady(source);
  const accept = (id: number) => answerMockChange(changeOf(id), 'ACCEPTED', agoFrom(mockHelperNow(), ACCEPTED_AGO));
  if (scenario.startsWith('7k')) {
    if (scenario === '7k-wait-sign') setMockLenderUnsigned(second);
    if (scenario !== '7k' && scenario !== '7k-live') accept(first);
    if (['7k-wait-sign', '7k-all', '7k-a3', '7k-a4'].includes(scenario) || scenario.startsWith('7k-sign-')) accept(second);
    if (scenario === '7k-sign-one') setMockMySignature(first, { role: 'BORROWER', signedAt: agoFrom(mockHelperNow(), 2) });
    if (scenario === '7k-a3') state.confirmingId = first;
    // 저절로 일어날 일은 지금 보낸 요청에만. 그사이 거두거나 다시 보냈으면 아무 일도 하지 않는다
    const sent = new Map(pair.map((id) => [id, changeOf(id)]));
    const later = (id: number, from: readonly ChangeRequest['status'][], work: (changeId: number) => void) => {
      const change = lastMockChange(id);
      if (change && change.changeId === sent.get(id) && from.includes(change.status)) work(change.changeId);
    };
    const acceptLater = (id: number) => later(id, ['PENDING'], () => accept(id));
    if (scenario === '7k-a4') {
      state.events = [{ at: now + 6_000, run: () => later(first, ['PENDING', 'ACCEPTED'], (changeId) => answerMockChange(changeId, 'EXPIRED', mockHelperNow(), { endReason: 'SCHEDULE_CHANGED' })) }];
    }
    // 보는 동안 첫 분이 수락했다가 취소하고, 다시 두 분 모두 수락한다
    if (scenario === '7k-live') {
      state.events = [
        { at: now + 8_000, run: () => acceptLater(first) },
        { at: now + 20_000, run: () => later(first, ['ACCEPTED'], undoMockAccept) },
        { at: now + 32_000, run: () => pair.forEach(acceptLater) },
      ];
    }
    return;
  }
  const endReason = BUNDLE_ENDED[scenario];
  if (endReason) {
    accept(first);
    if (endReason !== 'ANSWER_EXPIRED') accept(second);
    answerMockChange(changeOf(second), 'EXPIRED', mockHelperNow(), { endReason });
  } else {
    const due = live(source.list(first) as InstallmentList)[0]?.dueDate ?? AFTER_REJECT_TODAY;
    const reproposeUntil = new Date(Date.parse(`${due}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const why = scenario === '7l-noreason' ? { code: null } : { code: 'DATE' as const, reason: `${longDate(due)}에 한 번에 받고 싶어요.` };
    answerMockChange(changeOf(first), 'REJECTED', mockHelperNow(), { ...why, reproposeUntil });
  }
  followSent();
  if (scenario === '7j-again') readyDraft(pair, source, now, { plan: 'later' });
}
