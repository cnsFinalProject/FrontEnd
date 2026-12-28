// 7m 묶음 조정 요청 받기 목업, 주인 탁유진(18번). 피그마 「1208 프론트」 1258:13851 의 정유나 자리가 목업 로그인 사용자 박도윤이다.
// 약속 1081: 박도윤이 이하린에게 12만원을 빌려줌(3회, 1회차 4만원은 1월 9일에 받음). 하린님이 3월 9일 4만원을 둘로 나누자고 했다.
// 요청은 fixtures/change.ts 에 두어 상세, 이력, 문서 목록에 다른 요청과 같은 길로 얹힌다. 여기는 이야기 값과 답(수락, 거절, 수락 취소, 서명)만 맡는다.
// 시각은 이야기 시각이다: 2월 11일 09:10 에 열고, 수락하면 09:30(서명 기한 2월 12일 09:30)이 된다. 실제 시계는 live 상황에서만 쓴다.
// 다른 분의 약속은 목업에도 만들지 않는다(서버가 빌려준 사람에게 주지 않는 값이라).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { kstDateOf } from '../../../domain/dates.ts';
import { withComma } from '../../../domain/money.ts';
import { swapGroups } from '../../../domain/helperBundle.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  AcceptChangeResponse,
  ChangeRequest,
  ContractDetail,
  DocumentList,
  Installment,
  InstallmentList,
  OriginalContent,
  OriginalDocument,
  RejectChangeRequest,
  ScheduleItem,
  SignResult,
} from '../../../types/index.ts';
import { editMockChange, hasMockMySignature, lastMockChange, putMockChange, setMockMySignature } from './change.ts';
import { baseContractAsLender, harinAsPeer } from './contract.ts';
import { mockMyParty, ORIGINAL_COMMON_ARTICLES, ORIGINAL_NOTES, ORIGINAL_PREAMBLE, utf8Bytes } from './original.ts';

export const RECEIVED_CONTRACT_ID = 1081;
/** 주소 requestId. 다른 목업 요청(6101~)과 겹치지 않는다 */
export const RECEIVED_CHANGE_ID = 8101;
const BATCH_ID = 6801;

const FIRST_NO = 'L-20261205-0017';
const SECOND_NO = `${FIRST_NO}-2`;
const PAPER_VERSION = 2;
const CONCLUDED_AT = '2026-12-05T05:00:00Z';
const PAID_AT = '2027-01-09T03:20:00Z';
/** 요청 2월 10일 20:14, 답 기한 2월 11일 20:14(한국 시간) */
const REQUESTED_AT = '2027-02-10T11:14:00Z';
const EXPIRES_AT = '2027-02-11T11:14:00Z';
/** 화면을 연 때 09:10, 수락한 때 09:30, 답 기한이 지난 뒤 21:00 */
const OPENED_AT = '2027-02-11T00:10:00Z';
const ACCEPTED_AT = '2027-02-11T00:30:00Z';
const LATE_AT = '2027-02-11T12:00:00Z';
const SIGN_DUE_AT = '2027-02-12T00:30:00Z';
/** live 상황: 화면을 연 뒤 이만큼 지나면 서버 상태가 바뀐다 */
const LIVE_MS = 8_000;
const URL_TTL_MS = 5 * 60_000;

/**
 * 개발 모드 ?devState= 값.
 * 7m s1, 7m-three 셋으로 나누기, 7m-postpone 날짜 미루기, 7m-nomessage 보낸 말 없음, 7m-sign s4, 7m-signed 서명함, 7m-late 서명함인데 답 기한이 지남(a4),
 * 7m-expired a5, 7m-ended a8, 7m-applied 새 일정 토스트, 7m-a5~a7 수락하면 막힘, 7m-sign-a6, 7m-sign-a7 서명하면 막힘,
 * 7m-lost 답은 저장되고 응답만 못 받음, 7m-lost-none 첫 답이 서버에 닿지 않음, 7m-live-ended, 7m-live-applied 보는 동안 바뀜
 */
