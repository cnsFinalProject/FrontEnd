// 갚는 중 변경 목업(7a 보내기, 7b 답하기, 7c 거절 결과), 주인 진성민(4.6.1~4.6.3). 피그마 「1208 프론트」 1258:9906, 1258:11076, 1258:11467 의 이야기다.
// 약속 하나를 두 사람 쪽에서 본다: 1091 은 이하린(빌린 사람, 7a 와 7c), 1092 는 박도윤(빌려준 사람, 7b). 두 번호의 상태는 서로 이어지지 않는다.
// 30만 원 3회, 1회차는 1월 31일에 냄, 2회차 2월 28일과 3회차 3월 31일은 10만 원씩. 변경은 아직 쓰지 않음(3번 남음).
// 요청은 2월 10일 20:14 에 보내고 2월 11일 09:12 에 수락한다. 화면의 「지금」도 이야기 시각이고 실제 시계는 live 상황에서만 쓴다.
// 요청은 fixtures/change.ts 에 두어 상세, 이력, 문서 목록에 다른 요청과 같은 길로 얹힌다. 여기는 이야기 값과 서버 처리(보내기, 거두기, 답, 서명)만 맡는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { kstDateOf } from '../../../domain/dates.ts';
import { withComma } from '../../../domain/money.ts';
import { swapGroups } from '../../../domain/helperBundle.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  AcceptChangeResponse,
  ChangeGroup,
  ChangeLimits,
  ChangeRequest,
  ContractDetail,
  CreateChangeRequest,
  DocumentList,
  Installment,
  InstallmentList,
  OriginalContent,
  OriginalDocument,
  PartyRole,
  RejectChangeRequest,
  ScheduleItem,
  SignResult,
} from '../../../types/index.ts';
import {
  answerMockChange,
  appliedMockChanges,
  editMockChange,
  hasMockChangeStory,
  hasMockMySignature,
  isMockPeerUnsigned,
  lastMockChange,
  mockCreateChange,
  mockPaperVersion,
  mockWithdrawChange,
  putMockChangeStory,
  setMockMySignature,
  signMockPeer,
  withMockChanges,
} from './change.ts';
import { baseContract, baseContractAsLender, confirmingRepayment } from './contract.ts';
import { mockMyParty, ORIGINAL_COMMON_ARTICLES, ORIGINAL_NOTES, ORIGINAL_PREAMBLE, utf8Bytes } from './original.ts';

/** 이하린(빌린 사람) 쪽: 7a, 7c */
export const CHANGE_SEND_CONTRACT_ID = 1091;
/** 박도윤(빌려준 사람) 쪽: 7b */
export const CHANGE_ANSWER_CONTRACT_ID = 1092;
/** 상황이 처음부터 둔 요청의 번호(주소 requestId). 요청 번호로 약속을 찾으므로 두 약속이 서로 다르다. 새로 보낸 요청은 6101~ */
export const CHANGE_STORY_REQUEST_ID = 9101;
export const CHANGE_ANSWER_REQUEST_ID = 9111;

const FIRST_NO = 'L-20261119-0042';
/** 그 판의 차용증 번호 */
export const paperNo = (version: number): string => (version === 1 ? FIRST_NO : `${FIRST_NO}-${version}`);
const CONCLUDED_AT = '2026-11-19T09:40:00Z';
const PAID_AT = '2027-01-31T05:07:22Z';
/** 고치는 화면을 연 때 2월 10일 20:14(한국 시간), 답 기한은 하루 뒤 */
const REQUESTED_AT = '2027-02-10T11:14:00Z';
const EXPIRES_AT = '2027-02-11T11:14:00Z';
/** 보내고 6분 뒤 20:20, 답하는 화면을 연 때 다음 날 09:10, 수락 09:12, 박도윤 서명 09:15, 이하린 서명 09:20, 답 기한이 지난 뒤 21:00 */
const WAITING_AT = '2027-02-10T11:20:00Z';
const OPENED_AT = '2027-02-11T00:10:00Z';
const ACCEPTED_AT = '2027-02-11T00:12:00Z';
const LENDER_SIGNED_AT = '2027-02-11T00:15:00Z';
const BORROWER_SIGNED_AT = '2027-02-11T00:20:00Z';
const SIGN_DUE_AT = '2027-02-12T00:12:00Z';
const LATE_AT = '2027-02-11T12:00:00Z';
/** 바꾸려던 회차 중 가장 이른 원래 상환일(2월 28일) 전날 */
const REPROPOSE_UNTIL = '2027-02-27';
const REPROPOSE_LATE_AT = '2027-02-28T01:00:00Z';
/** live 상황: 이만큼 지나면 서버 상태가 바뀐다 */
const LIVE_MS = 8_000;
const URL_TTL_MS = 5 * 60_000;

