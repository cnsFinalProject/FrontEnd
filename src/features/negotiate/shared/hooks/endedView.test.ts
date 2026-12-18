import assert from 'node:assert/strict';
import { test } from 'node:test';

import { endedView, purgeLine, type EndedInput } from './endedView.ts';

/** 2026-11-19 18:40 (한국 시간) */
const AT = '2026-11-19T09:40:00Z';
const base: EndedInput = { endReason: 'REJECTED', endedByRole: 'BORROWER', turnRole: 'BORROWER', myRole: 'BORROWER', endedAt: AT, peerCall: '도윤' };
const view = (patch: Partial<EndedInput>) => endedView({ ...base, ...patch });

test('F3c r1 내가 거절: 피그마 2029:707, 2029:708 글', () => {
  assert.deepEqual(view({}), {
    screen: 'F3c',
    kind: 'r1',
    lead: '11월 19일 18:40에 내가 거절했고,\n도윤님에게도 알렸어요',
    title: '도윤님과의 협상을\n끝냈어요',
  });
});

test('F3c r2 서명 전 내가 그만둠, r3 내 차례에 24시간 지남', () => {
  const r2 = view({ endReason: 'QUIT' });
  assert.deepEqual(r2, {
    screen: 'F3c',
    kind: 'r2',
    lead: '11월 19일 18:40에 서명 전 약속을\n취소했고, 도윤님에게도 알렸어요',
    title: '도윤님과의 협상을\n끝냈어요',
  });
  const r3 = view({ endReason: 'EXPIRED', endedByRole: null, turnRole: 'BORROWER' });
  assert.deepEqual(r3, { screen: 'F3c', kind: 'r3', lead: '24시간 동안 내가 답하지 않아\n11월 19일 18:40에 끝났어요', title: '도윤님과의 협상이\n끝났어요' });
});

test('내가 「모르는 사람이에요」로 끊음: F3c 틀 + F3f 변형 글(결정 5)', () => {
  const denied = view({ endReason: 'PEER_DENIED' });
  assert.equal(denied?.screen, 'F3c');
  assert.equal(denied?.kind, 'denied');
  assert.equal(denied?.lead, '11월 19일 18:40에\n모르는 사람이라고 끊었어요');
});

test('F3d d1 상대의 안전 멈춤은 이유 없이(기능명세 F-CTR-15)', () => {
  const lender = { myRole: 'LENDER' as const, peerCall: '하린' };
  assert.deepEqual(view({ ...lender, endReason: 'SAFETY_STOP', endedByRole: 'BORROWER' }), {
    screen: 'F3d',
    kind: 'd1',
    lead: '11월 19일 18:40에 협상이 끝났어요',
    title: '하린님과의 협상이\n끝났어요',
  });
});

test('상대의 서명 전 그만둠은 상대의 안전 멈춤과 완전히 같다(차이로 안전 멈춤을 짐작하지 못하게)', () => {
  for (const [myRole, peer] of [['LENDER', 'BORROWER'], ['BORROWER', 'LENDER']] as const) {
    for (const endedAt of [AT, null]) {
      for (const turnRole of ['LENDER', 'BORROWER', null] as const) {
        const same = { myRole, endedByRole: peer, endedAt, turnRole };
        const quit = view({ ...same, endReason: 'QUIT' });
        assert.equal(quit?.kind, 'd1');
        assert.deepEqual(quit, view({ ...same, endReason: 'SAFETY_STOP' }));
      }
    }
  }
});

test('상대가 거절, 연결 끊음은 이유를 보인다(F3f 2029:329, 2029:359 변형 글)', () => {
  const lender = { myRole: 'LENDER' as const, peerCall: '하린', endedByRole: 'BORROWER' as const };
  assert.deepEqual(view({ ...lender, endReason: 'REJECTED' }), {
    screen: 'F3d',
    kind: 'peerRejected',
    lead: '11월 19일 18:40에\n하린님이 거절했어요',
    title: '하린님과의 협상이\n끝났어요',
  });
  assert.equal(view({ ...lender, endReason: 'PEER_DENIED' })?.kind, 'peerDenied');
  assert.equal(view({ ...lender, endReason: 'PEER_DENIED', endedAt: null })?.lead, '하린님이 연결을 끊었어요');
  // 누가 끝냈는지 모르면 이유 없이
  assert.equal(view({ ...lender, endReason: 'REJECTED', endedByRole: null })?.kind, 'd1');
});

test('F3d d2 상대 차례에 24시간 지남, d3 5번 넘김(두 쪽 같은 글)', () => {
  const d2 = view({ myRole: 'LENDER', peerCall: '하린', endReason: 'EXPIRED', endedByRole: null, turnRole: 'BORROWER' });
  assert.equal(d2?.kind, 'd2');
  assert.equal(d2?.lead, '24시간 동안 답이 없어\n11월 19일 18:40에 끝났어요');
  const d3 = view({ endReason: 'COUNTER_LIMIT', endedByRole: null });
  assert.equal(d3?.screen, 'F3d');
  assert.equal(d3?.lead, '협상 횟수 5번을 다 써서\n11월 19일 18:40에 끝났어요');
});

test('내 안전 멈춤은 null(서명 쪽 멈춤 화면), 시각이 없으면 그 부분만 뺀다, 모르는 이유는 d1', () => {
  assert.equal(view({ endReason: 'SAFETY_STOP' }), null);
  assert.equal(view({ endedAt: null })?.lead, '내가 거절했고,\n도윤님에게도 알렸어요');
  assert.equal(view({ endReason: null, endedByRole: null, endedAt: null })?.lead, '협상이 끝났어요');
});

test('지우는 날 줄: 한국 날짜로, 없으면 null', () => {
  assert.equal(purgeLine('2026-12-19T09:40:00Z'), '협상 기록은 12월 19일에 지워져요');
  assert.equal(purgeLine('2026-12-19T15:30:00Z'), '협상 기록은 12월 20일에 지워져요');
  assert.equal(purgeLine(null), null);
});
