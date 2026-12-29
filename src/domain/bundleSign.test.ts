// 묶음 서명의 판단과 글(domain/bundleSign.ts). 주인 탁유진(27번)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChangeBatchItem, ContractDetail } from '../types/index.ts';
import { batchSignedToast, batchSignStage, paperTurn, readingLabel, readPapersTitle, readyToSign, signBlockReason, signDueNote, signListNote, signListTitle, unsavedLine, viewOfTurn } from './bundleSign.ts';

const item = (contractId: number, over: Partial<ChangeBatchItem> = {}): ChangeBatchItem =>
  ({ contractId, lenderName: contractId === 1 ? '박도윤' : '정유나', status: 'ACCEPTED', signed: true, ...over }) as ChangeBatchItem;
const batch = (items = [item(1), item(2)], status: 'OPEN' | 'CONFIRMED' | 'CANCELLED' = 'OPEN') => ({ status, items });
const detail = (over: object = {}) =>
  ({ contractId: 1, myRole: 'BORROWER', myAction: 'SIGN_CHANGE', document: { version: 1, signatures: [] }, pendingChange: { batchId: 9, status: 'ACCEPTED' }, ...over }) as unknown as ContractDetail;
const signedPaper = { version: 2, signatures: [{ role: 'LENDER', signedAt: '2027-03-01T00:00:00Z' }, { role: 'BORROWER', signedAt: '2027-03-01T01:00:00Z' }] };

test('내가 서명할 차례는 모두 수락하고 상대 서명도 모두 끝난 묶음뿐', () => {
  assert.equal(readyToSign(batch()), true);
  assert.equal(readyToSign(batch([item(1), item(2, { signed: false })])), false);
  assert.equal(readyToSign(batch([item(1), item(2, { status: 'PENDING', signed: false })])), false);
  assert.equal(readyToSign(batch(undefined, 'CANCELLED')), false);
  assert.equal(readyToSign(undefined), false);
});

test('한 장의 차례: 할 일, 새 판의 내 서명, 갚는 날에 온 REPAY 도 서명한 것으로', () => {
  assert.equal(paperTurn(batch(), 9, detail(), 2), 'sign');
  assert.equal(paperTurn(batch(), 9, detail({ document: signedPaper, myAction: 'WAIT_CHANGE' }), 2), 'signed');
  assert.equal(paperTurn(batch(), 9, detail({ document: signedPaper }), 2), 'signed', '서명 목록이 할 일보다 먼저');
  assert.equal(paperTurn(batch(), 9, detail({ myAction: 'REPAY' }), 2), 'signed');
  assert.equal(paperTurn(batch(), 9, detail({ myAction: 'WAIT_CHANGE' }), null), 'signed', '판을 몰라도');
});

test('묶음의 signed 는 상대 서명이다: 내 차례가 되기 전의 WAIT_CHANGE 나 못 읽은 묶음은 서명한 것이 아니다', () => {
  const waiting = batch([item(1), item(2, { signed: false })]);
  assert.equal(paperTurn(waiting, 9, detail({ myAction: 'WAIT_CHANGE' }), 2), 'waiting');
  assert.equal(paperTurn(undefined, 9, detail({ myAction: 'WAIT_CHANGE' }), 2), null);
  assert.equal(paperTurn(batch(), 9, detail({ pendingChange: { batchId: 9, status: 'PENDING' } }), 2), 'waiting', '수락 취소');
  assert.equal(paperTurn(batch(), 9, detail({ pendingChange: { batchId: 10, status: 'ACCEPTED' } }), 2), null, '다른 묶음');
  assert.equal(paperTurn(batch(), 9, undefined, 2), null);
  assert.equal(paperTurn(batch(undefined, 'CONFIRMED'), 9, undefined, null), 'applied');
  assert.equal(paperTurn(batch(undefined, 'CANCELLED'), 9, detail(), 2), 'ended');
});

test('묶음에서 상대가 모두 서명한 것을 보기 전에 읽은 상세의 WAIT_CHANGE 는 내 서명으로 짐작하지 않는다', () => {
  const old = { old: true };
  assert.equal(paperTurn(batch(), 9, detail({ myAction: 'WAIT_CHANGE' }), 2, old), null);
  assert.equal(paperTurn(batch(), 9, detail({ myAction: 'REPAY' }), null, old), null);
  assert.equal(paperTurn(batch(), 9, detail(), 2, old), 'sign', '내 차례라고 한 것은 그대로');
  assert.equal(paperTurn(batch(), 9, detail({ document: signedPaper, myAction: 'WAIT_CHANGE' }), 2, old), 'signed', '새 판에 내 서명이 보이면 그대로');
});

