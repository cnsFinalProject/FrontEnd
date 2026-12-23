import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { BORROWER_QUESTIONS, LENDER_QUESTIONS } from '../../../domain/safetyQuestions.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { SafetyAnswerValue } from '../../../types/index.ts';
import { agree, endNegotiation, getNegotiateContract, NEGOTIATE_SEED_IDS, resetNegotiateMock, simulateNegotiatePeer } from './negotiate.ts';
import { mockOriginalBytes } from './original.ts';
import { safetyCheck, sign, simulateSignPeer } from './sign.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import { SIGN_SEED_IDS } from './signSeeds.ts';

const off = {} as DevFlags;
const T0 = Date.parse('2026-12-22T09:00:00Z');
const answers = (...values: SafetyAnswerValue[]) => ({ answers: values.map((answer, i) => ({ questionCode: LENDER_QUESTIONS[i].code, answer })) });
const read = (id: number) => getNegotiateContract(id, off, T0)!;
const rejects = (run: () => unknown, code: string) => assert.throws(run, (error: { code: string }) => error.code === code);

beforeEach(() => resetNegotiateMock());

test('모두 「아니요」면 PASS 이고 내 서명 차례, 두 번째는 SAFETY_ALREADY_ANSWERED', () => {
  const id = SIGN_SEED_IDS.safetyFirst;
  assert.equal(read(id).myAction, 'SAFETY_CHECK');
  assert.deepEqual(safetyCheck(id, answers('NO', 'NO', 'NO'), off, T0), { result: 'PASS' });
  assert.deepEqual([read(id).status, read(id).mySafetyCheck, read(id).myAction], ['SIGNING', 'PASS', 'SIGN']);
  rejects(() => safetyCheck(id, answers('YES'), off, T0), 'SAFETY_ALREADY_ANSWERED');
  assert.equal(read(id).status, 'SIGNING');
});

test('하나라도 「네」면 STOPPED 와 도움받을 곳, 협상은 SAFETY_STOP 으로 끝남', () => {
  const id = SIGN_SEED_IDS.safetyFirst;
  const result = safetyCheck(id, answers('NO', 'YES'), off, T0);
  assert.equal(result.result, 'STOPPED');
  assert.deepEqual(result.helpLines?.map((line) => line.number), ['112', '1332']);
  assert.deepEqual([read(id).status, read(id).endReason, read(id).endedByRole], ['ENDED', 'SAFETY_STOP', 'LENDER']);
  rejects(() => safetyCheck(id, answers('NO', 'NO', 'NO'), off, T0), 'INVALID_STATE');
});

test('처음 맺는 약속인데 답이 빠지면 저장하지 않고, 처음이 아니면 답 없이 PASS', () => {
  rejects(() => safetyCheck(SIGN_SEED_IDS.safetyFirst, answers('NO', 'NO'), off, T0), 'VALIDATION_FAILED');
  assert.equal(read(SIGN_SEED_IDS.safetyFirst).mySafetyCheck, 'NONE');
  assert.equal(safetyCheck(SIGN_SEED_IDS.safetyAgain, {}, off, T0).result, 'PASS');
});

test('빌리는 사람: 통과 PASS, 앞 두 질문 「네」 STOPPED, 셋째 「잘 모르겠어요」 RENEGOTIATE(저장하지 않음)', () => {
  const id = SIGN_SEED_IDS.borrowerFirst;
  const mine = (...values: SafetyAnswerValue[]) => ({ answers: values.map((answer, i) => ({ questionCode: BORROWER_QUESTIONS[i].code, answer })) });
  assert.deepEqual([read(id).myRole, read(id).peer?.name], ['BORROWER', '박도윤']);
  assert.deepEqual(safetyCheck(id, mine('NO', 'NO', 'UNSURE'), off, T0), { result: 'RENEGOTIATE' });
  assert.deepEqual([read(id).status, read(id).mySafetyCheck], ['SIGNING', 'NONE']);
  rejects(() => safetyCheck(id, mine('NO', 'NO', 'NO'), off, T0), 'VALIDATION_FAILED');
  rejects(() => safetyCheck(id, answers('NO', 'NO', 'NO'), off, T0), 'VALIDATION_FAILED');
  assert.deepEqual(safetyCheck(id, mine('NO', 'NO', 'YES'), off, T0), { result: 'PASS' });
  resetNegotiateMock();
  assert.equal(safetyCheck(id, mine('NO', 'YES', 'UNSURE'), off, T0).result, 'STOPPED');
  assert.deepEqual([read(id).endReason, read(id).endedByRole], ['SAFETY_STOP', 'BORROWER']);
});

