import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { BORROWER_QUESTIONS, LENDER_QUESTIONS } from '../../../domain/safetyQuestions.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { SafetyAnswer, SafetyAnswerValue } from '../../../types/index.ts';
import { agree, endNegotiation, getNegotiateContract, NEGOTIATE_SEED_IDS, resetNegotiateMock, simulateNegotiatePeer } from './negotiate.ts';
import { mockOriginalBytes } from './original.ts';
import { reopen, safetyCheck, sign, simulateSignPeer } from './sign.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import { SIGN_SEED_IDS } from './signSeeds.ts';

const off = {} as DevFlags;
const T0 = Date.parse('2026-12-22T09:00:00Z');
const answers = (...values: SafetyAnswerValue[]) => ({ answers: values.map((answer, i) => ({ questionCode: LENDER_QUESTIONS[i].code, answer })) });
const read = (id: number) => getNegotiateContract(id, off, T0)!;
const offerOf = (id: number) => read(id).latestOffer!.offerId;
/** 지금 합의안의 번호를 실은 안전 확인 */
const check = (id: number, body: { answers?: SafetyAnswer[] }, flags: DevFlags) => safetyCheck(id, { offerId: offerOf(id), ...body }, flags, T0);
const rejects = (run: () => unknown, code: string) => assert.throws(run, (error: { code: string }) => error.code === code);

beforeEach(() => resetNegotiateMock());

test('모두 「아니요」면 PASS 이고 내 서명 차례, 두 번째는 SAFETY_ALREADY_ANSWERED', () => {
  const id = SIGN_SEED_IDS.safetyFirst;
  assert.equal(read(id).myAction, 'SAFETY_CHECK');
  assert.deepEqual(check(id, answers('NO', 'NO', 'NO'), off), { result: 'PASS' });
  assert.deepEqual([read(id).status, read(id).mySafetyCheck, read(id).myAction], ['SIGNING', 'PASS', 'SIGN']);
  rejects(() => check(id, answers('YES'), off), 'SAFETY_ALREADY_ANSWERED');
  assert.equal(read(id).status, 'SIGNING');
});

test('하나라도 「네」면 STOPPED 와 도움받을 곳, 협상은 SAFETY_STOP 으로 끝남', () => {
  const id = SIGN_SEED_IDS.safetyFirst;
  const result = check(id, answers('NO', 'YES'), off);
  assert.equal(result.result, 'STOPPED');
  assert.deepEqual(result.helpLines?.map((line) => line.number), ['112', '1332']);
  assert.deepEqual([read(id).status, read(id).endReason, read(id).endedByRole], ['ENDED', 'SAFETY_STOP', 'LENDER']);
  rejects(() => check(id, answers('NO', 'NO', 'NO'), off), 'INVALID_STATE');
});

test('처음 맺는 약속인데 답이 빠지면 저장하지 않고, 처음이 아니면 답 없이 PASS', () => {
  rejects(() => check(SIGN_SEED_IDS.safetyFirst, answers('NO', 'NO'), off), 'VALIDATION_FAILED');
  assert.equal(read(SIGN_SEED_IDS.safetyFirst).mySafetyCheck, 'NONE');
  assert.equal(check(SIGN_SEED_IDS.safetyAgain, {}, off).result, 'PASS');
});

test('빌리는 사람: 통과 PASS, 앞 두 질문 「네」 STOPPED, 셋째 「잘 모르겠어요」 RENEGOTIATE(저장하지 않음)', () => {
  const id = SIGN_SEED_IDS.borrowerFirst;
  const mine = (...values: SafetyAnswerValue[]) => ({ answers: values.map((answer, i) => ({ questionCode: BORROWER_QUESTIONS[i].code, answer })) });
  assert.deepEqual([read(id).myRole, read(id).peer?.name], ['BORROWER', '박도윤']);
  assert.deepEqual(check(id, mine('NO', 'NO', 'UNSURE'), off), { result: 'RENEGOTIATE' });
  assert.deepEqual([read(id).status, read(id).mySafetyCheck], ['SIGNING', 'NONE']);
  rejects(() => check(id, mine('NO', 'NO', 'NO'), off), 'VALIDATION_FAILED');
  rejects(() => check(id, answers('NO', 'NO', 'NO'), off), 'VALIDATION_FAILED');
  assert.deepEqual(check(id, mine('NO', 'NO', 'YES'), off), { result: 'PASS' });
  resetNegotiateMock();
  assert.equal(check(id, mine('NO', 'YES', 'UNSURE'), off).result, 'STOPPED');
  assert.deepEqual([read(id).endReason, read(id).endedByRole], ['SAFETY_STOP', 'BORROWER']);
});

