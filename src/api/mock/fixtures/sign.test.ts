import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { LENDER_QUESTIONS } from '../../../domain/safetyQuestions.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { SafetyAnswerValue } from '../../../types/index.ts';
import { agree, endNegotiation, getNegotiateContract, NEGOTIATE_SEED_IDS, resetNegotiateMock, simulateNegotiatePeer } from './negotiate.ts';
import { safetyCheck, simulateSignPeer } from './sign.ts';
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
