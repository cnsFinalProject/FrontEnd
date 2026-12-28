import assert from 'node:assert/strict';
import { test } from 'node:test';

import { goesToNotConnected, notConnectedParams, notConnectedVariant, notConnectedView, parseNotConnected } from './notConnectedView.ts';

test('주소 값 읽기: 모르는 이유는 null, 끝낸 사람을 모르면 나, scanned 는 1 일 때만', () => {
  assert.deepEqual(parseNotConnected('CONNECT_REJECTED', 'PEER'), { reason: 'CONNECT_REJECTED', by: 'PEER', scanned: false });
  assert.deepEqual(parseNotConnected('CONNECT_CANCELLED', undefined), { reason: 'CONNECT_CANCELLED', by: 'ME', scanned: false });
  assert.deepEqual(parseNotConnected('INVITE_WITHDRAWN', 'PEER'), { reason: null, by: 'PEER', scanned: false });
  assert.deepEqual(parseNotConnected(undefined, 'x'), { reason: null, by: 'ME', scanned: false });
  assert.deepEqual(parseNotConnected('CONNECT_EXPIRED', undefined, '1'), { reason: 'CONNECT_EXPIRED', by: 'ME', scanned: true });
  assert.equal(parseNotConnected('CONNECT_EXPIRED', undefined, 'true').scanned, false);
});

test('이유와 끝낸 사람 → 구역(피그마 F2e A2 갈래)', () => {
  assert.equal(notConnectedVariant('CONNECT_REJECTED', 'ME'), 's1');
  assert.equal(notConnectedVariant('CONNECT_CANCELLED', 'ME'), 's1Cancel');
  assert.equal(notConnectedVariant('CONNECT_REJECTED', 'PEER'), 's2');
  assert.equal(notConnectedVariant('CONNECT_CANCELLED', 'PEER'), 's2Cancel');
  assert.equal(notConnectedVariant('INVITE_DECLINED', 'PEER'), 's2InviteDeclined');
  assert.equal(notConnectedVariant('CONNECT_EXPIRED', 'ME'), 's3');
  assert.equal(notConnectedVariant('CONNECT_EXPIRED', 'ME', true), 's3Scanned');
  // scanned 는 3분 지남에만 쓴다
  assert.equal(notConnectedVariant('CONNECT_REJECTED', 'ME', true), 's1');
  assert.equal(notConnectedVariant('INVITE_EXPIRED', 'ME'), 's3Invite');
  assert.equal(notConnectedVariant(null, 'ME'), 's1Cancel');
});

test('s1 내가 아니에요: 사람 줄, 행 타일 셋, 주 버튼 다시 연결하기', () => {
  const view = notConnectedView('CONNECT_REJECTED', 'ME', '박도윤');
  assert.deepEqual(view.lead, { kind: 'person', name: '박도윤', text: '님이 아니었어요' });
  assert.equal(view.title, '연결을 끊었어요');
  assert.deepEqual(
    view.rows.map((row) => row.title),
    ['약속은 만들어지지 않았어요', '도윤님 화면에도 보여요', '끊은 사실이 기록으로 남아요'],
  );
  assert.equal(view.rows[1].sub, '열어 둔 화면이 연결 전으로 돌아가요');
  assert.equal(view.note, '아는 사람이면 처음부터 다시 연결해요');
  assert.deepEqual([view.primary, view.secondary], ['reconnect', 'home']);
  assert.equal(notConnectedView('CONNECT_CANCELLED', 'ME', '이하린').lead.text, '님 확인 전이었어요');
});

test('s2 상대가 끝냄: 주 버튼 홈으로, 행 타일 둘, 연결 끊기 변형은 라벨만 다름', () => {
  const view = notConnectedView('CONNECT_REJECTED', 'PEER', '박도윤');
  assert.equal(view.lead.text, '님이 아니라고 했어요');
  assert.equal(view.title, '연결이 끊겼어요');
  assert.deepEqual(
    view.rows.map((row) => row.key),
    ['noContract', 'recordedPeer'],
  );
  assert.equal(view.note, '아는 사람인지 다시 확인해 주세요');
  assert.deepEqual([view.primary, view.secondary], ['home', 'reconnect']);
  const cancel = notConnectedView('CONNECT_CANCELLED', 'PEER', '박도윤');
  assert.equal(cancel.lead.text, '님이 연결을 끊었어요');
  assert.deepEqual({ ...cancel, lead: null, variant: null }, { ...view, lead: null, variant: null });
});

test('s3 시간 지남과 초대 변형', () => {
  const expired = notConnectedView('CONNECT_EXPIRED', 'ME', '이하린');
  // QR 3분은 사람 없는 라벨
  assert.deepEqual(expired.lead, { kind: 'note', text: 'QR은 3분 안에 찍어야 해요' });
  assert.equal(expired.title, '3분이 지났어요');
  assert.equal(expired.note, null);
  assert.deepEqual(expired.rows.length, 1);
  const declined = notConnectedView('INVITE_DECLINED', 'PEER', '이하*');
  assert.deepEqual(declined.lead, { kind: 'person', name: '이하*', text: '님이 거절했어요' });
  assert.equal(declined.title, '연결이 안 됐어요');
  assert.deepEqual([declined.primary, declined.secondary], ['reinvite', 'home']);
  const inviteExpired = notConnectedView('INVITE_EXPIRED', 'ME', '이하린');
  assert.equal(inviteExpired.lead.text, '님이 받지 않았어요');
  assert.equal(inviteExpired.note, '초대는 3분 안에 받아야 해요');
});