test('응답 못 받음 스위치는 저장한 뒤 TIMEOUT', () => {
  const id = SIGN_SEED_IDS.safetyFirst;
  rejects(() => check(id, answers('NO', 'NO', 'NO'), { ...off, safetyReplyLost: true }), 'TIMEOUT');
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
  check(id, answers('NO', 'NO', 'NO'), off);
  simulateSignPeer(id, 'reopen', off, T0);
  assert.deepEqual([read(id).status, read(id).mySafetyCheck, read(id).turnRole], ['NEGOTIATING', 'NONE', 'BORROWER']);
  simulateSignPeer(SIGN_SEED_IDS.safetyAgain, 'quit', off, T0);
  assert.deepEqual([read(SIGN_SEED_IDS.safetyAgain).endReason, read(SIGN_SEED_IDS.safetyAgain).endedByRole], ['QUIT', 'BORROWER']);
});

test('합의안이 바뀌면 옛 번호의 안전 확인과 다시 협상은 VERSION_CONFLICT 이고 아무것도 바뀌지 않는다. 지금 번호면 된다', () => {
  for (const id of [SIGN_SEED_IDS.safetyFirst, SIGN_SEED_IDS.borrowerFirst]) {
    const before = read(id);
    const old = before.latestOffer!;
    simulateSignPeer(id, 'reagree', off, T0);
    const now = read(id);
    assert.notEqual(now.latestOffer!.offerId, old.offerId);
    assert.notEqual(now.latestOffer!.terms.dueDate, old.terms.dueDate);
    assert.deepEqual([now.status, now.latestOffer!.status, now.latestOffer!.round, now.counterRemaining, now.firstWithPeer], ['SIGNING', 'ACCEPTED', old.round + 1, before.counterRemaining, true]);
    // 「네」가 섞인 멈춤도 옛 합의안의 답이면 끝내지 않는다
    for (const values of [['NO', 'NO', 'NO'], ['YES']] as SafetyAnswerValue[][]) rejects(() => safetyCheck(id, { offerId: old.offerId, ...answers(...values) }, off, T0), 'VERSION_CONFLICT');
    rejects(() => reopen(id, { offerId: old.offerId }, off, T0), 'VERSION_CONFLICT');
    assert.deepEqual(read(id), now);
    assert.equal(reopen(id, { offerId: now.latestOffer!.offerId }, off, T0).status, 'NEGOTIATING');
  }
});

test('안전 확인과 다시 협상은 합의안 번호가 없으면 VALIDATION_FAILED, 상대가 서명해 version 이 올라도 같은 번호면 받는다', () => {
  const id = SIGN_SEED_IDS.safetyFirst;
  const { version, latestOffer } = read(id);
  rejects(() => safetyCheck(id, answers('NO', 'NO', 'NO') as never, off, T0), 'VALIDATION_FAILED');
  rejects(() => reopen(id, {} as never, off, T0), 'VALIDATION_FAILED');
  simulateSignPeer(id, 'sign', off, T0);
  assert.ok(read(id).version > version);
  assert.equal(safetyCheck(id, { offerId: latestOffer!.offerId, ...answers('NO', 'NO', 'NO') }, off, T0).result, 'PASS');
});

test('「합의안 바뀜」 스위치: 요청이 닿기 직전에 합의안이 바뀌어 거절. 끄고 새 번호로 보내면 된다', () => {
  const id = SIGN_SEED_IDS.safetyFirst;
  const changed = { ...off, signOfferChanged: true };
  const first = offerOf(id);
  rejects(() => check(id, answers('NO', 'NO', 'NO'), changed), 'VERSION_CONFLICT');
  rejects(() => reopen(id, { offerId: offerOf(id) }, changed, T0), 'VERSION_CONFLICT');
  assert.notEqual(offerOf(id), first);
  assert.deepEqual([read(id).status, read(id).mySafetyCheck], ['SIGNING', 'NONE']);
  assert.equal(check(id, answers('NO', 'NO', 'NO'), off).result, 'PASS');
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
