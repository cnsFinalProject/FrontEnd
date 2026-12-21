// 약속 카드 읽기 도구 글(peerHeaderLabel). 주인 탁유진(4.5.2, PR #65 코드래빗)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { baseInstallmentList, MOCK_TODAY } from '../../../api/mock/fixtures/contract.ts';
import { detailCard } from '../../../domain/contractDetail.ts';
import { splitBarNotes } from '../../../domain/moneyIn.ts';
import { peerHeaderLabel } from './peerHeaderLabel.ts';

const card = detailCard(baseInstallmentList, 'lender', MOCK_TODAY);
const before = [card.total, '이하린', `${card.remaining} 남음`];
const after = ['상환 중 D-4', card.paidNote];

test('막대 아래 회차 금액이 없으면(약속 상세 F5a, F5c) 예전 글 그대로', () => {
  assert.equal(peerHeaderLabel(card, '이하린'), [...before, ...after].join(', '));
  assert.equal(peerHeaderLabel(card, '이하린', null), [...before, ...after].join(', '));
});

test('들어옴(F6e)은 숨긴 막대 아래 회차 금액을 막대 순서대로 넣는다', () => {
  const notes = splitBarNotes(baseInstallmentList.installments);
  assert.ok(notes, '나눈 회차가 있는 약속');
  const ordered = card.bars.map((bar) => notes[bar.key]).filter(Boolean);
  assert.deepEqual(ordered, ['1회 10만원', '2-1회 7만원', '2-2회 3만원', '3회 10만원']);
  assert.equal(peerHeaderLabel(card, '이하린', notes), [...before, ...ordered, ...after].join(', '));
  // 칸 순서는 notes 객체의 순서가 아니라 막대 순서다
  const shuffled = Object.fromEntries(Object.entries(notes).reverse());
  assert.equal(peerHeaderLabel(card, '이하린', shuffled), [...before, ...ordered, ...after].join(', '));
});

test('회차가 7칸 이상이면 막대 아래 글을 화면에서 빼므로 읽기 글에도 넣지 않는다(PR #65 진성민)', () => {
  const many = { ...card, bars: Array.from({ length: 7 }, (_, index) => ({ ...card.bars[0], key: `k${index}` })) };
  const notes = { k3: '3-1회 5만원' };
  assert.equal(peerHeaderLabel(many, '이하린', notes), [...before, ...after].join(', '));
  // 6칸이면 넣는다
  const six = { ...many, bars: many.bars.slice(0, 6) };
  assert.equal(peerHeaderLabel(six, '이하린', notes), [...before, '3-1회 5만원', ...after].join(', '));
});