/**
 * 개발 모드 ?devState= 값. 7a, 7c 는 /contract/1091/change, 7b 는 /contract/1092/change/review.
 * 7a 고치기부터(s1), 7a-live 보내고 8초 뒤 상대가 수락하고 서명, 7a-wait 답 기다림(s3), 7a-accepted 수락은 했고 상대 서명 전, 7a-sign 내 서명 차례(s4),
 * 7a-live-reject 보는 동안 거절(a3), 7a-live-expired 답 기한 지남(a4), 7a-open 보내면 이미 보낸 요청이 있음(a1), 7a-theirs 상대가 먼저 보냄(a1b),
 * 7a-fail 앱이 보내지 못함(a2), 7a-limit 3번 다 씀(a6), 7a-tight 이미 나눈 2-1회차와 2-2회차가 하루 차이라 2-1회차는 못 바꿈, 7a-applying 두 사람이 서명했는데 아직 수락됨, 7a-repaying 갚기 결과 기다림, 7a-stale 그사이 남은 돈이 바뀜, 7a-lost 저장되고 응답만 못 받음, 7a-lost-none 첫 요청이 서버에 닿지 않음, 7a-lost-503 저장됐는데 답이 503,
 * 7a-withdraw-late 거두는 사이 상대가 먼저 수락, 7a-after-theirs 상대가 보낸 요청(2회차를 3월 7일로)을 내가 거절한 뒤.
 * 7c 거절됨, 7c-noreason 이유 없음, 7c-postpone 미루기가 거절됨, 7c-again 두 번째 거절, 7c-late 다시 제안 기한이 지나 끝남(a1), 7c-full 요청 3번 다 씀(a2), 7c-old 끝난 변경 뒤 일정이 바뀜. 뒤 셋은 requestId 를 붙인다.
 * 7b 답하기(s1), 7b-postpone 날짜 미루기, 7b-nomessage 보낸 말 없음, 7b-sign 내 서명 차례(s3), 7b-signed 서명하고 상대를 기다림, 7b-expired a5, 7b-withdrawn a7, 7b-applied 새 일정,
 * 7b-a5 수락하면 기한 지남, 7b-repaying 수락하면 갚기 결과 기다림, 7b-balance 수락하면 남은 돈이 바뀜, 7b-lost, 7b-lost-none 위와 같음, 7b-503 저장 안 되고 답이 503, 7b-live-withdrawn 보는 동안 거둠, 7b-live-applied 상대까지 서명
 */
export const CHANGE_SCENARIOS = [
  '7a', '7a-live', '7a-wait', '7a-accepted', '7a-sign', '7a-live-reject', '7a-live-expired', '7a-open', '7a-theirs', '7a-fail', '7a-limit', '7a-repaying', '7a-stale',
  '7a-lost', '7a-lost-none', '7a-lost-503', '7a-withdraw-late', '7a-tight', '7a-applying', '7a-after-theirs',
  '7c', '7c-noreason', '7c-postpone', '7c-again', '7c-late', '7c-full', '7c-old',
  '7b', '7b-postpone', '7b-nomessage', '7b-sign', '7b-signed', '7b-expired', '7b-withdrawn', '7b-applied', '7b-a5', '7b-repaying', '7b-balance', '7b-lost', '7b-lost-none', '7b-503',
  '7b-live-withdrawn', '7b-live-applied',
] as const;
export type ChangeScenario = (typeof CHANGE_SCENARIOS)[number];
export const isChangeScenario = (value: string): value is ChangeScenario => (CHANGE_SCENARIOS as readonly string[]).includes(value);

type StoryId = typeof CHANGE_SEND_CONTRACT_ID | typeof CHANGE_ANSWER_CONTRACT_ID;
type Story = {
  scenario: ChangeScenario;
  now: string;
  /** live 상황에서 상태가 바뀔 때(실제 시계). 0 이면 없음 */
  turnAt: number;
  /** 한 번만 일어나는 일이 이미 일어남 */
  happened: boolean;
  /** 7a-stale: 그사이 3회차를 미리 갚아 남은 돈이 줄어듦 */
  paidMore: boolean;
};
const fresh = (scenario: ChangeScenario, now: string): Story => ({ scenario, now, turnAt: 0, happened: false, paidMore: false });
const stories: Record<StoryId, Story> = {
  [CHANGE_SEND_CONTRACT_ID]: fresh('7a', REQUESTED_AT),
  [CHANGE_ANSWER_CONTRACT_ID]: fresh('7b', OPENED_AT),
};
const usedIdentityIds = new Set<string>();

export const isChangeStory = (contractId: number): contractId is StoryId => contractId === CHANGE_SEND_CONTRACT_ID || contractId === CHANGE_ANSWER_CONTRACT_ID;

const storyIdOf = (scenario: ChangeScenario): StoryId => (scenario.startsWith('7b') ? CHANGE_ANSWER_CONTRACT_ID : CHANGE_SEND_CONTRACT_ID);

