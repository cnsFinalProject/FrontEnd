import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Offer, OfferTerms } from '../../../../types/index.ts';
import { historyPlace, historyView, isPurged, purgedBody, termsRows, type HistoryInput, type OfferBubble } from './historyView.ts';

/** 피그마 이야기: 2026-11-19 이하린 18:31 → 박도윤 18:34 → 18:40 끝 */
const at = (clock: string, day = '19') => new Date(`2026-11-${day}T${clock}:00+09:00`).toISOString();

function terms(amount: number, dates: string[], amounts?: number[]): OfferTerms {
  return {
    amount,
    dueDate: dates[dates.length - 1],
    installments: dates.map((dueDate, i) => ({ seq: i + 1, dueDate, amount: amounts?.[i] ?? amount / dates.length })),
  };
}

function offer(offerId: number, patch: Partial<Offer>): Offer {
  return {
    offerId,
    round: offerId,
    proposerRole: 'BORROWER',
    terms: terms(300_000, ['2027-02-28', '2027-03-31', '2027-04-30']),
    message: null,
    changedFields: [],
    status: 'COUNTERED',
    createdAt: at('18:31'),
    respondedAt: null,
    ...patch,
  };
}

const first = offer(1, { message: '4월 말까지 3번에 나눠 갚을게요' });
const second = offer(2, {
  proposerRole: 'LENDER',
  terms: terms(300_000, ['2027-01-31', '2027-02-28', '2027-03-31']),
  message: '3월 말까지 갚아 주면 좋겠어요',
  status: 'REJECTED',
  createdAt: at('18:34'),
  respondedAt: at('18:40'),
});

const view = (patch: Partial<HistoryInput> = {}) =>
  historyView({
    place: 'ended',
    detail: { myRole: 'LENDER', contractNo: null, endedAt: at('18:40'), offersPurgeAt: '2026-12-19T09:40:00Z' },
    history: { items: [first, second], finalTerms: second.terms },
    peerName: '이하린',
    peerCall: '하린',
    ...patch,
  });
const bubbles = (result: ReturnType<typeof view>) => result.entries.filter((entry): entry is OfferBubble => entry.kind === 'offer');
const marks = (result: ReturnType<typeof view>) => result.entries.flatMap((entry) => (entry.kind === 'mark' ? [`${entry.text} ${entry.time}`] : []));

test('끝난 협상(피그마 1258:46295): 머리, 대화 줄, 마지막 조건, 지우는 날', () => {
  const result = view();
  assert.deepEqual(result.lead, { name: '이하린', text: '님과 주고받은 조건' });
  assert.equal(result.title, '제안이 2번\n오갔어요');
  assert.equal(result.foot, '11월 19일 18:40에 끝났어요');
  assert.deepEqual(result.entries.map((entry) => entry.kind), ['day', 'offer', 'offer', 'mark']);
  assert.deepEqual(bubbles(result).map(({ mine, title, who, time }) => [mine, title, who, time]), [
    [false, '1차 제안', '이하린', '18:31'],
    [true, '2차 역제안', '나', '18:34'],
  ]);
  assert.deepEqual(bubbles(result)[1].rows, [
    { label: '빌릴 돈', lines: ['30만 원'], before: null },
    { label: '갚을 기한', lines: ['3월 31일'], before: '4월 30일' },
    { label: '나눠 갚기', lines: ['3번, 10만 원씩'], before: null },
    { label: '회차 날짜', lines: ['1월 31일', '2월 28일', '3월 31일'], before: '2월 28일, 3월 31일, 4월 30일' },
  ]);
  assert.deepEqual(marks(result), ['협상이 끝났어요 18:40']);
  assert.deepEqual([result.final?.title, result.final?.by, result.final?.tag, result.final?.amount, result.final?.summary], [
    '마지막 조건',
    '나 2차 역제안',
    '합의 안 됨',
    '30만 원',
    '3월 31일까지 3번',
  ]);
  assert.deepEqual(result.final?.lines[0], { name: '1회차', date: '1월 31일', amount: '10만 원' });
  assert.equal(result.note, '두 분만 볼 수 있어요. 협상 기록은 12월 19일에 지워져요');
});

