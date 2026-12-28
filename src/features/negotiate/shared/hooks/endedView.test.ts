import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type EndedInput, type EndedView, endedView, purgeNote, type ReasonView } from './endedView.ts';

/** 2026-11-19 18:40 (한국 시간) */
const AT = '2026-11-19T09:40:00Z';
/** 도윤이 11월 18일 18:40 에 보낸 역제안 */
const DOYUN_COUNTER = { proposerRole: 'LENDER', round: 2, status: 'EXPIRED', createdAt: '2026-11-18T09:40:00Z' } as const;
/** 이하린(빌리는 사람) 화면, 상대 박도윤 */
const base: EndedInput = {
  endReason: 'REJECTED',
  endedByRole: 'BORROWER',
  turnRole: 'BORROWER',
  latestOffer: DOYUN_COUNTER,
  myRole: 'BORROWER',
  endedAt: AT,
  peerName: '박도윤',
  peerCall: '도윤',
};
const view = (patch: Partial<EndedInput>) => endedView({ ...base, ...patch });
/** 박도윤(빌려주는 사람) 화면, 상대 이하린(피그마 F3f) */
const LENDER = { myRole: 'LENDER', peerName: '이하린', peerCall: '하린', endedByRole: 'BORROWER' } as const;
const lender = (patch: Partial<EndedInput>) => view({ ...LENDER, ...patch });
const reasonOf = (found: EndedView | null) => (found as ReasonView).reason;

test('F3c r1 내가 거절: 피그마 2029:707, 2029:708 글', () => {
  assert.deepEqual(view({}), {
    screen: 'F3c',
    kind: 'r1',
    lead: '11월 19일 18:40에 내가 거절했고,\n도윤님 화면에도 보여요',
    title: '도윤님과의 협상을\n끝냈어요',
  });
});

test('F3c r3 내 차례에 24시간 지남', () => {
  const r3 = view({ endReason: 'EXPIRED', endedByRole: null });
  assert.deepEqual(r3, { screen: 'F3c', kind: 'r3', lead: '24시간 동안 내가 답하지 않아\n11월 19일 18:40에 끝났어요', title: '도윤님과의 협상이\n끝났어요' });
});

test('F3f s1 상대 차례에 24시간 지남: 피그마 1258:46433 글', () => {
  assert.deepEqual(lender({ endReason: 'EXPIRED', endedByRole: null }), {
    screen: 'F3f',
    kind: 'expired',
    otter: 'peek',
    lead: { kind: 'person', name: '이하린', text: '님이 답하지 않았어요' },
    title: '24시간이 지나\n협상이 끝났어요',
    foot: '11월 19일 18:40에 끝났어요',
    reason: { icon: 'clock', title: '24시간 동안 답이 없었어요', sentSub: '11월 18일 18:40에 보낸 역제안' },
    step: 1,
  });
});

test('24시간 지남: 답을 기다리던 제안을 받은 쪽으로 고르고, 그런 제안이 없으면 누구인지 적지 않는다', () => {
  const expired = { endReason: 'EXPIRED', endedByRole: null, turnRole: null } as const;
  assert.equal(lender(expired)?.kind, 'expired');
  assert.equal(view(expired)?.kind, 'r3');
  const unknown = { screen: 'F3d', kind: 'd2', lead: '24시간 동안 답이 없어\n11월 19일 18:40에 끝났어요', title: '하린님과의 협상이\n끝났어요' };
  assert.equal(lender({ ...expired, latestOffer: { ...DOYUN_COUNTER, status: 'PROPOSED' } })?.kind, 'expired');
  // 답할 제안이 없었으면 차례가 누구든 같은 글(제안 전, 누가 거뒀든, 합의를 푼 뒤, 차례와 제안이 어긋남)
  for (const turnRole of ['LENDER', 'BORROWER', null] as const) {
    assert.deepEqual(lender({ ...expired, turnRole, latestOffer: null }), unknown);
    for (const proposerRole of ['LENDER', 'BORROWER'] as const) {
      for (const status of ['WITHDRAWN', 'ACCEPTED'] as const) {
        assert.deepEqual(lender({ ...expired, turnRole, latestOffer: { ...DOYUN_COUNTER, proposerRole, status } }), unknown);
      }
    }
  }
  assert.deepEqual(lender({ ...expired, turnRole: 'LENDER' }), unknown);
});

test('F3f s2 역제안 5번 넘김: 피그마 2029:23 글, 이유 타일 없음, 두 쪽 같은 글', () => {
  const limit = { endReason: 'COUNTER_LIMIT', endedByRole: null } as const;
  assert.deepEqual(lender(limit), {
    screen: 'F3f',
    kind: 'counterLimit',
    otter: 'scratchSweat',
    lead: { kind: 'note', text: '역제안 5번을 다 썼어요' },
    title: '약속이\n깨졌어요',
    foot: '11월 19일 18:40에 끝났어요',
    reason: null,
    step: 1,
  });
  assert.deepEqual(view(limit), lender(limit));
});

