// 회차 막대 아래 글 맞추기(barNotes). 주인 탁유진(4.5.2 리뷰, PR #65 진성민)
// 칸 폭은 웹에서 잰 값: 390 폭 약속 카드 막대 줄 315.4(F6e 4칸이면 칸 75.85). 줄 폭은 화면 폭보다 74.6 좁다(360 → 285.4, 320 → 245.4).

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { baseInstallmentList } from '../api/mock/fixtures/contract.ts';
import { barCellWidth, barNotePlan, BAR_NOTE_LIMIT, BAR_NOTE_MIN_SCALE, noteTextWidth, shownBarNotes, splitBarNote } from './barNotes.ts';
import { detailBars } from './contractDetail.ts';
import { splitBarNotes } from './moneyIn.ts';

const GAP = 4;
const FONT = 10;
const rowAt = (screenWidth: number) => screenWidth - 74.6;
const cellAt = (screenWidth: number, bars: number) => barCellWidth(rowAt(screenWidth), bars, GAP);

test('회차가 7칸 이상이면 막대 아래 글을 모두 뺀다(6칸까지는 그대로)', () => {
  const notes = { a: '1회 10만원' };
  assert.equal(BAR_NOTE_LIMIT, 6);
  assert.equal(shownBarNotes(6, notes), notes);
  assert.equal(shownBarNotes(7, notes), null);
  assert.equal(shownBarNotes(12, notes), null);
  assert.equal(shownBarNotes(4, undefined), null);
});

test('칸 폭과 글 폭 어림: 390 폭 4칸은 잰 값(75.85)과 같고, 글 폭은 잰 값보다 조금 크게 잡는다', () => {
  assert.ok(Math.abs(cellAt(390, 4) - 75.85) < 0.01);
  for (const [text, measured] of [
    ['2-1회 7만원', 50.53],
    ['1회 10만원', 46.95],
  ] as const) {
    const estimate = noteTextWidth(text, FONT);
    assert.ok(estimate >= measured && estimate <= measured * 1.1, `${text}: ${estimate}`);
  }
});

test('390 폭 F6e(4칸)은 네 칸 모두 원래 크기 한 줄 그대로(피그마 2321:334~337)', () => {
  const notes: Readonly<Record<string, string>> = splitBarNotes(baseInstallmentList.installments) ?? {};
  const bars = detailBars(baseInstallmentList.installments);
  assert.equal(bars.length, 4);
  assert.equal(Object.keys(notes).length, 4, '나눈 회차가 있는 약속이라 네 칸 모두 글이 있다');
  for (const bar of bars) {
    const note: string = notes[bar.key];
    assert.deepEqual(barNotePlan(note, cellAt(390, bars.length), FONT), { text: note, scale: 1 });
  }
  // 320 폭 4칸도 한 줄에 들어간다
  assert.deepEqual(barNotePlan('2-1회 7만원', cellAt(320, 4), FONT), { text: '2-1회 7만원', scale: 1 });
});

test('6칸까지는 한 줄에 안 들어가면 회차와 금액 사이에서만 줄을 바꾼다(금액 안의 띄어쓰기에서는 끊지 않음)', () => {
  assert.deepEqual(splitBarNote('2-1회 2만 8천원'), ['2-1회', '2만 8천원']);
  assert.deepEqual(barNotePlan('2-1회 7만원', cellAt(360, 6), FONT), { text: '2-1회\n7만원', scale: 1 });
  assert.deepEqual(barNotePlan('2-1회 2만 8천원', cellAt(360, 6), FONT), { text: '2-1회\n2만 8천원', scale: 1 });
});

test('원 단위 긴 금액이 두 줄로도 넓으면 글자를 9 까지 줄이고, 그래도 넘치면 그 칸 글을 뺀다(숫자 중간에서 끊지 않음)', () => {
  const plan = barNotePlan('1회 123,456원', cellAt(360, 6), FONT);
  assert.equal(plan?.text, '1회\n123,456원');
  assert.ok(plan && plan.scale >= BAR_NOTE_MIN_SCALE && plan.scale < 1, `배율 ${plan?.scale}`);
  assert.ok(noteTextWidth('123,456원', FONT * (plan?.scale ?? 1)) <= cellAt(360, 6), '줄인 금액이 칸에 들어간다');
  assert.equal(barNotePlan('1회 123,456원', cellAt(320, 6), FONT), null, '9 보다 작아져야 하면 뺀다');
});

test('칸 폭을 재기 전에는 원래 크기 한 줄, 휴대폰 글자 크기 배율을 곱해 맞춘다', () => {
  assert.deepEqual(barNotePlan('2-1회 7만원', null, FONT), { text: '2-1회 7만원', scale: 1 });
  assert.deepEqual(barNotePlan('2-1회 7만원', 60, FONT), { text: '2-1회 7만원', scale: 1 });
  assert.deepEqual(barNotePlan('2-1회 7만원', 60, FONT, 1.3), { text: '2-1회\n7만원', scale: 1 });
});