test('s3 라벨 줄: 찍기 전 만료는 「QR은 3분 안에 찍어야 해요」, 찍은 뒤 만료는 「연결을 마치기 전에 3분이 지났어요」, 나머지는 같다', () => {
  const before = notConnectedView('CONNECT_EXPIRED', 'ME', '이하린', false);
  const after = notConnectedView('CONNECT_EXPIRED', 'ME', '이하린', true);
  assert.deepEqual(before.lead, { kind: 'note', text: 'QR은 3분 안에 찍어야 해요' });
  assert.deepEqual(after.lead, { kind: 'note', text: '연결을 마치기 전에 3분이 지났어요' });
  // 이름이 없어도(캐시 없는 새로고침) 같은 글
  assert.deepEqual(notConnectedView('CONNECT_EXPIRED', 'ME', null, true).lead, after.lead);
  assert.deepEqual({ ...after, lead: null, variant: null }, { ...before, lead: null, variant: null });
});

test('찍기 전 / 찍은 뒤 만료: F2a, F2d 주소 값 → 새로고침해도 F2e 가 같은 라벨 줄', () => {
  const lead = (params: Record<string, string>) => {
    const parsed = parseNotConnected(params.reason, params.by, params.scanned);
    return notConnectedView(parsed.reason, parsed.by, null, parsed.scanned).lead.text;
  };
  // F2a 찍기 전(열었을 때 이미 지남, 찍힌 적 없음)
  assert.equal(lead(notConnectedParams(5001, 'CONNECT_EXPIRED', null, false)), 'QR은 3분 안에 찍어야 해요');
  // F2a 찍힌 뒤(s3, s4 를 보던 중, 또는 다시 열었는데 joinedAt 이 있음)
  assert.equal(lead(notConnectedParams(5001, 'CONNECT_EXPIRED', null, true)), '연결을 마치기 전에 3분이 지났어요');
  // F2d 는 늘 찍은 뒤
  assert.equal(lead(notConnectedParams(5002, 'CONNECT_EXPIRED', null, true)), '연결을 마치기 전에 3분이 지났어요');
});

test('캐시에 이름이 없으면(새로고침, 다른 기기) 이름 없는 라벨 줄', () => {
  assert.deepEqual(notConnectedView('CONNECT_REJECTED', 'PEER', null).lead, { kind: 'note', text: '상대가 아니라고 했어요' });
  assert.deepEqual(notConnectedView('CONNECT_REJECTED', 'ME', '  ').lead, { kind: 'note', text: '상대가 아니었어요' });
  const rows = notConnectedView('CONNECT_CANCELLED', 'ME', null).rows;
  assert.deepEqual(rows[1], { key: 'notified', title: '상대 화면에도 보여요', sub: '열어 둔 화면이 연결 전으로 돌아가요' });
});

test('F2e 로 보낼지: 내가 끝냄은 늘, 상대가 끝냄은 처음 읽었을 때만(보는 도중이면 알림창)', () => {
  for (const expiredDialog of [true, false]) {
    assert.equal(goesToNotConnected('ME', true, expiredDialog), true);
    assert.equal(goesToNotConnected('ME', false, expiredDialog), true);
    assert.equal(goesToNotConnected('PEER', true, expiredDialog), false);
    assert.equal(goesToNotConnected('PEER', false, expiredDialog), true);
  }
});

test('F2e 로 보낼지: 시간 지남은 만료 알림창을 띄울 때(F2a 찍기 전 a1)만 보는 도중 알림창, 그 밖(F2a 찍힌 뒤, F2d)은 보는 도중이어도 F2e', () => {
  // F2a 찍기 전(s2, expiredBeforeScan true): 보는 도중이면 a1, 다시 열었으면 F2e s3
  assert.equal(goesToNotConnected(null, true, true), false);
  assert.equal(goesToNotConnected(null, false, true), true);
  // F2a 찍힌 뒤(s3, s4, expiredBeforeScan false): a1 「QR은 3분 안에 찍어야 해요」가 맞지 않아 F2e s3
  // F2d: 만료 알림창이 없어 s2, s3 을 보는 도중 끝나도 F2e s3(그 자리에 갇히지 않게)
  assert.equal(goesToNotConnected(null, true, false), true);
  assert.equal(goesToNotConnected(null, false, false), true);
});

test('F2e 로 보낼 주소 값에는 이름이 없다', () => {
  assert.deepEqual(notConnectedParams(5001, 'CONNECT_REJECTED', 'ME'), { contractId: '5001', reason: 'CONNECT_REJECTED', by: 'ME' });
  assert.deepEqual(notConnectedParams(5001, 'CONNECT_EXPIRED', null), { contractId: '5001', reason: 'CONNECT_EXPIRED' });
  assert.deepEqual(notConnectedParams(5001, 'CONNECT_EXPIRED', null, true), { contractId: '5001', reason: 'CONNECT_EXPIRED', scanned: '1' });
  // 3분 지남이 아니면 scanned 를 싣지 않는다
  assert.deepEqual(notConnectedParams(5001, 'CONNECT_REJECTED', 'ME', true), { contractId: '5001', reason: 'CONNECT_REJECTED', by: 'ME' });
});