// ─── 일정과 요청 ─────────────────────────────────────────

const item = (label: string, dueDate: string, amount: number): ScheduleItem => ({ label, dueDate, amount });
const THIRD = item('3', '2027-03-31', 100_000);
const BEFORE = [item('2', '2027-02-28', 100_000), THIRD];
const SPLIT = [item('2-1', '2027-02-28', 72_000), item('2-2', '2027-03-05', 28_000), THIRD];
const POSTPONED = [item('2', '2027-03-05', 100_000), THIRD];
/** 이미 2회차를 나눈 일정. 2-1회차와 2-2회차가 하루 차이 */
const TIGHT = [item('2-1', '2027-02-28', 72_000), item('2-2', '2027-03-01', 28_000), THIRD];
const MESSAGE = '월급이 3월 5일에 들어와서, 2월 28일에 7만 2천 원 먼저 갚고 나머지는 3월 5일에 갚을게요.';

function requestOf(patch: Partial<ChangeRequest> = {}): ChangeRequest {
  return {
    changeId: CHANGE_STORY_REQUEST_ID,
    changeGroupId: CHANGE_STORY_REQUEST_ID,
    requestNo: 1,
    type: 'SPLIT',
    requesterRole: 'BORROWER',
    before: BEFORE,
    after: SPLIT,
    message: MESSAGE,
    status: 'PENDING',
    expiresAt: EXPIRES_AT,
    rejectReasonCode: null,
    rejectMessage: null,
    source: 'MANUAL',
    createdAt: REQUESTED_AT,
    answeredAt: null,
    appliedAt: null,
    batchId: null,
    signDueAt: null,
    ...patch,
  };
}

const POSTPONE: Partial<ChangeRequest> = { type: 'POSTPONE', after: POSTPONED, message: '월급이 3월 5일에 들어와서 그날 갚을게요.' };
const ACCEPTED: Partial<ChangeRequest> = { status: 'ACCEPTED', answeredAt: ACCEPTED_AT, signDueAt: SIGN_DUE_AT };
const REJECTED: Partial<ChangeRequest> = { status: 'REJECTED', answeredAt: ACCEPTED_AT, rejectReasonCode: 'DATE', rejectMessage: '2월 28일에 한 번에 받고 싶어요.' };
/** 같은 변경 안의 앞 요청(다른 금액으로 보냈다가 거절됨) */
const earlier = (requestNo: number): ChangeRequest =>
  requestOf({ ...REJECTED, changeId: CHANGE_STORY_REQUEST_ID - requestNo, requestNo, after: [item('2-1', '2027-02-28', 40_000 + requestNo * 10_000), item('2-2', '2027-03-05', 60_000 - requestNo * 10_000), THIRD] });

type Start = { changes?: ChangeRequest[]; now?: string; signed?: boolean; unsigned?: boolean; live?: boolean; ended?: boolean; later?: ChangeGroup };
/** 7c-old: 거절된 요청 뒤 박도윤이 보낸 나누기를 수락해 일정이 바뀜 */
const SPLIT_LATER: ChangeGroup = {
  changeGroupId: 9201,
  status: 'ACCEPTED',
  reproposeUntil: null,
  requests: [requestOf({ changeId: 9201, changeGroupId: 9201, requesterRole: 'LENDER', after: TIGHT, message: undefined, status: 'APPLIED', createdAt: '2027-02-12T01:00:00Z', answeredAt: '2027-02-12T02:00:00Z', appliedAt: '2027-02-12T03:00:00Z' })],
};
const STARTS: Partial<Record<ChangeScenario, Start>> = {
  '7a-wait': { changes: [requestOf()], now: WAITING_AT },
  '7a-withdraw-late': { changes: [requestOf()], now: WAITING_AT },
  '7a-live-reject': { changes: [requestOf()], now: WAITING_AT, live: true },
  '7a-live-expired': { changes: [requestOf()], now: WAITING_AT, live: true },
  '7a-accepted': { changes: [requestOf(ACCEPTED)], now: ACCEPTED_AT, unsigned: true },
  '7a-sign': { changes: [requestOf(ACCEPTED)], now: LENDER_SIGNED_AT },
  '7a-theirs': { changes: [requestOf({ requesterRole: 'LENDER', message: '3월 5일에 나머지를 줘도 괜찮아요.' })], now: OPENED_AT },
  '7a-after-theirs': { changes: [requestOf({ ...REJECTED, ...POSTPONE, requesterRole: 'LENDER', after: [item('2', '2027-03-07', 100_000), THIRD], message: undefined, rejectMessage: null })], now: LENDER_SIGNED_AT },
  '7c': { changes: [requestOf(REJECTED)], now: LENDER_SIGNED_AT },
  '7c-noreason': { changes: [requestOf({ ...REJECTED, rejectReasonCode: null, rejectMessage: null })], now: LENDER_SIGNED_AT },
  '7c-postpone': { changes: [requestOf({ ...REJECTED, ...POSTPONE })], now: LENDER_SIGNED_AT },
  '7c-again': { changes: [earlier(1), requestOf({ ...REJECTED, requestNo: 2 })], now: LENDER_SIGNED_AT },
  '7c-late': { changes: [requestOf(REJECTED)], now: REPROPOSE_LATE_AT, ended: true },
  '7c-old': { changes: [requestOf(REJECTED)], now: REPROPOSE_LATE_AT, ended: true, later: SPLIT_LATER },
  '7a-applying': { changes: [requestOf(ACCEPTED)], now: BORROWER_SIGNED_AT },
  '7c-full': { changes: [earlier(1), earlier(2), requestOf({ ...REJECTED, requestNo: 3 })], now: LENDER_SIGNED_AT },
  '7b': { changes: [requestOf()] },
  '7b-postpone': { changes: [requestOf(POSTPONE)] },
  '7b-nomessage': { changes: [requestOf({ message: undefined })] },
  '7b-sign': { changes: [requestOf(ACCEPTED)], now: ACCEPTED_AT },
  '7b-signed': { changes: [requestOf(ACCEPTED)], now: LENDER_SIGNED_AT, signed: true },
  '7b-live-applied': { changes: [requestOf(ACCEPTED)], now: LENDER_SIGNED_AT, signed: true, live: true },
  '7b-expired': { changes: [requestOf({ status: 'EXPIRED', endReason: 'ANSWER_EXPIRED' })], now: LATE_AT },
  '7b-withdrawn': { changes: [requestOf({ status: 'WITHDRAWN', answeredAt: OPENED_AT })] },
  '7b-applied': { changes: [requestOf({ ...ACCEPTED, status: 'APPLIED', appliedAt: BORROWER_SIGNED_AT })], now: BORROWER_SIGNED_AT },
  '7b-live-withdrawn': { changes: [requestOf()], live: true },
};

