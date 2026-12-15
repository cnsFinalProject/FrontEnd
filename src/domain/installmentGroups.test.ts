import assert from 'node:assert/strict';
import { test } from 'node:test';

import { groupInstallments } from './installmentGroups.ts';

const labels = (groups: { head: { label: string }; children: { label: string }[] }[]) =>
  groups.map((group) => [group.head.label, ...group.children.map((child) => child.label)]);

test('나뉜 회차는 부모 칸 아래로', () => {
  const items = ['3', '2-2', '1', '2', '2-1'].map((label) => ({ label }));
  assert.deepEqual(labels(groupInstallments(items)), [['1'], ['2', '2-1', '2-2'], ['3']]);
});

test('다시 나뉜 회차도 맨 위 부모 칸으로', () => {
  const items = ['2', '2-1', '2-2', '2-2-1', '2-2-2'].map((label) => ({ label }));
  assert.deepEqual(labels(groupInstallments(items)), [['2', '2-1', '2-2', '2-2-1', '2-2-2']]);
});

test('두 자리 회차 「10」, 「2-10」을 숫자 순서로', () => {
  const items = ['10', '2-10', '2', '2-2', '1', '10-1'].map((label) => ({ label }));
  assert.deepEqual(labels(groupInstallments(items)), [['1'], ['2', '2-2', '2-10'], ['10', '10-1']]);
});

test('부모가 목록에 없으면 각자 칸', () => {
  const items = ['1', '2-1', '2-2'].map((label) => ({ label }));
  assert.deepEqual(labels(groupInstallments(items)), [['1'], ['2-1'], ['2-2']]);
});

test('원래 값은 그대로 넘긴다', () => {
  const items = [{ label: '1', amount: 100000 }];
  assert.equal(groupInstallments(items)[0].head, items[0]);
});