test('응답 못 받음 스위치는 저장한 뒤 TIMEOUT', () => {
  const id = SIGN_SEED_IDS.safetyFirst;
  rejects(() => safetyCheck(id, answers('NO', 'NO', 'NO'), { ...off, safetyReplyLost: true }, T0), 'TIMEOUT');
  assert.equal(read(id).mySafetyCheck, 'PASS');
});

test('협상에서 합의한 계약도 안전 확인으로 이어지고, 서명 전에 그만둘 수 있다', () => {
  const id = NEGOTIATE_SEED_IDS.lenderFirstOffer;
  const before = read(id);
  agree(id, { version: before.version, offerId: before.latestOffer!.offerId }, off, T0);
  assert.deepEqual([read(id).mySafetyCheck, read(id).checks?.documentMatchesOffer], ['NONE', true]);
  endNegotiation(id, { reason: 'QUIT' }, off, T0);
  assert.deepEqual([read(id).endReason, read(id).endedByRole], ['QUIT', 'LENDER']);
});

test('합의를 풀고 다시 합의해도 처음 맺는 약속인지는 그대로다', () => {
  for (const [id, first] of [[SIGN_SEED_IDS.safetyFirst, true], [SIGN_SEED_IDS.safetyAgain, false]] as const) {
    simulateSignPeer(id, 'reopen', off, T0);
    simulateNegotiatePeer(id, 'auto', off, T0);
    const { version, latestOffer } = read(id);
    agree(id, { version, offerId: latestOffer!.offerId }, off, T0);
    assert.deepEqual([read(id).status, read(id).firstWithPeer], ['SIGNING', first]);
  }
});

test('상대 흉내: 그만둠은 QUIT, 다시 협상은 안전 확인을 무효로, 서명은 한 번만', () => {
  const id = SIGN_SEED_IDS.safetyFirst;
  simulateSignPeer(id, 'sign', off, T0);
  assert.deepEqual(read(id).document?.signatures.map((item) => item.role), ['BORROWER']);
  rejects(() => simulateSignPeer(id, 'sign', off, T0), 'INVALID_STATE');
  safetyCheck(id, answers('NO', 'NO', 'NO'), off, T0);
  simulateSignPeer(id, 'reopen', off, T0);
  assert.deepEqual([read(id).status, read(id).mySafetyCheck, read(id).turnRole], ['NEGOTIATING', 'NONE', 'BORROWER']);
  simulateSignPeer(SIGN_SEED_IDS.safetyAgain, 'quit', off, T0);
  assert.deepEqual([read(SIGN_SEED_IDS.safetyAgain).endReason, read(SIGN_SEED_IDS.safetyAgain).endedByRole], ['QUIT', 'BORROWER']);
});

// ─── 서명 API-CTR-22 ───
const READY = SIGN_SEED_IDS.signReady;
let ivSeq = 0;
const body = (over: Partial<Parameters<typeof sign>[1]> = {}) => ({
  version: 1,
  signImageBytes: 120,
  docHash: sha256Hex(mockOriginalBytes(READY, off, T0)),
  consents: { readAll: true, eSignAgree: true },
  identityVerificationId: `iv-test-${(ivSeq += 1)}`,
  ...over,
});

test('서명: 첫 서명은 SIGNING 그대로, 내 할 일은 상대 서명 기다림. 다시 보내면 ALREADY_SIGNED', () => {
  const result = sign(READY, body(), off, T0);
  assert.equal(result.status, 'SIGNING');
  assert.equal(result.contractNo, 'L-20261119-0042');
  assert.deepEqual(result.signatures.map((item) => item.role), ['LENDER']);
  assert.deepEqual([read(READY).status, read(READY).myAction], ['SIGNING', 'WAIT_PEER_SIGN']);
  rejects(() => sign(READY, body(), off, T0), 'ALREADY_SIGNED');
});