/** 상황을 처음 모습으로 */
export function setChangeScenario(scenario: ChangeScenario, clock = Date.now()): void {
  const contractId = storyIdOf(scenario);
  const lender = contractId === CHANGE_ANSWER_CONTRACT_ID;
  const start: Start = STARTS[scenario] ?? (lender ? { changes: [requestOf()] } : {});
  stories[contractId] = { ...fresh(scenario, start.now ?? (lender ? OPENED_AT : REQUESTED_AT)), turnAt: start.live ? clock + LIVE_MS : 0 };
  const changes = (start.changes ?? []).map((change) => (lender ? { ...change, changeId: CHANGE_ANSWER_REQUEST_ID, changeGroupId: CHANGE_ANSWER_REQUEST_ID } : change));
  const last = changes.at(-1);
  const again = last?.status === 'REJECTED' && changes.length < 3;
  putMockChangeStory(contractId, changes, { unsigned: start.unsigned, reproposeUntil: again && !start.ended ? REPROPOSE_UNTIL : null, ended: start.ended, later: start.later });
  if (start.signed) setMockMySignature(contractId, { role: 'LENDER', signedAt: LENDER_SIGNED_AT });
}

/** 지금 상황. 그 약속을 아직 열지 않았으면 null */
export const changeScenarioOf = (scenario: ChangeScenario): ChangeScenario | null => {
  const contractId = storyIdOf(scenario);
  return hasMockChangeStory(contractId) ? stories[contractId].scenario : null;
};

/** 이야기를 지금 시계까지 옮긴다. 아직 열지 않았거나 다른 목업이 요청을 모두 지웠으면 지금 상황을 처음부터 둔다 */
function storyOf(contractId: StoryId, clock = Date.now()): Story {
  if (!hasMockChangeStory(contractId)) setChangeScenario(stories[contractId].scenario, clock);
  const story = stories[contractId];
  if (story.turnAt === 0 || clock < story.turnAt) return story;
  story.turnAt = 0;
  const change = lastMockChange(contractId);
  if (!change || (change.status !== 'PENDING' && change.status !== 'ACCEPTED')) return story;
  switch (story.scenario) {
    case '7a-live':
      answerMockChange(change.changeId, 'ACCEPTED', ACCEPTED_AT);
      signMockPeer(contractId);
      story.now = LENDER_SIGNED_AT;
      break;
    case '7a-live-reject':
      answerMockChange(change.changeId, 'REJECTED', ACCEPTED_AT, { code: 'DATE', reason: '2월 28일에 한 번에 받고 싶어요.', reproposeUntil: REPROPOSE_UNTIL });
      story.now = ACCEPTED_AT;
      break;
    case '7a-live-expired':
      answerMockChange(change.changeId, 'EXPIRED', LATE_AT);
      story.now = LATE_AT;
      break;
    case '7b-live-withdrawn':
      editMockChange(change.changeId, { status: 'WITHDRAWN', answeredAt: OPENED_AT });
      break;
    case '7b-live-applied':
      editMockChange(change.changeId, { status: 'APPLIED', appliedAt: BORROWER_SIGNED_AT });
      story.now = BORROWER_SIGNED_AT;
      break;
  }
  return story;
}

