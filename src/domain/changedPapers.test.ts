// 7d 「약속 문서」 카드와 7n 새 차용증 보기의 셈 확인. 주인 진성민(4.6.4, 4.6.12)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChangeRequest, DocumentItem, DocumentList } from '../types/index.ts';
import { changedLedger, changedPapers, changeOf, hasChangedPaper, type LedgerRow, newPaperTitle, paperName, replacedText, replacesText, signedPapers } from './changedPapers.ts';

const paper = (version: number, patch: Partial<DocumentItem> = {}) =>
  ({ documentId: version, kind: 'SIGNED', version, docNo: `L-${version}`, verifyCode: `BR-${version}`, signedAt: `2027-02-1${version}T09:20:00+09:00`, status: 'READY', changeId: null, superseded: true, ...patch }) as DocumentItem;
const change = { changeId: 7, requesterRole: 'BORROWER', createdAt: '2027-02-10T20:14:00+09:00', answeredAt: '2027-02-11T09:12:00+09:00' } as ChangeRequest;
const names = { LENDER: '박도윤', BORROWER: '이하린' };
const list = (items: DocumentItem[]) => ({ items, signatureRecord: null }) as unknown as DocumentList;

test('지금 판이 맨 앞이고 대체된 판은 새것부터. 제안과 수락은 이번 요청으로 만든 판에만 붙는다', () => {
  const papers = changedPapers(list([paper(1), paper(2), paper(3, { superseded: false, changeId: 7 })]), change, names);
  assert.deepEqual(papers.map(({ version, live }) => [version, live]), [[3, true], [2, false], [1, false]]);
  assert.deepEqual(papers[0].lines.slice(0, 2), [{ label: '제안', value: '이하린, 2월 10일 20:14' }, { label: '수락', value: '박도윤, 2월 11일 09:12' }]);
  assert.deepEqual(papers[1].lines, []);
  assert.doesNotMatch(JSON.stringify(papers), /문서확인번호|BR-/);
});

test('빌려준 사람이 보낸 요청이면 이름이 바뀌고, 모르는 값의 줄과 서명 전 문서는 없다', () => {
  const papers = changedPapers(list([paper(1), paper(2, { superseded: false, changeId: 7, verifyCode: null }), paper(3, { signedAt: null })]), { ...change, requesterRole: 'LENDER', answeredAt: null }, names);
  assert.equal(papers.length, 2);
  assert.deepEqual(papers[0].lines, [{ label: '제안', value: '박도윤, 2월 10일 20:14' }]);
});

test('판 번호가 더 높아도 지금 효력이 있는 판을 맨 앞에 둔다', () => {
  assert.deepEqual(signedPapers([paper(1), paper(3), paper(2, { superseded: false })]).map(({ version }) => version), [2, 3, 1]);
});

const three = signedPapers([paper(1), paper(2, { changeId: 6 }), paper(3, { superseded: false, changeId: 7 }), paper(4, { signedAt: null })]);

test('바꾼 적이 없는 차용증 한 장이면 7n 이 아니다. 판 이름은 두 판이면 이전, 셋부터는 처음과 몇 번째', () => {
  assert.equal(hasChangedPaper([paper(1, { superseded: false })]), false);
  assert.equal(hasChangedPaper([paper(2, { superseded: false, changeId: 7 })]), true);
  assert.deepEqual(three.map((item) => paperName(three, item)), ['새 차용증', '2번째 차용증', '처음 차용증']);
  const two = signedPapers([paper(1), paper(2, { superseded: false, changeId: 7 })]);
  assert.deepEqual(two.map((item) => paperName(two, item)), ['새 차용증', '이전 차용증']);
});