export const RECEIVED_SCENARIOS = [
  '7m', '7m-three', '7m-postpone', '7m-nomessage', '7m-sign', '7m-signed', '7m-late', '7m-expired', '7m-ended', '7m-applied',
  '7m-a5', '7m-a6', '7m-a7', '7m-sign-a6', '7m-sign-a7', '7m-lost', '7m-lost-none', '7m-live-ended', '7m-live-applied',
] as const;
export type ReceivedScenario = (typeof RECEIVED_SCENARIOS)[number];

export const isReceivedScenario = (value: string): value is ReceivedScenario => (RECEIVED_SCENARIOS as readonly string[]).includes(value);

const story = {
  scenario: '7m' as ReceivedScenario,
  now: OPENED_AT,
  /** live 상황에서 상태가 바뀔 때(실제 시계). 0 이면 없음 */
  turnAt: 0,
  /** 7m-lost-none: 첫 답은 이미 사라졌음 */
  lostOnce: false,
};
/** 서명에 쓴 포트원 인증 번호. 한 건은 서명 한 번에만 쓴다(API-CTR-22) */
const usedIdentityIds = new Set<string>();

// ─── 일정 ───────────────────────────────────────────────

const item = (label: string, dueDate: string, amount: number): ScheduleItem => ({ label, dueDate, amount });
const FIRST = item('1', '2027-01-09', 40_000);
const SECOND = item('2', '2027-03-09', 40_000);
const THIRD = item('3', '2027-05-09', 40_000);
const BEFORE = [SECOND, THIRD];

function afterOf(scenario: ReceivedScenario): ScheduleItem[] {
  if (scenario === '7m-three') return [item('2-1', '2027-03-09', 20_000), item('2-2', '2027-03-20', 10_000), item('2-3', '2027-04-06', 10_000), THIRD];
  if (scenario === '7m-postpone') return [item('2', '2027-04-06', 40_000), THIRD];
  return [item('2-1', '2027-03-09', 22_000), item('2-2', '2027-04-06', 18_000), THIRD];
}

const messageFor = (scenario: ReceivedScenario): string | undefined => {
  if (scenario === '7m-nomessage') return undefined;
  if (scenario === '7m-postpone') return '3월 9일에 보내기가 어려워요. 4월 6일에 모두 보낼게요. 이해해 주셔서 고마워요.';
  if (scenario === '7m-three') return '3월 9일에 2만원 먼저 보내고, 3월 20일과 4월 6일에 1만원씩 보낼게요. 이해해 주셔서 고마워요.';
  return '3월 9일에 2만 2천원 먼저 보내고, 나머지는 4월 6일에 보낼게요. 이해해 주셔서 고마워요.';
};

// ─── 상황 ───────────────────────────────────────────────

const ACCEPTED_PATCH = { status: 'ACCEPTED', answeredAt: ACCEPTED_AT, signDueAt: SIGN_DUE_AT } as const;
const STARTS: Partial<Record<ReceivedScenario, { patch: Partial<ChangeRequest>; now: string; signed?: boolean }>> = {
  '7m-sign': { patch: ACCEPTED_PATCH, now: ACCEPTED_AT },
  '7m-sign-a6': { patch: ACCEPTED_PATCH, now: ACCEPTED_AT },
  '7m-sign-a7': { patch: ACCEPTED_PATCH, now: ACCEPTED_AT },
  '7m-signed': { patch: ACCEPTED_PATCH, now: ACCEPTED_AT, signed: true },
  '7m-live-applied': { patch: ACCEPTED_PATCH, now: ACCEPTED_AT, signed: true },
  '7m-late': { patch: ACCEPTED_PATCH, now: LATE_AT, signed: true },
  '7m-expired': { patch: { status: 'EXPIRED', endReason: 'ANSWER_EXPIRED' }, now: LATE_AT },
  '7m-ended': { patch: { status: 'WITHDRAWN' }, now: ACCEPTED_AT },
  '7m-applied': { patch: { ...ACCEPTED_PATCH, status: 'APPLIED', appliedAt: LATE_AT }, now: LATE_AT },
};

const signMine = () => setMockMySignature(RECEIVED_CONTRACT_ID, { role: 'LENDER', signedAt: ACCEPTED_AT });