test('서명: 상대가 먼저 서명했으면 둘째 서명으로 체결(CONCLUDED, 송금 기한 +24시간)', () => {
  simulateSignPeer(READY, 'sign', off, T0);
  const result = sign(READY, body(), off, T0 + 1_000);
  assert.equal(result.status, 'CONCLUDED');
  assert.equal(result.disburseDueAt, new Date(T0 + 1_000 + 24 * 60 * 60_000).toISOString());
  assert.deepEqual([read(READY).status, read(READY).myAction], ['CONCLUDED', 'SEND_MONEY']);
});

test('서명: 내가 먼저 서명하고 상대가 서명해도 체결', () => {
  sign(READY, body(), off, T0);
  simulateSignPeer(READY, 'sign', off, T0 + 1_000);
  assert.equal(read(READY).status, 'CONCLUDED');
});

test('서명: 거절하는 경우마다 저장하지 않는다', () => {
  rejects(() => sign(READY, body({ consents: { readAll: true, eSignAgree: false } }), off, T0), 'CONSENT_REQUIRED');
  rejects(() => sign(READY, body({ docHash: 'a'.repeat(64) }), off, T0), 'HASH_MISMATCH');
  rejects(() => sign(READY, body({ signImageBytes: 0 }), off, T0), 'VALIDATION_FAILED');
  rejects(() => sign(READY, body({ version: 2 }), off, T0), 'INVALID_STATE');
  rejects(() => sign(SIGN_SEED_IDS.safetyFirst, body(), off, T0), 'SAFETY_CHECK_REQUIRED');
  rejects(() => sign(READY, body(), { ...off, signUnavailable: true }, T0), 'UPSTREAM_UNAVAILABLE');
  rejects(() => sign(READY, body(), { ...off, signHashMismatch: true }, T0), 'HASH_MISMATCH');
  rejects(() => sign(READY, body(), { ...off, signIdentityMismatch: true }, T0), 'IDENTITY_MISMATCH');
  assert.equal(read(READY).myAction, 'SIGN');
});

test('서명: 503 은 인증을 쓰지 않은 것이라 같은 ID 로 다시 보내면 저장. 저장에 쓴 ID 는 다른 서명에 못 씀', () => {
  const once = body();
  rejects(() => sign(READY, once, { ...off, signUnavailable: true }, T0), 'UPSTREAM_UNAVAILABLE');
  assert.equal(sign(READY, once, off, T0).status, 'SIGNING');
  resetNegotiateMock();
  rejects(() => sign(READY, { ...body(), identityVerificationId: once.identityVerificationId }, off, T0), 'IDENTITY_MISMATCH');
});

test('서명: 「서명 응답 못 받음」은 저장하고 TIMEOUT', () => {
  rejects(() => sign(READY, body(), { ...off, signReplyLost: true }, T0), 'TIMEOUT');
  assert.equal(read(READY).myAction, 'WAIT_PEER_SIGN');
});

test('비대면 시작 번호: 내 서명을 마친 약속은 상대가 서명하면 체결, 서명 전에는 그만둘 수 있다', () => {
  const { remoteWait, remoteReady } = SIGN_SEED_IDS;
  assert.deepEqual([read(remoteWait).method, read(remoteWait).myRole, read(remoteWait).myAction], ['INVITE', 'LENDER', 'WAIT_PEER_SIGN']);
  assert.deepEqual(read(remoteWait).document?.signatures.map((item) => item.role), ['LENDER']);
  assert.deepEqual([read(remoteReady).method, read(remoteReady).myAction, read(remoteReady).document?.signatures.length], ['INVITE', 'SIGN', 0]);
  assert.equal(read(READY).method, 'QR');
  simulateSignPeer(remoteWait, 'sign', off, T0);
  assert.deepEqual([read(remoteWait).status, read(remoteWait).myAction], ['CONCLUDED', 'SEND_MONEY']);
  rejects(() => endNegotiation(remoteWait, { reason: 'QUIT' }, off, T0), 'INVALID_STATE');
  resetNegotiateMock();
  endNegotiation(remoteWait, { reason: 'QUIT' }, off, T0);
  assert.deepEqual([read(remoteWait).status, read(remoteWait).endReason], ['ENDED', 'QUIT']);
});