test('빌리는 사람이 보면 좌우만 바뀐다', () => {
  const result = view({ detail: { myRole: 'BORROWER', contractNo: null, endedAt: at('18:40') }, peerName: '박도윤', peerCall: '도윤' });
  assert.deepEqual(bubbles(result).map(({ mine, who }) => [mine, who]), [
    [true, '나'],
    [false, '박도윤'],
  ]);
  assert.equal(result.final?.by, '박도윤 2차 역제안');
  assert.equal(result.note, '두 분만 볼 수 있어요');
});

test('맺은 약속(피그마 2032:23): 합의 줄과 문서번호, 지우는 날과 끝 줄은 없다', () => {
  const accepted = { ...second, status: 'ACCEPTED' as const, respondedAt: at('18:36') };
  const result = view({
    place: 'agreed',
    detail: { myRole: 'LENDER', contractNo: 'L-20261119-0042' },
    history: { items: [first, accepted], finalTerms: null },
  });
  assert.equal(result.title, '2번 오가고\n합의했어요');
  assert.equal(result.foot, '11월 19일 18:36 합의');
  assert.deepEqual(marks(result), ['이하린님이 합의했어요 18:36']);
  assert.deepEqual([result.final?.title, result.final?.by, result.final?.tag], ['합의한 조건', null, '차용증 L-20261119-0042']);
  assert.equal(result.note, '두 분만 볼 수 있어요');
});

test('합의한 뒤 서명 전에 끝나면 「합의 안 됨」이라고 하지 않고 합의 줄도 남긴다', () => {
  const accepted = { ...second, status: 'ACCEPTED' as const, respondedAt: at('18:36') };
  const result = view({ history: { items: [first, accepted], finalTerms: accepted.terms } });
  assert.deepEqual(marks(result), ['이하린님이 합의했어요 18:36', '협상이 끝났어요 18:40']);
  assert.equal(result.final?.tag, '서명 전에 끝남');
});

test('내가 거둔 제안은 남고 상대가 거둔 제안은 보이지 않는다. 횟수와 마지막 조건에는 둘 다 넣지 않는다', () => {
  const mine = offer(8, { round: 2, proposerRole: 'LENDER', status: 'WITHDRAWN', createdAt: at('18:33'), terms: terms(300_000, ['2027-01-31', '2027-02-28']) });
  const theirs = offer(9, { round: 3, status: 'WITHDRAWN', createdAt: at('18:38'), terms: terms(990_000, ['2027-08-31']) });
  const result = view({ history: { items: [first, mine, second, theirs] } });
  assert.deepEqual(bubbles(result).map(({ title }) => title), ['1차 제안', '거둔 역제안', '2차 역제안']);
  assert.deepEqual(bubbles(result)[1].withdrawn, { summary: '30만 원, 2월 28일까지 2번', note: '보냈다가 거뒀어요. 하린님에게는 보이지 않아요' });
  assert.equal(JSON.stringify(result).includes('99만'), false);
  assert.equal(result.title, '제안이 2번\n오갔어요');
  // 바뀐 칸은 거둔 제안이 아니라 1차와 비교한다
  assert.equal(bubbles(result)[2].rows[1].before, '4월 30일');
  assert.equal(result.final?.by, '나 2차 역제안');
});

test('첫 제안을 거두고 다시 보낸 것은 역제안이 아니다', () => {
  const withdrawn = offer(1, { status: 'WITHDRAWN' });
  const again = offer(2, { round: 1, status: 'REJECTED', createdAt: at('18:35') });
  const result = view({ detail: { myRole: 'BORROWER', contractNo: null }, history: { items: [withdrawn, again] } });
  assert.deepEqual(bubbles(result).map(({ title }) => title), ['거둔 제안', '1차 제안']);
});

