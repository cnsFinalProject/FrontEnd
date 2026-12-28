// 7d 「약속 문서」 카드 셈 확인. 주인 진성민(4.6.4)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChangeRequest, DocumentItem, DocumentList } from '../types/index.ts';
import { changedPapers } from './changedPapers.ts';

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