// ─── 읽기 ───────────────────────────────────────────────

/** 이야기 시각. 이 약속이 아니면 null */
export const changeStoryNow = (contractId: number): number | null => (isChangeStory(contractId) ? Date.parse(storyOf(contractId).now) : null);

/** 이야기의 오늘(한국 날짜). 이 약속이 아니면 null */
export const changeStoryToday = (contractId: number): string | null => {
  const now = changeStoryNow(contractId);
  return now === null ? null : kstDateOf(now);
};

/** 2회차를 이미 나눠 둔 상황 */
const isSplitBefore = (scenario: ChangeScenario): boolean => scenario === '7a-tight' || scenario === '7c-old';

/** 지금 차용증(두 사람이 서명한 마지막 판)의 서명 */
const signedOf = (contractId: StoryId) => {
  const first = appliedMockChanges(contractId).length === 0;
  return [
    { role: 'LENDER' as const, signedAt: first ? CONCLUDED_AT : LENDER_SIGNED_AT },
    { role: 'BORROWER' as const, signedAt: first ? CONCLUDED_AT : BORROWER_SIGNED_AT },
  ];
};

/** API-CTR-02. 열린 요청과 할 일은 withMockChanges 가 얹는다. 내가 보낸 요청이 수락되면 새 판과 상대 서명은 여기서 준다 */
export function changeStoryContract(contractId: number): ContractDetail | null {
  if (!isChangeStory(contractId)) return null;
  const { scenario } = storyOf(contractId);
  const change = lastMockChange(contractId);
  const applied = appliedMockChanges(contractId);
  const lender = contractId === CHANGE_ANSWER_CONTRACT_ID;
  const signOrder: PartyRole[] = ['LENDER', 'BORROWER'];
  /** 이미 한 번 나눈 일정 */
  const splitBefore = isSplitBefore(scenario);
  const newPaper = change?.status === 'ACCEPTED' && change.requesterRole === 'BORROWER' && !lender;
  const document = newPaper
    ? { version: mockPaperVersion(contractId), signOrder, signatures: isMockPeerUnsigned(contractId) ? [] : [{ role: 'LENDER' as const, signedAt: LENDER_SIGNED_AT }, ...(scenario === '7a-applying' ? [{ role: 'BORROWER' as const, signedAt: BORROWER_SIGNED_AT }] : [])] }
    : { version: applied.length + 1, signOrder, signatures: signedOf(contractId) };
  return {
    ...(lender ? baseContractAsLender : baseContract),
    contractId,
    contractNo: paperNo(applied.length + 1),
    myAction: 'WAIT_REPAYMENT',
    pendingChange: null,
    document,
    concludedAt: CONCLUDED_AT,
    changeLimits: { changesUsed: scenario === '7a-limit' ? 3 : applied.length + (splitBefore ? 1 : 0), changesMax: 3, requestsInCurrent: 0, requestsMax: 3, splitsUsed: applied.filter(({ type }) => type === 'SPLIT').length + (splitBefore ? 1 : 0), splitsMax: 3 },
  };
}

/** API-TR-03 */
export function changeStoryList(contractId: number): InstallmentList | null {
  if (!isChangeStory(contractId)) return null;
  const { scenario, paidMore } = storyOf(contractId);
  const open = appliedMockChanges(contractId).at(-1)?.after ?? (isSplitBefore(scenario) ? TIGHT : BEFORE);
  const installments = [item('1', '2027-01-31', 100_000), ...open].map(({ label, dueDate, amount }, index): Installment => {
    const paid = index === 0 || (paidMore && label === '3');
    return {
      installmentId: 9110 + (contractId === CHANGE_ANSWER_CONTRACT_ID ? 10 : 0) + index,
      label,
      dueDate,
      amount,
      status: paid ? 'PAID' : 'SCHEDULED',
      overdueDays: 0,
      paidAt: paid ? PAID_AT : null,
      payable: false,
      receiptDocumentId: null,
    };
  });
  const paid = installments.filter(({ status }) => status === 'PAID').reduce((sum, { amount }) => sum + amount, 0);
  const waiting = scenario === '7a-repaying' ? { ...confirmingRepayment, contractId, installmentId: installments[1].installmentId, amount: installments[1].amount } : null;
  return { principal: 300_000, paid, remaining: 300_000 - paid, installments, pendingRepayment: waiting, disbursedAt: CONCLUDED_AT };
}