test('대체한 때와 대체된 때는 바로 옆 판의 서명 시각이다. 모르면 때를 말하지 않는다', () => {
  assert.deepEqual(replacesText(three, three[0]), { lead: '2027년 2월 12일 두 사람이 서명한', docNo: 'L-2', rest: '는 2월 13일 09:20부터 효력이 없어요' });
  assert.equal(replacesText(three, three[1])?.rest, '은 2월 12일 09:20부터 효력이 없어요');
  assert.equal(replacesText(three, three[2]), null);
  assert.equal(replacedText(three, three[1]), '2월 13일 09:20부터 대체됐어요');
  assert.equal(replacedText(three, three[2]), '2월 12일 09:20부터 대체됐어요');
  assert.equal(replacedText([paper(1)], paper(1)), '새 차용증으로 대체됐어요');
  // 서버가 앞 판을 대체됐다고 하지 않았으면 효력이 없다고 말하지 않는다
  const kept = [paper(2, { superseded: false, changeId: 7 }), paper(1, { superseded: false })];
  assert.equal(replacesText(kept, kept[0]), null);
});

const line = (label: string, dueDate: string, amount: number, status: LedgerRow['status'] = 'SCHEDULED'): LedgerRow => ({ label, dueDate, amount, status });
const plan = { before: [line('2', '2027-02-28', 100_000), line('3', '2027-03-31', 100_000)], after: [line('2-1', '2027-02-28', 50_000), line('2-2', '2027-03-15', 50_000), line('3', '2027-03-31', 100_000)] } as unknown as ChangeRequest;

test('머리는 무엇을 바꿨는지 말하고, 요청을 모르면 문서 목록의 종류로만 말한다', () => {
  assert.equal(newPaperTitle(plan, { changeType: null }), '2회차를 나눈\n새 차용증이에요');
  assert.equal(newPaperTitle({ ...plan, after: [line('2', '2027-03-05', 100_000), line('3', '2027-03-31', 100_000)] as ChangeRequest['after'] }, { changeType: null }), '2회차를 미룬\n새 차용증이에요');
  assert.equal(newPaperTitle({ ...plan, after: [line('2', '2027-03-05', 100_000), line('3', '2027-04-30', 100_000)] as ChangeRequest['after'] }, { changeType: null }), '일정을 바꾼\n새 차용증이에요');
  assert.equal(newPaperTitle(null, { changeType: 'SPLIT' }), '회차를 나눈\n새 차용증이에요');
  assert.equal(newPaperTitle(null, { changeType: null }), '일정을 바꾼\n새 차용증이에요');
});

test('이력의 새 일정이 차용증의 조건과 다르면 바뀐 회차를 그리지 않는다. 조건에만 있는 회차는 먼저 낸 회차다', () => {
  const terms = { amount: 300_000, installments: [line('1', '2027-01-31', 100_000), ...plan.after] } as never;
  assert.deepEqual(changedLedger(terms, plan, []), [line('1', '2027-01-31', 100_000, 'PAID')]);
  // 회차를 못 읽었으면 그 뒤에 낸 회차가 있는지 몰라 남은 일정이라고 하지 않는다
  assert.equal(changedLedger(terms, plan, undefined), null);
  assert.deepEqual(changedLedger(terms, plan, [line('1', '2027-01-31', 100_000, 'PAID'), line('2-1', '2027-02-28', 50_000, 'PAID'), line('2-2', '2027-03-15', 50_000)])?.map(({ label }) => label), ['1', '2-1']);
  assert.equal(changedLedger(terms, { after: [line('2', '2027-02-28', 100_000)] } as unknown as ChangeRequest, []), null);
  assert.equal(changedLedger(terms, null, []), null);
});

test('이 판을 만든 요청만 고른다', () => {
  const history = { groups: [{ requests: [{ changeId: 6 }, { changeId: 7 }] }] } as never;
  assert.equal(changeOf(history, { changeId: 7 })?.changeId, 7);
  assert.equal(changeOf(history, { changeId: null }), null);
  assert.equal(changeOf(undefined, { changeId: 7 }), null);
});
