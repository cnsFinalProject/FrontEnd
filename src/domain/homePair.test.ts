import assert from 'node:assert/strict';
import { test } from 'node:test';

import { includeChangeFailed, settledPair, type QuerySnapshot } from './homePair.ts';

const ok = <T>(data: T, over: Partial<QuerySnapshot<T>> = {}): QuerySnapshot<T> => ({
  data,
  isPlaceholderData: false,
  isFetching: false,
  isError: false,
  ...over,
});

test('둘 다 지금 조건으로 성공해 끝나면 한 짝으로 바꾼다', () => {
  assert.deepEqual(settledPair(ok('목록'), ok('요약'), true), { list: '목록', summary: '요약', includeCompleted: true });
});

test('목록만 새로 오고 요약은 실패(옛 값 남음)면 앞 짝을 그대로 둔다', () => {
  assert.equal(settledPair(ok('새 목록'), ok('옛 요약', { isError: true }), false), null);
});

test('한쪽이 아직 읽는 중이거나 앞 조건 값을 잠깐 보여 주는 중이면 기다린다', () => {
  assert.equal(settledPair(ok('새 목록'), ok('옛 요약', { isFetching: true }), false), null);
  assert.equal(settledPair(ok('옛 목록', { isPlaceholderData: true, isFetching: true }), ok('새 요약'), true), null);
});

test('값이 하나라도 없으면(처음 불러오기 실패) 짝이 없다', () => {
  assert.equal(settledPair(ok<string | undefined>(undefined, { isError: true }), ok('요약'), false), null);
});

test('다시 시도에서 둘 다 성공하면 새 짝(완납 카드와 잔액 0 이 같이)', () => {
  assert.deepEqual(settledPair(ok({ done: 1 }), ok({ toReceive: 0 }), true), {
    list: { done: 1 },
    summary: { toReceive: 0 },
    includeCompleted: true,
  });
});

test('「완납 포함」 바꾸기 실패: 보이는 조건과 원하는 조건이 다르고, 다 끝났는데 한쪽이라도 실패', () => {
  const done = { isFetching: false, isError: false };
  const failed = { isFetching: false, isError: true };
  assert.equal(includeChangeFailed(false, true, done, failed), true);
  assert.equal(includeChangeFailed(false, true, { ...failed, isFetching: true }, done), false);
  assert.equal(includeChangeFailed(true, true, failed, failed), false);
  assert.equal(includeChangeFailed(null, true, failed, failed), false);
});