/** 상황을 처음 모습으로 */
export function setReceivedScenario(scenario: ReceivedScenario, clock = Date.now()): void {
  const start = STARTS[scenario];
  const after = afterOf(scenario);
  Object.assign(story, { scenario, now: start?.now ?? OPENED_AT, turnAt: scenario.startsWith('7m-live') ? clock + LIVE_MS : 0, lostOnce: false });
  putMockChange(RECEIVED_CONTRACT_ID, {
    changeId: RECEIVED_CHANGE_ID,
    changeGroupId: RECEIVED_CHANGE_ID,
    requestNo: 1,
    type: after.length > BEFORE.length ? 'SPLIT' : 'POSTPONE',
    requesterRole: 'BORROWER',
    before: BEFORE,
    after,
    message: messageFor(scenario),
    status: 'PENDING',
    expiresAt: EXPIRES_AT,
    source: 'AI',
    createdAt: REQUESTED_AT,
    batchId: BATCH_ID,
    signDueAt: null,
    ...start?.patch,
  });
  if (start?.signed) signMine();
}

/** 지금 상황. 아직 한 번도 열지 않았으면 null */
export const receivedScenario = (): ReceivedScenario | null => (lastMockChange(RECEIVED_CONTRACT_ID) ? story.scenario : null);

/** 이 약속의 요청. 아직 없거나 다른 목업이 요청을 모두 지웠으면 지금 상황을 처음부터 다시 둔다 */
function currentChange(clock = Date.now()): ChangeRequest {
  if (!lastMockChange(RECEIVED_CONTRACT_ID)) setReceivedScenario(story.scenario, clock);
  if (story.turnAt > 0 && clock >= story.turnAt) {
    story.turnAt = 0;
    if (story.scenario === '7m-live-applied') editMockChange(RECEIVED_CHANGE_ID, { status: 'APPLIED', appliedAt: LATE_AT });
    else end({ status: 'WITHDRAWN' });
  }
  return lastMockChange(RECEIVED_CONTRACT_ID) as ChangeRequest;
}

/** 요청이 끝남: 내가 한 서명도 함께 거둬진다 */
function end(patch: Partial<ChangeRequest>): void {
  editMockChange(RECEIVED_CHANGE_ID, patch);
  setMockMySignature(RECEIVED_CONTRACT_ID, null);
}

// ─── 읽기 ───────────────────────────────────────────────

/** 이야기 시각. 이 약속이 아니면 null */
export const receivedStoryNow = (contractId: number): number | null => (contractId === RECEIVED_CONTRACT_ID ? Date.parse(story.now) : null);

/** 이야기의 오늘(한국 날짜). 이 약속이 아니면 null */
export const receivedStoryToday = (contractId: number): string | null => (contractId === RECEIVED_CONTRACT_ID ? kstDateOf(Date.parse(story.now)) : null);

export function receivedStoryContract(contractId: number, clock = Date.now()): ContractDetail | null {
  if (contractId !== RECEIVED_CONTRACT_ID) return null;
  const change = currentChange(clock);
  const applied = change.status === 'APPLIED';
  const signedAt = applied ? LATE_AT : CONCLUDED_AT;
  return {
    ...baseContractAsLender,
    contractId,
    contractNo: applied ? SECOND_NO : FIRST_NO,
    myAction: 'WAIT_REPAYMENT',
    peer: harinAsPeer,
    pendingChange: null,
    document: {
      version: applied ? PAPER_VERSION : 1,
      signatures: [
        { role: 'LENDER', signedAt: applied ? ACCEPTED_AT : signedAt },
        { role: 'BORROWER', signedAt },
      ],
      signOrder: ['LENDER', 'BORROWER'],
    },
    concludedAt: CONCLUDED_AT,
    changeLimits: { changesUsed: applied ? 1 : 0, changesMax: 3, requestsInCurrent: 1, requestsMax: 3, splitsUsed: applied && change.type === 'SPLIT' ? 1 : 0, splitsMax: 3 },
  };
}

export function receivedStoryList(contractId: number): InstallmentList | null {
  if (contractId !== RECEIVED_CONTRACT_ID) return null;
  const change = currentChange();
  const row = ({ label, dueDate, amount }: ScheduleItem, index: number): Installment => ({
    installmentId: 8110 + index,
    label,
    dueDate,
    amount,
    status: index === 0 ? 'PAID' : 'SCHEDULED',
    overdueDays: 0,
    paidAt: index === 0 ? PAID_AT : null,
    payable: false,
    receiptDocumentId: null,
  });
  const open = change.status === 'APPLIED' ? change.after : BEFORE;
  return { principal: 120_000, paid: 40_000, remaining: 80_000, installments: [FIRST, ...open].map(row), pendingRepayment: null, disbursedAt: CONCLUDED_AT };
}

