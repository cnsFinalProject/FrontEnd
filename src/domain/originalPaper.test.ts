import assert from 'node:assert/strict';
import { test } from 'node:test';

import { paperAmount, paperBirth, paperDate, paperWon, signerLines, summaryLines } from './originalPaper.ts';

test('요약 회차 줄은 원문 조건에서 뽑는다(피그마 F4c s1)', () => {
  const lines = summaryLines({
    amount: 300_000,
    installments: [
      { label: '1', dueDate: '2027-01-31', amount: 100_000 },
      { label: '2', dueDate: '2027-02-28', amount: 100_000 },
      { label: '3', dueDate: '2027-03-31', amount: 100_000 },
    ],
  });
  assert.deepEqual(
    lines.map(({ name, date, amount }) => [name, date, amount]),
    [
      ['1회차', '1월 31일', '10만 원'],
      ['2회차', '2월 28일', '10만 원'],
      ['3회차', '3월 31일', '10만 원'],
    ],
  );
  assert.equal(new Set(lines.map((line) => line.key)).size, 3);
});

test('원문 표기: 날짜, 생년월일, 금액(한글과 숫자), 원', () => {
  assert.equal(paperDate('2027-01-31'), '2027. 1. 31.');
  assert.equal(paperDate('2027-1-31'), '');
  assert.equal(paperBirth('1999-03-15'), '1999.03.15생');
  assert.equal(paperBirth(''), '');
  assert.equal(paperAmount(300_000), '금 삼십만 원정 (₩300,000)');
  assert.equal(paperAmount(1_250_000), '금 백이십오만 원정 (₩1,250,000)');
  assert.equal(paperAmount(0), '');
  assert.equal(paperWon(100_000), '100,000원');
});

test('서명 상태 줄: 나는 「내 서명 차례」, 상대는 「서명 전」, 서명했으면 「서명했어요」', () => {
  const parties = [
    { role: 'LENDER' as const, name: '박도윤' },
    { role: 'BORROWER' as const, name: '이하린' },
  ];
  assert.deepEqual(
    signerLines(parties, 'LENDER', []).map((line) => [line.label, line.state, line.mine]),
    [
      ['채권자 박도윤', '내 서명 차례', true],
      ['채무자 이하린', '서명 전', false],
    ],
  );
  assert.equal(signerLines(parties, 'LENDER', [{ role: 'BORROWER', signedAt: '2026-12-22T00:00:00Z' }])[1].state, '서명했어요');
});