/** 처음 차용증(API-DOC-02). 수락한 뒤의 새 차용증은 change.ts withMockChangeDocuments 가 얹고, 서명 기록은 지금 차용증 것이다 */
export function changeStoryDocuments(contractId: number): DocumentList | undefined {
  if (!isChangeStory(contractId)) return undefined;
  storyOf(contractId);
  return {
    items: [
      {
        documentId: 9180 + (contractId === CHANGE_ANSWER_CONTRACT_ID ? 1 : 0),
        docNo: FIRST_NO,
        verifyCode: 'BR-2026-MOCK-0042',
        signedAt: CONCLUDED_AT,
        kind: 'SIGNED',
        version: 1,
        changeId: null,
        changeType: null,
        superseded: false,
        installmentLabel: null,
        status: 'READY',
        createdAt: CONCLUDED_AT,
      },
    ],
    signatureRecord: {
      contractNo: paperNo(appliedMockChanges(contractId).length + 1),
      signatures: signedOf(contractId).map((one) => ({ ...one, name: mockMyParty(one.role).name })),
    },
  };
}

// ─── 보내기와 답 ────────────────────────────────────────

const timeout = () => apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);

/** 게이트웨이의 503. 저장됐는지 모른다 */
const bounced = (): never => fail('UPSTREAM_UNAVAILABLE', '잠시 뒤 다시 시도해 주세요.', 503);

function fail(code: string, message: string, status = 409, details?: Record<string, unknown>): never {
  const error = apiError(code, message, status);
  if (details) error.details = details;
  throw error;
}

/** 그 상황에서 처음 한 번만 참 */
function once(story: Story, ...scenarios: ChangeScenario[]): boolean {
  if (story.happened || !scenarios.includes(story.scenario)) return false;
  story.happened = true;
  return true;
}

/** API-CTR-29 */
export function mockStorySend(contractId: StoryId, body: CreateChangeRequest): { change: ChangeRequest; limits: ChangeLimits } {
  const story = storyOf(contractId);
  if (once(story, '7a-lost-none')) throw timeout();
  if (once(story, '7a-fail')) fail('TOKEN_REFRESH_FAILED', '지금은 보낼 수 없어요.', 0);
  if (once(story, '7a-stale')) story.paidMore = true;
  // 다른 기기에서 먼저 보낸 요청
  if (once(story, '7a-open')) putMockChangeStory(contractId, [requestOf()]);
  const detail = withMockChanges(changeStoryContract(contractId) as ContractDetail);
  const list = changeStoryList(contractId) as InstallmentList;
  const saved = mockCreateChange({ detail, list }, body, story.now, kstDateOf(Date.parse(story.now)));
  if (story.scenario === '7a-live') story.turnAt = Date.now() + LIVE_MS;
  if (once(story, '7a-lost')) throw timeout();
  if (once(story, '7a-lost-503')) bounced();
  return saved;
}

/** 이 요청이 있는 이야기 약속. 아니면 null */
export function changeStoryOfRequest(changeId: number): StoryId | null {
  return ([CHANGE_SEND_CONTRACT_ID, CHANGE_ANSWER_CONTRACT_ID] as const).find((id) => lastMockChange(id)?.changeId === changeId) ?? null;
}

/** API-CTR-30 */
export function mockStoryWithdraw(contractId: StoryId, changeId: number): ChangeRequest {
  const story = storyOf(contractId);
  if (once(story, '7a-withdraw-late')) {
    answerMockChange(changeId, 'ACCEPTED', ACCEPTED_AT);
    story.now = LENDER_SIGNED_AT;
  }
  return mockWithdrawChange(changeId, story.now);
}

/** 답할 수 있는 요청인지. 아니면 INVALID_STATE(답 기한이 지났으면 CHANGE_EXPIRED) */
function standing(contractId: StoryId): ChangeRequest {
  const change = lastMockChange(contractId) as ChangeRequest;
  if (change.status === 'EXPIRED' && change.endReason === 'ANSWER_EXPIRED') fail('CHANGE_EXPIRED', '답 기한이 지났어요.');
  if (change.status !== 'PENDING') fail('INVALID_STATE', '이미 끝났거나 바뀐 요청이에요.');
  return change;
}

/** 저장한다. 7b-lost 면 응답만 끊긴다 */
function answered(story: Story, changeId: number, patch: Partial<ChangeRequest>): ChangeRequest {
  const change = editMockChange(changeId, patch) as ChangeRequest;
  if (once(story, '7b-lost')) throw timeout();
  return change;
}

