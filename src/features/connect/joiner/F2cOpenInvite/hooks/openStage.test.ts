import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type Failure, needsDetail, openStage, settledFailure } from './openStage.ts';

type Input = Parameters<typeof openStage>[0];
type Detail = NonNullable<Input['detail']>;

const fail = (code: string | undefined, status = 400): Failure => ({ code, status });
const at = (over: Partial<Input> = {}) =>
  openStage({ handled: false, hasInvite: false, inviteFailure: null, actionFailure: null, detail: undefined, detailFailure: null, acceptedAs: null, ...over });
const detail = (over: Partial<Detail> = {}): Detail => ({
  method: 'INVITE',
  status: 'NEGOTIATING',
  myRole: 'BORROWER',
  myAction: 'PROPOSE',
  endReason: null,
  endedByRole: null,
  latestOffer: null,
  ...over,
});

test('받기 전: 읽는 중, 초대 확인, 첫 읽기 실패. 보던 중 잠깐 실패한 것은 s2 그대로', () => {
  assert.deepEqual(at(), { kind: 'loading' });
  assert.deepEqual(at({ hasInvite: true }), { kind: 'confirm' });
  assert.deepEqual(at({ inviteFailure: fail('NETWORK_ERROR', 0) }), { kind: 'failed' });
  assert.deepEqual(at({ hasInvite: true, inviteFailure: fail('NETWORK_ERROR', 0) }), { kind: 'confirm' });
});

test('끝난 초대: a1, a2, a4. 읽기나 받기, 거절 어느 쪽이 알려 줘도 같다', () => {
  for (const [code, reason] of [
    ['INVITE_EXPIRED', 'expired'],
    ['NOT_INVITEE', 'notMine'],
    ['INVITE_WITHDRAWN', 'withdrawn'],
  ] as const) {
    for (const hasInvite of [false, true]) {
      assert.deepEqual(at({ hasInvite, inviteFailure: fail(code) }), { kind: 'closed', reason });
    }
    assert.deepEqual(at({ hasInvite: true, inviteFailure: fail('NETWORK_ERROR', 0), actionFailure: fail(code) }), { kind: 'closed', reason });
  }
  assert.deepEqual(at({ inviteFailure: fail('CONTRACT_NOT_FOUND', 404) }), { kind: 'missing' });
});

test('이미 받거나 거절한 초대는 남아 있는 초대 값으로 s2 를 그리지 않고 상세로 고른다', () => {
  for (const base of [{ handled: true }, { inviteFailure: fail('INVALID_STATE', 409) }]) {
    const closed = (over: Partial<Detail>) => at({ ...base, hasInvite: true, detail: detail({ status: 'CANCELLED', myAction: 'NONE', ...over }) });
    assert.deepEqual(at({ ...base, hasInvite: true }), { kind: 'loading' });
    // 받기 전에 읽어 둔 옛 상세
    assert.deepEqual(at({ ...base, hasInvite: true, detail: detail({ status: 'WAITING_PEER', myAction: 'CONFIRM_PEER' }) }), { kind: 'loading' });
    assert.deepEqual(at({ ...base, hasInvite: true, detailFailure: fail('TIMEOUT', 0) }), { kind: 'failed' });
    assert.deepEqual(at({ ...base, hasInvite: true, detail: detail() }), { kind: 'connected', write: true, offerArrived: false });
    assert.deepEqual(closed({ endReason: 'INVITE_DECLINED', endedByRole: 'BORROWER' }), { kind: 'declined' });
    assert.deepEqual(closed({ endReason: 'INVITE_EXPIRED' }), { kind: 'closed', reason: 'expired' });
    assert.deepEqual(closed({ endReason: 'INVITE_WITHDRAWN', endedByRole: 'LENDER' }), { kind: 'closed', reason: 'withdrawn' });
  }
});

test('받은 뒤: 상세를 못 읽어도 초대의 역할로 s3, 빌려주는 사람은 조건을 기다림', () => {
  const accepted = { handled: true, hasInvite: true };
  assert.deepEqual(at({ ...accepted, acceptedAs: 'BORROWER' }), { kind: 'connected', write: true, offerArrived: false });
  assert.deepEqual(at({ ...accepted, acceptedAs: 'LENDER', detailFailure: fail('TIMEOUT', 0) }), { kind: 'connected', write: false, offerArrived: false });
  const lender = (myAction: Detail['myAction']) => at({ ...accepted, acceptedAs: 'LENDER', detail: detail({ myRole: 'LENDER', myAction }) });
  assert.deepEqual(lender('WAIT_OFFER'), { kind: 'connected', write: false, offerArrived: false });
  assert.deepEqual(lender('RESPOND_OFFER'), { kind: 'connected', write: false, offerArrived: true });
});

