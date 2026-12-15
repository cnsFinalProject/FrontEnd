import assert from 'node:assert/strict';
import { test } from 'node:test';

import { stepProgressLabel, stepProgressValue, stepStates } from './stepStates.ts';

test('지금 칸 앞은 끝, 지금 칸은 current, 뒤는 남은 칸', () => {
  assert.deepEqual(stepStates(4, 2), ['done', 'done', 'current', 'todo']);
  assert.deepEqual(stepStates(4, 0), ['current', 'todo', 'todo', 'todo']);
  assert.deepEqual(stepStates(3, 2), ['done', 'done', 'current']);
});

test('범위 밖 current 는 모두 끝 또는 모두 남음', () => {
  assert.deepEqual(stepStates(4, 4), ['done', 'done', 'done', 'done']);
  assert.deepEqual(stepStates(3, -1), ['todo', 'todo', 'todo']);
  assert.deepEqual(stepStates(0, 0), []);
});

test('칸 수나 번호가 정수가 아니면 막는다', () => {
  assert.throws(() => stepStates(-1, 0), RangeError);
  assert.throws(() => stepStates(2.5, 0), RangeError);
  assert.throws(() => stepStates(4, 1.5), RangeError);
});

test('읽기 도구 진행 값', () => {
  assert.deepEqual(stepProgressValue(4, 2), { min: 0, max: 4, now: 3 });
  assert.deepEqual(stepProgressValue(4, 4), { min: 0, max: 4, now: 4 });
  assert.deepEqual(stepProgressValue(4, 9), { min: 0, max: 4, now: 4 });
  assert.deepEqual(stepProgressValue(3, -1), { min: 0, max: 3, now: 0 });
});

test('읽기 도구 글', () => {
  assert.equal(stepProgressLabel(['연결', '협상', '서명', '송금'], 2), '4단계 중 3단계, 서명');
  assert.equal(stepProgressLabel(['고치기', '확인', '새 차용증'], 3), '3단계 모두 끝남');
  assert.equal(stepProgressLabel(['연결'], -1), '1단계 중 시작 전');
  assert.equal(stepProgressLabel([], 0), '');
});