/** API-CTR-31 */
export function mockStoryAccept(contractId: StoryId): AcceptChangeResponse {
  const story = storyOf(contractId);
  if (once(story, '7b-lost-none')) throw timeout();
  if (once(story, '7b-503')) bounced();
  const { changeId } = standing(contractId);
  if (once(story, '7b-a5')) {
    story.now = LATE_AT;
    editMockChange(changeId, { status: 'EXPIRED', endReason: 'ANSWER_EXPIRED' });
    fail('CHANGE_EXPIRED', '답 기한이 지났어요.');
  }
  if (story.scenario === '7b-repaying') fail('REPAYMENT_IN_PROGRESS', '결과를 기다리는 갚기가 있어요.', 409, { transferId: 'tr-mock-9101' });
  if (once(story, '7b-balance')) {
    editMockChange(changeId, { status: 'EXPIRED', endReason: 'SCHEDULE_CHANGED' });
    fail('SCHEDULE_CHANGED', '그사이 남은 돈이 바뀌었어요.');
  }
  story.now = ACCEPTED_AT;
  return { change: answered(story, changeId, ACCEPTED), newDocument: { contractNo: paperNo(mockPaperVersion(contractId)), version: mockPaperVersion(contractId), signOrder: ['LENDER', 'BORROWER'] } };
}

/** API-CTR-32 */
export function mockStoryReject(contractId: StoryId, body: RejectChangeRequest): ChangeRequest {
  const story = storyOf(contractId);
  if (once(story, '7b-lost-none')) throw timeout();
  if (once(story, '7b-503')) bounced();
  const { changeId } = standing(contractId);
  answerMockChange(changeId, 'REJECTED', story.now, { code: body.reasonCode ?? null, reason: body.message, reproposeUntil: REPROPOSE_UNTIL });
  return answered(story, changeId, {});
}

// ─── 새 차용증 원문과 서명 ──────────────────────────────

const parts = (date: string) => date.split('-').map(Number);
const dayWords = (date: string) => `${parts(date)[0]}년 ${parts(date)[1]}월 ${parts(date)[2]}일`;
const dayDots = (date: string) => `${parts(date).join('. ')}.`;
const won = (amount: number) => `${withComma(amount)}원`;

/** 원문 글. 피그마 7a s4b 의 종이 글이고 실제 글은 서버 몫이다. 계약일은 날짜 대신 「두 사람 서명이 모두 끝난 날」(7m 목업과 같음) */
function paperContent(change: ChangeRequest, version: number): OriginalContent {
  const at = (iso: string | null | undefined) => {
    const time = new Date(Date.parse(iso ?? change.createdAt) + 9 * 3_600_000).toISOString();
    return `${dayWords(time.slice(0, 10))} ${time.slice(11, 16)}`;
  };
  const [doyun, harin] = [mockMyParty('LENDER'), mockMyParty('BORROWER')];
  const kept = change.before.filter((old) => change.after.some((next) => next.label === old.label && next.dueDate === old.dueDate));
  const rows = swapGroups(change).flatMap(({ target, rows: next }) =>
    next.map((row, index) => {
      const moved = next.length === 1 && row.dueDate !== target.dueDate;
      return {
        label: row.label,
        before: index > 0 ? null : moved ? dayDots(target.dueDate) : `${target.label}회차 ${won(target.amount)}`,
        after: moved ? dayDots(row.dueDate) : won(row.amount),
      };
    }),
  );
  return {
    parties: [
      { role: 'LENDER', name: doyun.name, birthDate: doyun.birthDate, phoneMasked: doyun.phoneMasked, identityVerified: true },
      { role: 'BORROWER', name: harin.name, birthDate: harin.birthDate, phoneMasked: harin.phoneMasked, identityVerified: true },
    ],
    replaces: `이 차용증은 2026년 11월 19일 두 사람이 서명한 차용증 ${paperNo(version - 1)}를 대체하며, 이전 차용증은 이 차용증 서명일부터 효력이 없다.`,
    preamble: ORIGINAL_PREAMBLE,
    articles: [
      { no: 1, title: '차용일과 지급', body: '차용일은 2026년 11월 19일로 하며, 채권자는 채무자에게 위 금액을 이체하여 지급한다. 이체가 확인된 때 대여가 실행된 것으로 본다.' },
      { no: 2, title: '변제 방법', body: `채무자는 남은 돈 200,000원을 다음과 같이 ${change.after.length}회에 나누어 채권자에게 변제한다.` },
      ...ORIGINAL_COMMON_ARTICLES,
      {
        no: 5,
        title: '체결 방식',
        body: `이 계약은 ${harin.name}의 변경 요청(${at(change.createdAt)})과 ${doyun.name}의 수락(${at(change.answeredAt)})을 거쳐 각자의 기기에서 본인인증 후 전자서명하는 방식으로 체결한다.`,
      },
      { no: 6, title: '지금까지 거래', body: '채무자는 2026년 11월 19일 300,000원을 빌렸다. 1회차 100,000원은 2027년 1월 31일에 갚았고 남은 돈은 200,000원이다.' },
      { no: 7, title: '바뀐 내용', body: '' },
    ],
    changes: { article: 7, rows, note: kept.map((one) => `${one.label}회차 ${dayWords(one.dueDate)} ${won(one.amount)}은 그대로다.`).join(' ') || null },
    notes: [...ORIGINAL_NOTES],
    contractDateLine: '계약일 두 사람 서명이 모두 끝난 날',
  };
}

