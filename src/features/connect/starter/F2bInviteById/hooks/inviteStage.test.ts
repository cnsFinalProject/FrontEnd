import assert from 'node:assert/strict';
import { test } from 'node:test';

import { harinFirstOffer } from '../../../../../api/mock/fixtures/connect.ts';
import { advanceSection } from '../../../shared/arrival.ts';
import { afterWithdrawFailure, EMPTY_INVITE_VIEW, followInvite, INVITE_TTL_MS, inviteRemaining, inviteStage } from './inviteStage.ts';

const sent = { method: 'INVITE' as const, myRole: 'LENDER' as const, endReason: null, endedByRole: null, latestOffer: null };
const waiting = { ...sent, status: 'WAITING_PEER' as const, myAction: 'WAIT_PEER' as const };
const offer = harinFirstOffer('2026-12-18T05:00:00Z');

test('보낸 초대: 기다림 s2, 받으면 s3. 빌려주는 사람은 조건을 기다리고 빌리는 사람은 조건을 쓴다', () => {
  assert.deepEqual(inviteStage(waiting), { kind: 'section', section: 's2', write: false, offerArrived: false });
  assert.deepEqual(inviteStage({ ...sent, status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), { kind: 'section', section: 's3', write: false, offerArrived: false });
  assert.deepEqual(inviteStage({ ...sent, status: 'NEGOTIATING', myAction: 'RESPOND_OFFER', latestOffer: offer }), {
    kind: 'section',
    section: 's3',
    write: false,
    offerArrived: true,
  });
  assert.deepEqual(inviteStage({ ...sent, myRole: 'BORROWER', status: 'NEGOTIATING', myAction: 'PROPOSE' }), {
    kind: 'section',
    section: 's3',
    write: true,
    offerArrived: false,
  });
});

test('협상이 더 진행됐으면 협상 화면, 그 뒤 단계면 약속 상세', () => {
  const to = (stage: ReturnType<typeof inviteStage>) => (stage.kind === 'elsewhere' ? stage.to : stage.kind);
  assert.equal(to(inviteStage({ ...sent, status: 'NEGOTIATING', myAction: 'WAIT_OFFER', latestOffer: offer })), 'negotiate');
  assert.equal(to(inviteStage({ ...sent, myRole: 'BORROWER', status: 'NEGOTIATING', myAction: 'WAIT_OFFER', latestOffer: offer })), 'negotiate');
  assert.equal(to(inviteStage({ ...sent, status: 'SIGNING', myAction: 'SIGN' })), 'negotiate');
  assert.equal(to(inviteStage({ ...sent, status: 'REPAYING', myAction: 'WAIT_REPAYMENT' })), 'contract');
});

test('내가 받은 초대와 QR 연결은 제 화면으로 보낸다', () => {
  assert.deepEqual(inviteStage({ ...waiting, myRole: 'BORROWER', myAction: 'CONFIRM_PEER' }), { kind: 'elsewhere', to: 'open' });
  assert.deepEqual(inviteStage({ ...waiting, method: 'QR' }), { kind: 'elsewhere', to: 'qr' });
  assert.deepEqual(inviteStage({ ...waiting, method: 'QR', myRole: 'BORROWER' }), { kind: 'elsewhere', to: 'scan' });
});

test('끝난 초대: 만료, 상대가 거절, 내가 거둠', () => {
  const ended = { ...sent, status: 'CANCELLED' as const, myAction: 'NONE' as const };
  assert.deepEqual(inviteStage({ ...ended, endReason: 'INVITE_EXPIRED' }), { kind: 'ended', reason: 'INVITE_EXPIRED' });
  assert.deepEqual(inviteStage({ ...ended, endReason: 'INVITE_DECLINED', endedByRole: 'BORROWER' }), { kind: 'ended', reason: 'INVITE_DECLINED' });
  assert.deepEqual(inviteStage({ ...ended, endReason: 'INVITE_DECLINED', endedByRole: 'LENDER' }), { kind: 'withdrawn' });
  assert.deepEqual(inviteStage({ ...ended, endReason: 'INVITE_WITHDRAWN', endedByRole: 'LENDER' }), { kind: 'withdrawn' });
});

test('상대가 받으면 s2 를 둔 채 띠, 띠를 누르면 s3. 열었을 때 이미 받았으면 띠 없이 s3', () => {
  const s2 = followInvite(EMPTY_INVITE_VIEW, 's2', 0);
  const band = followInvite(s2, 's3', 1_000);
  assert.deepEqual(band, { shown: 's2', arrival: { kind: 'accepted', at: 1_000 }, seen: 's3' });
  assert.deepEqual(advanceSection(band), { shown: 's3', arrival: null, seen: 's3' });
  assert.deepEqual(followInvite(EMPTY_INVITE_VIEW, 's3', 0), { shown: 's3', arrival: null, seen: 's3' });
});

test('남은 시간: 폰 시계가 어긋나도 3:00 을 넘거나 0 아래로 가지 않는다', () => {
  const end = 1_000_000;
  assert.equal(inviteRemaining(end, end - 60_000), 60_000);
  assert.equal(inviteRemaining(end, end - INVITE_TTL_MS - 90_000), INVITE_TTL_MS);
  assert.equal(inviteRemaining(end, end + 5_000), 0);
  assert.equal(inviteRemaining(null, end), null);
});

test('거두기 실패: 상대가 받았거나 이미 끝났으면 조용히 닫고, 아직 기다리는 중이거나 못 읽었으면 알린다', () => {
  assert.equal(afterWithdrawFailure({ ...sent, status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), 'close');
  assert.equal(afterWithdrawFailure({ ...sent, status: 'CANCELLED', myAction: 'NONE', endReason: 'INVITE_WITHDRAWN', endedByRole: 'LENDER' }), 'close');
  assert.equal(afterWithdrawFailure(waiting), 'notice');
  assert.equal(afterWithdrawFailure(undefined), 'notice');
});