test('F3f 상대가 거절, 상대가 연결 끊음: 피그마 2029:57, 2029:91 글', () => {
  const rejected = lender({ latestOffer: { ...DOYUN_COUNTER, status: 'REJECTED' } });
  assert.deepEqual(rejected, {
    screen: 'F3f',
    kind: 'peerRejected',
    otter: 'comfort',
    lead: { kind: 'person', name: '이하린', text: '님이 거절했어요' },
    title: '협상이\n끝났어요',
    foot: '11월 19일 18:40에 끝났어요',
    reason: { icon: 'cross', title: '하린님이 거절했어요', sentSub: '11월 18일 18:40에 보낸 역제안' },
    step: 1,
  });
  const denied = lender({ endReason: 'PEER_DENIED' }) as ReasonView;
  assert.equal(denied.kind, 'peerDenied');
  assert.deepEqual(denied.lead, { kind: 'person', name: '이하린', text: '님이 연결을 끊었어요' });
  assert.deepEqual(denied.reason, { icon: 'unlink', title: '하린님이 연결을 끊었어요', sub: '협상 중에 끊으면 바로 끝나요' });
  // 누가 끝냈는지 모르면 이유 없이
  assert.equal(lender({ endedByRole: null })?.kind, 'd1');
  assert.equal(lender({ endReason: 'PEER_DENIED', endedByRole: null })?.kind, 'd1');
});

test('F3f 내가 연결 끊음, 내가 서명 전에 그만둠: 피그마 2029:125, 2029:193 글. 그만둠만 진행바 3 서명', () => {
  const denied = view({ endReason: 'PEER_DENIED' }) as ReasonView;
  assert.deepEqual([denied.kind, denied.lead, denied.title, denied.step], ['iDenied', { kind: 'note', text: '내가 연결을 끊었어요' }, '협상을\n끝냈어요', 1]);
  assert.deepEqual(denied.reason, { icon: 'unlink', title: '모르는 사람이라고 끊었어요', sub: '도윤님 화면에는 끊었다고만 보여요' });
  const quit = view({ endReason: 'QUIT' }) as ReasonView;
  assert.deepEqual([quit.kind, quit.lead, quit.title, quit.step], ['iQuit', { kind: 'note', text: '내가 그만뒀어요' }, '서명 전에\n그만뒀어요', 2]);
  assert.deepEqual(quit.reason, { icon: 'pause', title: '서명 전에 내가 그만뒀어요', sub: '도윤님 화면에는 끝났다고만 보여요' });
});

test('이유 타일의 보낸 제안 줄: 첫 제안이면 「제안」, 내 제안이 아니거나 거뒀거나 시각이 없으면 뺀다', () => {
  const sub = (latestOffer: EndedInput['latestOffer']) => reasonOf(lender({ latestOffer }))?.sentSub;
  assert.equal(sub({ ...DOYUN_COUNTER, round: 1 }), '11월 18일 18:40에 보낸 제안');
  assert.equal(sub({ ...DOYUN_COUNTER, proposerRole: 'BORROWER' }), undefined);
  assert.equal(sub({ ...DOYUN_COUNTER, status: 'WITHDRAWN' }), undefined);
  assert.equal(sub({ ...DOYUN_COUNTER, createdAt: '' }), undefined);
  assert.equal(sub(null), undefined);
});

test('F3d d1 상대의 안전 멈춤은 이유 없이(기능명세 F-CTR-15)', () => {
  assert.deepEqual(lender({ endReason: 'SAFETY_STOP' }), {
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
        // 이유 타일이나 「그만뒀어요」 글이 붙지 않는다
        assert.deepEqual(Object.keys(quit ?? {}).sort(), ['kind', 'lead', 'screen', 'title']);
        assert.equal(JSON.stringify(quit).includes('그만'), false);
      }
    }
  }
});

test('내 안전 멈춤은 null(서명 쪽 멈춤 화면), 시각이 없으면 그 부분만 뺀다, 모르는 이유는 d1', () => {
  assert.equal(view({ endReason: 'SAFETY_STOP' }), null);
  const lead = (found: EndedView | null) => found?.lead;
  assert.equal(lead(view({ endedAt: null })), '내가 거절했고,\n도윤님 화면에도 보여요');
  assert.equal((lender({ endedAt: null }) as ReasonView).foot, null);
  assert.equal(lead(view({ endReason: null, endedByRole: null, endedAt: null })), '협상이 끝났어요');
});

test('지우는 날 줄: 한국 날짜로, 그때가 되면 「지워졌어요」, 없으면 null', () => {
  const end = Date.parse('2026-12-19T09:40:00Z');
  assert.deepEqual(purgeNote('2026-12-19T09:40:00Z', end - 1), { text: '협상 기록은 12월 19일에 지워져요', purged: false });
  assert.deepEqual(purgeNote('2026-12-19T09:40:00Z', end), { text: '협상 기록이 지워졌어요', purged: true });
  assert.equal(purgeNote('2026-12-19T15:30:00Z', end)?.text, '협상 기록은 12월 20일에 지워져요');
  assert.equal(purgeNote(null, end), null);
});