test('받은 뒤 서버가 볼 수 없는 약속이라고 하면 남은 상세나 방금 받은 것이 있어도 없는 약속', () => {
  for (const code of ['NOT_PARTY', 'CONTRACT_NOT_FOUND']) {
    for (const base of [{ acceptedAs: 'BORROWER' as const }, { detail: detail() }]) {
      assert.deepEqual(at({ handled: true, hasInvite: true, ...base, detailFailure: fail(code, 404) }), { kind: 'missing' }, code);
    }
  }
  // 잠깐 못 읽은 것이면 연결됨 그대로
  assert.deepEqual(at({ handled: true, hasInvite: true, detail: detail(), detailFailure: fail('TIMEOUT', 0) }), { kind: 'connected', write: true, offerArrived: false });
});

test('받은 적 없이 상세가 NOT_PARTY 면 거절한 초대(서버는 받지 않은 사람을 당사자로 보지 않음), 없는 약속은 그대로', () => {
  for (const base of [{ handled: true, hasInvite: true }, { inviteFailure: fail('INVALID_STATE', 409) }, { handled: true, detail: detail({ status: 'WAITING_PEER', myAction: 'CONFIRM_PEER' }) }]) {
    assert.deepEqual(at({ ...base, detailFailure: fail('NOT_PARTY', 403) }), { kind: 'declined' });
    assert.deepEqual(at({ ...base, detailFailure: fail('CONTRACT_NOT_FOUND', 404) }), { kind: 'missing' });
  }
});

test('이 화면 것이 아닌 계약: 협상이 더 진행됨, 서명 뒤, QR, 내가 보낸 초대', () => {
  const to = (over: Partial<Detail>) => at({ handled: true, detail: detail(over) });
  assert.deepEqual(to({ myAction: 'WAIT_OFFER' }), { kind: 'elsewhere', to: 'negotiate' });
  assert.deepEqual(to({ status: 'SIGNING', myAction: 'SIGN' }), { kind: 'elsewhere', to: 'negotiate' });
  assert.deepEqual(to({ status: 'REPAYING', myAction: 'NONE' }), { kind: 'elsewhere', to: 'contract' });
  assert.deepEqual(to({ method: 'QR', status: 'PEER_JOINED' }), { kind: 'elsewhere', to: 'scan' });
  assert.deepEqual(to({ status: 'WAITING_PEER', myAction: 'WAIT_PEER' }), { kind: 'elsewhere', to: 'invite' });
});

test('로그인이 풀리면 어느 요청이 알려 줘도 로그인부터, 다른 기기 로그인은 따로', () => {
  assert.deepEqual(at({ hasInvite: true, inviteFailure: fail('UNAUTHENTICATED', 401) }), { kind: 'signedOut', replaced: false });
  assert.deepEqual(at({ hasInvite: true, actionFailure: fail(undefined, 401) }), { kind: 'signedOut', replaced: false });
  assert.deepEqual(at({ handled: true, detailFailure: fail('SESSION_REPLACED', 401) }), { kind: 'signedOut', replaced: true });
});

test('다시 읽기를 멈출 실패: 서버가 답을 정한 것만. 상세는 이미 처리했거나 INVALID_STATE 일 때만 읽는다', () => {
  for (const code of ['INVITE_EXPIRED', 'NOT_INVITEE', 'INVITE_WITHDRAWN', 'INVALID_STATE', 'CONTRACT_NOT_FOUND', 'UNAUTHENTICATED', 'SESSION_REPLACED']) {
    assert.equal(settledFailure(fail(code)), true, code);
  }
  for (const code of ['NETWORK_ERROR', 'TIMEOUT', 'INTERNAL_ERROR', undefined]) assert.equal(settledFailure(fail(code, 500)), false);
  assert.equal(settledFailure(null), false);
  // 객체가 물려받는 이름과 같은 코드도 모르는 코드로 본다
  assert.equal(settledFailure(fail('toString', 500)), false);
  assert.deepEqual(at({ hasInvite: true, inviteFailure: fail('toString', 500) }), { kind: 'confirm' });
  assert.equal(needsDetail(false, null), false);
  assert.equal(needsDetail(false, fail('INVITE_EXPIRED', 410)), false);
  assert.equal(needsDetail(true, null), true);
  assert.equal(needsDetail(false, fail('INVALID_STATE', 409)), true);
});
