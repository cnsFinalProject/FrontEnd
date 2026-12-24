// 원문 종이의 새 차용증 칸 시험: 서버가 「대체」와 「바뀐 내용」을 줄 때만 그리고, 없으면 처음 차용증과 같다. 주인 탁유진(18번 더함)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { OriginalContent } from '../../types/index.ts';
import { closeScreens, openScreen, query } from '../../features/connect/shared/testing/renderScreen.ts';

const PAPER = { path: 'ui/sign/SignDocument', name: 'SignDocument' };
const person = { birthDate: '1998-01-01', phoneMasked: '010-****-0000', identityVerified: true };
const first: OriginalContent = {
  parties: [
    { role: 'LENDER', name: '가나다', ...person },
    { role: 'BORROWER', name: '라마바', ...person },
  ],
  preamble: '머리 문장',
  articles: [
    { no: 1, title: '차용일과 지급', body: '첫 글' },
    { no: 7, title: '바뀐 내용', body: '' },
  ],
  notes: ['안내'],
  contractDateLine: '계약일 두 사람 서명이 모두 끝난 날',
};
const open = (content: OriginalContent) =>
  openScreen(PAPER, { contractNo: 'L-1', terms: { amount: 80_000, installments: [{ label: '1', dueDate: '2027-03-09', amount: 80_000 }] }, content, signers: [] }, new query.QueryClient());

test.afterEach(() => closeScreens());

test('대체 글과 바뀐 내용이 없으면 그 칸을 그리지 않는다', async () => {
  const screen = await open(first);
  assert.ok(screen.has('첫 글') && screen.has('제7조 (바뀐 내용)'));
  for (const text of ['대체', '전', '후']) assert.equal(screen.has(text), false, text);
});

test('있으면 상자와 표를 그리고, 전에 없던 회차는 「없음」', async () => {
  const changes = { article: 7, rows: [{ label: '2-1', before: '2회차 40,000원', after: '22,000원' }, { label: '2-2', before: null, after: '18,000원' }], note: '3회차는 그대로다.' };
  const screen = await open({ ...first, replaces: '옛 차용증을 대체한다.', changes });
  for (const text of ['대체', '옛 차용증을 대체한다.', '전', '후', '2회차 40,000원', '22,000원', '없음', '18,000원', '3회차는 그대로다.']) assert.ok(screen.has(text), text);
});