/** 원문이 있는 판인지. 수락한 동안의 새 판만 준다 */
function paperChange(contractId: StoryId, version: number): ChangeRequest {
  storyOf(contractId);
  const change = lastMockChange(contractId);
  if (change?.status !== 'ACCEPTED' || version !== mockPaperVersion(contractId)) throw apiError('VERSION_NOT_FOUND', '원문이 없어요.', 404);
  return change;
}

const termsOf = (change: ChangeRequest) => ({ amount: 300_000, installments: change.after });

/** 새 차용증 원문 「PDF」 바이트. 진짜 PDF 가 아니라 글을 이은 것(original.ts 와 같은 방식). 도우미가 보낸 요청(helperPaper.ts)도 쓴다 */
export function changePaperBytes(change: ChangeRequest, version: number): Uint8Array {
  return utf8Bytes(`%PDF-1.7 baroborrow mock change paper\n${JSON.stringify({ contractNo: paperNo(version), terms: termsOf(change), content: paperContent(change, version) })}\n%%EOF`);
}

export const mockStoryPaperBytes = (contractId: StoryId, version: number): Uint8Array => changePaperBytes(paperChange(contractId, version), version);

/** API-DOC-01 type=ORIGINAL&version=n */
export const mockStoryPaper = (contractId: StoryId, version: number, flags: DevFlags, clock = Date.now()): OriginalDocument =>
  changePaperOf(contractId, version, paperChange(contractId, version), flags, clock);

/** 원문 응답. 원문 스위치(만드는 중, 지문 다름)는 처음 차용증과 같다 */
export function changePaperOf(contractId: number, version: number, change: ChangeRequest, flags: DevFlags, clock = Date.now()): OriginalDocument {
  const ready = !flags.originalGenerating;
  const hash = ready ? sha256Hex(changePaperBytes(change, version)) : null;
  return {
    documentId: 9182,
    contractNo: paperNo(version),
    docHash: hash && flags.originalHashMismatch ? sha256Hex(utf8Bytes(`${hash}:other`)) : hash,
    url: ready ? `https://example.invalid/mock-original/${contractId}-${version}.pdf` : null,
    urlExpiresAt: ready ? new Date(clock + URL_TTL_MS).toISOString() : null,
    status: ready ? 'READY' : 'GENERATING',
    downloadable: false,
    terms: termsOf(change),
    content: paperContent(change, version),
  };
}

/** API-CTR-22 새 차용증 서명(세 칸만). 빌려준 사람이 먼저 서명하고, 빌린 사람까지 서명하면 바로 새 일정이다. 서명 스위치는 처음 차용증(fixtures/sign.ts)과 같은 뜻 */
export function mockStorySign(contractId: StoryId, body: { version: number; docHash: string; identityVerificationId: string }, flags: DevFlags): SignResult {
  if (flags.signRequestLost) throw timeout();
  if (flags.signUnavailable) fail('UPSTREAM_UNAVAILABLE', '지금 서명을 저장하지 못했어요. 잠시 뒤 다시 보내 주세요.', 503);
  const story = storyOf(contractId);
  const change = lastMockChange(contractId);
  const lender = contractId === CHANGE_ANSWER_CONTRACT_ID;
  if (lender ? hasMockMySignature(contractId) : change?.status === 'APPLIED') fail('ALREADY_SIGNED', '이미 서명했어요.');
  if (change?.status !== 'ACCEPTED' || isMockPeerUnsigned(contractId)) fail('INVALID_STATE', '지금은 서명할 수 없어요.');
  if (flags.signHashMismatch || body.docHash !== sha256Hex(mockStoryPaperBytes(contractId, body.version))) fail('HASH_MISMATCH', '원문이 바뀌었어요. 원문을 다시 열어 주세요.');
  if (flags.signIdentityMismatch || !body.identityVerificationId || usedIdentityIds.has(body.identityVerificationId)) fail('IDENTITY_MISMATCH', '본인 확인이 안 됐어요.', 403);
  usedIdentityIds.add(body.identityVerificationId);
  if (lender) {
    setMockMySignature(contractId, { role: 'LENDER', signedAt: LENDER_SIGNED_AT });
    story.now = LENDER_SIGNED_AT;
  } else {
    editMockChange((change as ChangeRequest).changeId, { status: 'APPLIED', appliedAt: BORROWER_SIGNED_AT });
    story.now = BORROWER_SIGNED_AT;
  }
  if (flags.signReplyLost) throw timeout();
  const mine = lender ? [] : [{ role: 'BORROWER' as const, signedAt: BORROWER_SIGNED_AT }];
  return { status: 'REPAYING', contractNo: paperNo(mockPaperVersion(contractId)), signatures: [{ role: 'LENDER', signedAt: LENDER_SIGNED_AT }, ...mine], disburseDueAt: null };
}