/** 차용증 한 판의 조건(F4n). 1판은 처음 일정, 2판은 요청대로 바꾼 일정. 이 약속이 아니면 null */
export function receivedStoryTerms(contractId: number, version: number): ScheduleItem[] | null {
  if (contractId !== RECEIVED_CONTRACT_ID) return null;
  return [FIRST, ...(version === PAPER_VERSION ? currentChange().after : BEFORE)];
}

/** 처음 차용증. 수락한 뒤의 새 차용증은 change.ts withMockChangeDocuments 가 얹는다 */
export function receivedStoryDocuments(contractId: number): DocumentList | undefined {
  if (contractId !== RECEIVED_CONTRACT_ID) return undefined;
  currentChange();
  return {
    items: [
      {
        documentId: 8181,
        docNo: FIRST_NO,
        verifyCode: 'BR-2026-MOCK-0017',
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
      contractNo: FIRST_NO,
      signatures: [
        { role: 'LENDER', name: mockMyParty('LENDER').name, signedAt: CONCLUDED_AT },
        { role: 'BORROWER', name: harinAsPeer.name, signedAt: CONCLUDED_AT },
      ],
    },
  };
}

// ─── 답 ─────────────────────────────────────────────────

const timeout = () => apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);

function fail(code: string, message: string, details?: Record<string, unknown>): never {
  const error = apiError(code, message, 409);
  if (details) error.details = details;
  throw error;
}

/** 이 요청이 아직 서 있어야 하는 상태인지. 아니면 INVALID_STATE(답 기한이 지났으면 CHANGE_EXPIRED) */
function standing(changeId: number, status: 'PENDING' | 'ACCEPTED'): ChangeRequest {
  const change = currentChange();
  if (changeId !== RECEIVED_CHANGE_ID) throw apiError('CHANGE_NOT_FOUND', '변경 요청을 찾을 수 없어요.', 404);
  if (change.status === 'EXPIRED' && change.endReason === 'ANSWER_EXPIRED') fail('CHANGE_EXPIRED', '답 기한이 지났어요.');
  if (change.status !== status) fail('INVALID_STATE', '이미 끝났거나 바뀐 요청이에요.');
  return change;
}

/** 7m-lost-none: 첫 요청은 서버에 닿지 않는다 */
function loseOnce(): void {
  if (story.scenario !== '7m-lost-none' || story.lostOnce) return;
  story.lostOnce = true;
  throw timeout();
}

/** 7m-lost: 서버는 저장했고 응답만 끊긴다 */
function answered(patch: Partial<ChangeRequest>): ChangeRequest {
  const change = editMockChange(RECEIVED_CHANGE_ID, patch) as ChangeRequest;
  if (story.scenario === '7m-lost') throw timeout();
  return change;
}

function blockRepaying(scenario: ReceivedScenario): void {
  if (story.scenario === scenario) fail('REPAYMENT_IN_PROGRESS', '결과를 기다리는 갚기가 있어요.', { transferId: 'tr-mock-8101' });
}

function blockBalance(scenario: ReceivedScenario): void {
  if (story.scenario !== scenario) return;
  end({ status: 'EXPIRED', endReason: 'SCHEDULE_CHANGED' });
  fail('SCHEDULE_CHANGED', '그사이 남은 돈이 바뀌었어요.');
}

/** API-CTR-31. 다시 수락해도 새 차용증 번호는 같다 */
export function mockAcceptChange(changeId: number): AcceptChangeResponse {
  loseOnce();
  standing(changeId, 'PENDING');
  if (story.scenario === '7m-a5') {
    story.now = LATE_AT;
    end({ status: 'EXPIRED', endReason: 'ANSWER_EXPIRED' });
    fail('CHANGE_EXPIRED', '답 기한이 지났어요.');
  }
  blockRepaying('7m-a6');
  blockBalance('7m-a7');
  story.now = ACCEPTED_AT;
  return { change: answered(ACCEPTED_PATCH), newDocument: { contractNo: SECOND_NO, version: PAPER_VERSION, signOrder: ['LENDER', 'BORROWER'] } };
}