test('서버가 이미 서명했다고 답한 판: 상세가 아직 내 차례라고 해도 서명한 것. 다른 판, 다른 요청, 다시 수락한 것에는 쓰지 않는다', () => {
  const change = { batchId: 9, changeId: 7, status: 'ACCEPTED', answeredAt: '2027-03-01T00:00:00Z' };
  const saved = { version: 2, changeId: 7, answeredAt: change.answeredAt };
  const turn = (over: object = {}, pendingChange: object = change) => paperTurn(batch(), 9, detail({ pendingChange }), 2, { saved: { ...saved, ...over } });
  assert.equal(turn(), 'signed');
  assert.equal(paperTurn(batch(), 9, detail({ pendingChange: change }), null, { saved }), 'signed', '판을 모르면 요청과 수락으로');
  assert.equal(turn({ version: 3 }), 'sign');
  assert.equal(turn({ changeId: 8 }), 'sign');
  assert.equal(turn({}, { ...change, answeredAt: '2027-03-01T05:00:00Z' }), 'sign', '수락을 취소했다가 다시 수락함');
  for (const answeredAt of [null, undefined]) assert.equal(turn({}, { ...change, answeredAt }), 'sign', '수락한 때를 모르면 서버에 다시 확인한다');
  assert.equal(turn({}, { ...change, status: 'PENDING' }), 'waiting');
});

test('묶음 전체의 차례', () => {
  assert.equal(batchSignStage(batch(), ['sign', 'sign']), 'sign');
  assert.equal(batchSignStage(batch(), ['signed', 'sign']), 'sign', '한 장만 서명');
  assert.equal(batchSignStage(batch(), ['signed', 'signed']), 'signed');
  assert.equal(batchSignStage(batch(), ['signed', null]), null);
  assert.equal(batchSignStage(batch(), ['sign', 'waiting']), 'wait');
  assert.equal(batchSignStage(batch([item(1), item(2, { signed: false })]), ['sign', 'waiting']), 'wait');
  assert.equal(batchSignStage(batch(undefined, 'CONFIRMED'), []), 'applied');
  assert.equal(batchSignStage(batch(undefined, 'CANCELLED'), []), 'ended');
  assert.equal(batchSignStage(undefined, []), null);
  assert.deepEqual([viewOfTurn('sign'), viewOfTurn('waiting'), viewOfTurn(null)], ['sign', 'respond', null]);
});

test('글은 약속 수에 맞춘다(한 장, 두 장, 세 장)', () => {
  assert.equal(signListTitle('sign', [], 2, 2), '새 차용증 두 장에\n서명해 주세요');
  assert.equal(signListTitle('sign', [], 3, 3), '새 차용증 세 장에\n서명해 주세요');
  assert.equal(signListTitle('sign', [], 3, 2), '남은 두 장에\n서명해 주세요');
  assert.equal(signListTitle('sign', [], 1, 1), '새 차용증에\n서명해 주세요');
  assert.equal(readingLabel(0, 2, '도윤님'), '원문 1/2, 도윤님');
  assert.equal(readingLabel(0, 1, '도윤님'), '도윤님 약속');
  assert.equal(readPapersTitle(3), '새 차용증 원문 세 장');
  assert.equal(unsavedLine(3, 1), '두 장은 서명했고, 남은 한 장은 아직이에요.');
  assert.equal(unsavedLine(2, 2), '서명이 아직 저장되지 않았어요.');
  assert.equal(batchSignedToast(3).sub, '세 약속 모두 새 차용증이 됐어요');
  assert.match(signDueNote(3), /^지나면 세 약속 모두/);
  for (const text of [signDueNote(2), signListNote(2), signListTitle('sign', [], 2, 1)]) assert.doesNotMatch(text, /·/);
});

test('말풍선과 버튼 위 줄: 상태마다 무엇을, 누구를 기다리는지. 같은 문장이 두 번 나오지 않는다', () => {
  const silent = { status: 'PENDING', signed: false } as const;
  const both = (stage: Parameters<typeof signBlockReason>[0], items: ChangeBatchItem[]) => [signListTitle(stage, items, items.length, 1), signBlockReason(stage, items)];
  const cases: [Parameters<typeof signBlockReason>[0], ChangeBatchItem[], string, string | null][] = [
    ['sign', [item(1), item(2)], '남은 한 장에\n서명해 주세요', null],
    ['wait', [item(1), item(2, { signed: false })], '서명을\n기다려요', '유나님 서명을 기다리고 있어요'],
    ['wait', [item(1, { signed: false }), item(2, { signed: false })], '서명을\n기다려요', '두 분 서명을 기다리고 있어요'],
    ['wait', [item(1, silent), item(2)], '답을 기다려요', '도윤님 답을 기다리고 있어요'],
    ['wait', [item(1, silent), item(2, { signed: false })], '답을 기다려요', '도윤님 답을 기다리고 있어요'],
    ['wait', [item(1, silent), item(2, silent)], '답을 기다려요', '두 분 답을 기다리고 있어요'],
    ['wait', [item(1), item(2)], '최신 내용을\n확인하고 있어요', null],
    ['signed', [item(1), item(2)], '새 일정으로\n바꾸고 있어요', '모두 서명했어요'],
    ['applied', [item(1), item(2)], '새 일정으로\n바꾸고 있어요', '모두 서명했어요'],
    [null, [item(1), item(2)], '최신 내용을\n확인하고 있어요', null],
  ];
  for (const [stage, items, title, reason] of cases) assert.deepEqual(both(stage, items), [title, reason], `${stage} ${title}`);
});
