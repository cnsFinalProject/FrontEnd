import assert from 'node:assert/strict';
import { test } from 'node:test';

import { quitFailure, signFailure } from './signErrors.ts';
import { concludedHere, concludedToFund, signRedirect, signRefetchInterval, signStage } from './signStage.ts';

const base = { status: 'SIGNING', myRole: 'LENDER', myAction: 'SAFETY_CHECK', method: 'QR', mySafetyCheck: 'NONE' } as const;
const stageOf = (patch: Partial<Parameters<typeof signStage>[0]>) => signStage({ ...base, ...patch });

test('서명 단계는 할 일로 고르고, 안전 확인을 통과한 기록이 없으면 서명으로 보내지 않는다', () => {
  assert.equal(stageOf({}), 'safety');
  assert.equal(stageOf({ myAction: 'SIGN', mySafetyCheck: 'PASS' }), 'sign');
  assert.equal(stageOf({ myAction: 'SIGN', mySafetyCheck: 'NONE' }), 'safety');
  assert.equal(stageOf({ myAction: 'SIGN', mySafetyCheck: undefined }), 'safety');
  assert.equal(stageOf({ myAction: 'WAIT_PEER_SIGN', mySafetyCheck: 'PASS' }), 'waitPeer');
});

test('내 안전 멈춤만 멈춤 화면이고, 상대가 끝낸 것은 이유와 상관없이 협상 종료', () => {
  assert.equal(stageOf({ status: 'ENDED', endReason: 'SAFETY_STOP', endedByRole: 'LENDER' }), 'stopped');
  assert.equal(stageOf({ status: 'ENDED', endReason: 'SAFETY_STOP', endedByRole: 'BORROWER' }), 'ended');
  assert.equal(stageOf({ status: 'ENDED', endReason: 'QUIT', endedByRole: 'BORROWER' }), 'ended');
  assert.equal(stageOf({ status: 'ENDED', endReason: 'EXPIRED', endedByRole: null }), 'ended');
});

test('다른 단계', () => {
  assert.equal(stageOf({ status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), 'negotiating');
  assert.equal(stageOf({ status: 'WAITING_PEER', myAction: 'WAIT_PEER' }), 'negotiating');
  for (const status of ['CONCLUDED', 'DISBURSING', 'REPAYING', 'COMPLETED', 'CANCELLED'] as const) assert.equal(stageOf({ status }), 'after', status);
});

test('넘길 곳: 보는 도중 내가 아닌 쪽이 끝냈을 때만 알림창을 위해 기다린다', () => {
  const quiet = { watching: false, endedByMe: false };
  assert.equal(signRedirect('ended', quiet), 'negotiate');
  assert.equal(signRedirect('ended', { watching: true, endedByMe: true }), 'negotiate');
  assert.equal(signRedirect('ended', { watching: true, endedByMe: false }), null);
  assert.equal(signRedirect('negotiating', { watching: true, endedByMe: false }), 'negotiate');
  assert.equal(signRedirect('after', quiet), 'contract');
  // 서명 화면을 보는 도중 체결되면 넘기지 않고 체결 화면(F4c s4). 주소를 새로 열면(보던 화면 없음) 약속 상세
  assert.equal(signRedirect('after', { watching: true, endedByMe: false, concluded: true }), null);
  assert.equal(signRedirect('after', { watching: false, endedByMe: false, concluded: true }), 'contract');
  assert.equal(signRedirect('after', { watching: true, endedByMe: false, concluded: false }), 'contract');
  for (const stage of ['safety', 'sign', 'waitPeer', 'stopped'] as const) assert.equal(signRedirect(stage, quiet), null);
});

test('보는 도중 서명이 끝난 빌리는 사람은 대면, 비대면 모두 돈 기다림으로. 주소를 새로 열거나 이미 돈이 오가는 중이면 약속 상세', () => {
  assert.equal(concludedToFund({ status: 'CONCLUDED', myRole: 'BORROWER' }), true);
  assert.equal(concludedToFund({ status: 'CONCLUDED', myRole: 'LENDER' }), false);
  for (const status of ['SIGNING', 'DISBURSING', 'REPAYING', 'CANCELLED'] as const) assert.equal(concludedToFund({ status, myRole: 'BORROWER' }), false, status);
  assert.equal(concludedToFund(undefined), false);
  assert.equal(signRedirect('after', { watching: true, endedByMe: false, concluded: false, toFund: true }), 'fund');
  assert.equal(signRedirect('after', { watching: false, endedByMe: false, concluded: false, toFund: true }), 'contract');
});

test('체결 화면은 빌려주는 사람(대면 F4c s4, 비대면 F4e s2)만. 빌리는 사람은 돈 기다림으로 넘어간다', () => {
  assert.equal(concludedHere({ status: 'CONCLUDED', myRole: 'LENDER' }), true);
  assert.equal(concludedHere({ status: 'CONCLUDED', myRole: 'BORROWER' }), false);
  for (const status of ['SIGNING', 'DISBURSING', 'REPAYING', 'CANCELLED'] as const) assert.equal(concludedHere({ status, myRole: 'LENDER' }), false, status);
  assert.equal(concludedHere(undefined), false);
});

test('서명 단계 동안만 5초마다 다시 읽는다', () => {
  assert.equal(signRefetchInterval({ status: 'SIGNING' }), 5_000);
  assert.equal(signRefetchInterval({ status: 'ENDED' }), false);
  assert.equal(signRefetchInterval(undefined), false);
});

test('실패 나누기: 응답을 못 받은 것은 모두 결과 모름', () => {
  const error = (code: string, status: number) => ({ code, status, message: '' });
  assert.equal(signFailure(error('TIMEOUT', 0)), 'unknown');
  assert.equal(signFailure(error('NETWORK_ERROR', 0)), 'unknown');
  assert.equal(signFailure(error('GATEWAY_TIMEOUT', 504)), 'unknown');
  assert.equal(signFailure(new Error('x')), 'unknown');
  // 본문 코드 없는 5xx 는 게이트웨이가 만든 답이라 서비스가 처리했는지 모른다. 코드가 있는 500, 503 은 서버 글(약속 취소만 결과 모름, 아래)
  for (const status of [500, 502, 503]) assert.equal(signFailure(error(`HTTP_${status}`, status)), 'unknown');
  assert.equal(signFailure(error('INTERNAL_ERROR', 500)), 'other');
  assert.equal(signFailure(error('UPSTREAM_UNAVAILABLE', 503)), 'other');
  assert.equal(signFailure(error('HTTP_404', 404)), 'other');
  assert.equal(signFailure(error('SAFETY_ALREADY_ANSWERED', 409)), 'answered');
  assert.equal(signFailure(error('INVALID_STATE', 409)), 'changed');
  assert.equal(signFailure(error('VALIDATION_FAILED', 400)), 'other');
});

test('약속 취소의 실패 나누기: INTERNAL_ERROR, UPSTREAM_UNAVAILABLE 도 결과 모름, 나머지는 같다', () => {
  const error = (code: string, status: number) => ({ code, status, message: '' });
  assert.equal(quitFailure(error('INTERNAL_ERROR', 500)), 'unknown');
  assert.equal(quitFailure(error('UPSTREAM_UNAVAILABLE', 503)), 'unknown');
  for (const same of [error('TIMEOUT', 0), error('HTTP_502', 502), error('INVALID_STATE', 409), error('VALIDATION_FAILED', 400), error('FORBIDDEN', 403), new Error('x')]) {
    assert.equal(quitFailure(same), signFailure(same));
  }
});