test('다음 날 끝나면 끝 줄 앞에 날짜 줄이 하나 더 붙는다', () => {
  const result = view({ detail: { myRole: 'LENDER', contractNo: null, endedAt: at('18:34', '20') } });
  assert.deepEqual(result.entries.flatMap((entry) => (entry.kind === 'day' ? [entry.text] : [])), ['11월 19일', '11월 20일']);
});

test('회차 금액이 다르면 날짜 칸에 금액을 같이 적고, 금액만 바뀌어도 바뀜으로 본다', () => {
  const dates = ['2027-02-28', '2027-03-31', '2027-04-30'];
  const uneven = offer(2, { terms: terms(300_000, dates, [50_000, 50_000, 200_000]) });
  const rows = termsRows(uneven, first);
  assert.deepEqual(rows[2], { label: '나눠 갚기', lines: ['3번, 회차마다 달라요'], before: '3번, 10만 원씩' });
  assert.deepEqual(rows[3], { label: '회차 날짜', lines: ['2월 28일 5만 원', '3월 31일 5만 원', '4월 30일 20만 원'], before: '2월 28일, 3월 31일, 4월 30일' });
});

test('해만 다른 기한도 바뀜으로 보인다', () => {
  const later = offer(2, { terms: terms(300_000, ['2028-02-28', '2028-03-31', '2028-04-30']) });
  assert.deepEqual(termsRows(later, first)[1], { label: '갚을 기한', lines: ['2028년 4월 30일'], before: '4월 30일' });
});

test('서버 마지막 조건이 마지막 제안과 다르면 누구 제안인지 적지 않고, 비어 있으면 마지막 제안을 쓴다', () => {
  assert.equal(view({ history: { items: [first, second], finalTerms: first.terms } }).final?.by, null);
  assert.equal(view({ history: { items: [first, second] } }).final?.summary, '3월 31일까지 3번');
});

test('오간 제안 없이 끝난 협상', () => {
  const result = view({ history: { items: [], finalTerms: null } });
  assert.equal(result.title, '오간 제안이\n없어요');
  assert.equal(result.lead.text, '님과의 협상이에요');
  assert.equal(result.final, null);
  assert.deepEqual(marks(result), ['협상이 끝났어요 18:40']);
});

test('시각이 없거나 읽을 수 없으면 그 글만 뺀다', () => {
  const result = view({ detail: { myRole: 'LENDER', contractNo: null, endedAt: null }, history: { items: [{ ...first, createdAt: 'x' }] } });
  assert.equal(result.foot, null);
  assert.deepEqual(result.entries.map((entry) => entry.kind), ['offer', 'mark']);
  assert.equal(bubbles(result)[0].time, null);
});

test('기록을 여는 자리: 끝남, 맺은 약속, 그 밖은 다른 주소', () => {
  const place = (status: Parameters<typeof historyPlace>[0]['status'], endReason: Parameters<typeof historyPlace>[0]['endReason'] = null) => historyPlace({ status, endReason });
  assert.equal(place('ENDED', 'REJECTED'), 'ended');
  for (const status of ['CONCLUDED', 'DISBURSING', 'REPAYING', 'COMPLETED'] as const) assert.equal(place(status), 'agreed', status);
  assert.equal(place('CANCELLED', 'UNSENT_24H'), 'agreed');
  assert.equal(place('CANCELLED', 'CONNECT_REJECTED'), 'contract');
  assert.equal(place('SIGNING'), 'sign');
  for (const status of ['NEGOTIATING', 'WAITING_PEER', 'PEER_JOINED', 'PEER_CONFIRMED'] as const) assert.equal(place(status), 'negotiate', status);
});

test('지우는 날이 지났는지와 a1 글', () => {
  const purge = '2026-12-19T09:40:00Z';
  assert.equal(isPurged(purge, Date.parse(purge) - 1), false);
  assert.equal(isPurged(purge, Date.parse(purge)), true);
  assert.equal(isPurged(null, Date.now()), false);
  assert.equal(purgedBody(purge), '끝난 협상 기록은 30일이 지나면 지워요.\n12월 19일에 지웠어요.');
});