/** API-CTR-32. 갚기 결과를 기다리는 중(7m-a6)에도 거절은 된다 */
export function mockRejectChange(changeId: number, body: RejectChangeRequest): ChangeRequest {
  loseOnce();
  standing(changeId, 'PENDING');
  return answered({ status: 'REJECTED', answeredAt: story.now, rejectReasonCode: body.reasonCode ?? null, rejectMessage: body.message ?? null });
}

/** API-CTR-36 수락 취소. 내 서명도 거둔다. 답 기한은 늘지 않아, 이미 지났으면 바로 끝난다 */
export function mockCancelAcceptChange(changeId: number): ChangeRequest {
  loseOnce();
  const change = standing(changeId, 'ACCEPTED');
  setMockMySignature(RECEIVED_CONTRACT_ID, null);
  const late = Date.parse(change.expiresAt) <= Date.parse(story.now);
  return answered({ signDueAt: null, ...(late ? { status: 'EXPIRED', endReason: 'ANSWER_EXPIRED' } : { status: 'PENDING', answeredAt: null }) });
}

// ─── 새 차용증 원문과 서명 ──────────────────────────────

const fullDate = (date: string) => date.split('-').map(Number);
const dayWords = (date: string) => ((d) => `${d[0]}년 ${d[1]}월 ${d[2]}일`)(fullDate(date));
const dayDots = (date: string) => `${fullDate(date).join('. ')}.`;
const won = (amount: number) => `${withComma(amount)}원`;

/** 원문 글. 피그마 F7m s4b 의 종이 글이고 실제 글은 서버 몫이다. 다른 점: 계약일은 날짜 대신 「두 사람 서명이 모두 끝난 날」 */
function paperContent(change: ChangeRequest): OriginalContent {
  const [me, harin] = [mockMyParty('LENDER'), mockMyParty('BORROWER')];
  const kept = BEFORE.filter((old) => change.after.some((next) => next.label === old.label && next.dueDate === old.dueDate));
  return {
    parties: [
      { role: 'LENDER', name: me.name, birthDate: me.birthDate, phoneMasked: me.phoneMasked, identityVerified: true },
      { role: 'BORROWER', name: harin.name, birthDate: harin.birthDate, phoneMasked: harin.phoneMasked, identityVerified: true },
    ],
    replaces: `이 차용증은 2026년 12월 5일 두 사람이 서명한 차용증 ${FIRST_NO}을 대체하며, 이전 차용증은 이 차용증 서명일부터 효력이 없다.`,
    preamble: ORIGINAL_PREAMBLE,
    articles: [
      { no: 1, title: '차용일과 지급', body: '차용일은 2026년 12월 5일로 하며, 채권자는 채무자에게 위 금액을 이체하여 지급한다. 이체가 확인된 때 대여가 실행된 것으로 본다.' },
      { no: 2, title: '변제 방법', body: `채무자는 남은 돈 80,000원을 다음과 같이 ${change.after.length}회에 나누어 채권자에게 변제한다.` },
      ...ORIGINAL_COMMON_ARTICLES,
      {
        no: 5,
        title: '체결 방식',
        body: `이 계약은 ${harin.name}의 변경 요청(2027년 2월 10일 20:14)과 ${me.name}의 수락(2027년 2월 11일 09:30)을 거쳐 각자의 기기에서 본인인증 후 전자서명하는 방식으로 체결한다.`,
      },
      { no: 6, title: '지금까지 거래', body: '채무자는 2026년 12월 5일 120,000원을 빌렸다. 1회차 40,000원은 2027년 1월 9일에 갚았고 남은 돈은 80,000원이다.' },
      { no: 7, title: '바뀐 내용', body: '' },
    ],
    changes: {
      article: 7,
      rows: swapGroups(change).flatMap(({ target, rows }) =>
        rows.map((row, index) => {
          const moved = rows.length === 1 && row.dueDate !== target.dueDate;
          return {
            label: row.label,
            before: index > 0 ? null : moved ? dayDots(target.dueDate) : `${target.label}회차 ${won(target.amount)}`,
            after: moved ? dayDots(row.dueDate) : won(row.amount),
          };
        }),
      ),
      note: kept.map((one) => `${one.label}회차 ${dayWords(one.dueDate)} ${won(one.amount)}은 그대로다.`).join(' ') || null,
    },
    notes: [...ORIGINAL_NOTES],
    contractDateLine: '계약일 두 사람 서명이 모두 끝난 날',
  };
}

/** 원문이 있는 판인지. 수락한 동안의 새 판만 준다 */
function paperChange(contractId: number, version: number): ChangeRequest {
  const change = contractId === RECEIVED_CONTRACT_ID ? currentChange() : null;
  if (change?.status !== 'ACCEPTED' || version !== PAPER_VERSION) throw apiError('VERSION_NOT_FOUND', '원문이 없어요.', 404);
  return change;
}

const termsOf = (change: ChangeRequest) => ({ amount: 120_000, installments: change.after });

/** 새 차용증 원문 「PDF」 바이트. 진짜 PDF 가 아니라 글을 이은 것(original.ts 와 같은 방식) */
export function mockChangePaperBytes(contractId: number, version: number): Uint8Array {
  const change = paperChange(contractId, version);
  return utf8Bytes(`%PDF-1.7 baroborrow mock change paper\n${JSON.stringify({ contractNo: SECOND_NO, terms: termsOf(change), content: paperContent(change) })}\n%%EOF`);
}

/** API-DOC-01 type=ORIGINAL&version=n. 원문 스위치(만드는 중, 지문 다름)는 처음 차용증과 같다 */
export function mockChangePaper(contractId: number, version: number, flags: DevFlags, clock = Date.now()): OriginalDocument {
  const change = paperChange(contractId, version);
  const ready = !flags.originalGenerating;
  const hash = ready ? sha256Hex(mockChangePaperBytes(contractId, version)) : null;
  return {
    documentId: 8182,
    contractNo: SECOND_NO,
    docHash: hash && flags.originalHashMismatch ? sha256Hex(utf8Bytes(`${hash}:other`)) : hash,
    url: ready ? `https://example.invalid/mock-original/${contractId}-${version}.pdf` : null,
    urlExpiresAt: ready ? new Date(clock + URL_TTL_MS).toISOString() : null,
    status: ready ? 'READY' : 'GENERATING',
    downloadable: false,
    terms: termsOf(change),
    content: paperContent(change),
  };
}

export type MockPaperSign = { version: number; docHash: string; identityVerificationId: string };

/** API-CTR-22 새 차용증 서명(세 칸만). 서명 스위치는 처음 차용증(fixtures/sign.ts)과 같은 뜻이다 */
export function mockSignChangePaper(contractId: number, body: MockPaperSign, flags: DevFlags): SignResult {
  if (flags.signRequestLost) throw timeout();
  if (flags.signUnavailable) throw apiError('UPSTREAM_UNAVAILABLE', '지금 서명을 저장하지 못했어요. 잠시 뒤 다시 보내 주세요.', 503);
  if (contractId !== RECEIVED_CONTRACT_ID || currentChange().status !== 'ACCEPTED') fail('INVALID_STATE', '지금은 서명할 수 없어요.');
  if (hasMockMySignature(contractId)) fail('ALREADY_SIGNED', '이미 서명했어요.');
  blockRepaying('7m-sign-a6');
  blockBalance('7m-sign-a7');
  if (flags.signHashMismatch || body.docHash !== sha256Hex(mockChangePaperBytes(contractId, body.version))) fail('HASH_MISMATCH', '원문이 바뀌었어요. 원문을 다시 열어 주세요.');
  if (flags.signIdentityMismatch || !body.identityVerificationId || usedIdentityIds.has(body.identityVerificationId))
    throw apiError('IDENTITY_MISMATCH', '본인 확인이 안 됐어요.', 403);
  usedIdentityIds.add(body.identityVerificationId);
  signMine();
  if (flags.signReplyLost) throw timeout();
  return { status: 'REPAYING', contractNo: SECOND_NO, signatures: [{ role: 'LENDER', signedAt: ACCEPTED_AT }], disburseDueAt: null };
}
