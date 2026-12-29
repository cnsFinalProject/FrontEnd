import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DocumentItem, DocumentList, SignedDocument } from '../types/index.ts';
import { awaitsMoney, connectText, hasUnsignedPaper, isLiveContract, isMaking, lockText, offersText, paperNote, paperStop, paperVersion, scheduleItems, signatureText, signedLine } from './signedPaper.ts';

const item = { docNo: 'L-20261119-0042', signedAt: '2026-11-19T09:47:00Z' };
const record = (lenderAt: string, borrowerAt: string): DocumentList['signatureRecord'] => ({
  contractNo: item.docNo,
  signatures: [
    { role: 'BORROWER', name: '이하린', signedAt: borrowerAt },
    { role: 'LENDER', name: '박도윤', signedAt: lenderAt },
  ],
});

test('서명이 끝난 시각은 한국 시간, 값이 없으면 시각 없이', () => {
  assert.equal(signedLine('2026-11-19T09:47:00Z'), '2026년 11월 19일 18:47 두 사람 서명');
  // 한국 시간으로 해가 바뀜
  assert.equal(signedLine('2026-12-31T15:30:00Z'), '2027년 1월 1일 00:30 두 사람 서명');
  for (const bad of [null, undefined, '', '어제']) assert.equal(signedLine(bad), '두 사람 서명');
});

test('연결 줄: 만나서 QR, 아이디 초대, 시각이 없으면 방법만', () => {
  assert.equal(connectText({ method: 'QR', connectedAt: '2026-11-19T09:40:00Z' }), '만나서 QR, 11월 19일 18:40');
  assert.equal(connectText({ method: 'INVITE', connectedAt: null }), '아이디 초대');
});

test('서명 줄: 빌려준 사람 먼저, 날이 다르면 날짜까지, 다른 차용증의 기록이면 그리지 않음', () => {
  assert.equal(signatureText(record('2026-11-19T09:42:00Z', '2026-11-19T09:47:00Z'), item), '박도윤 18:42, 이하린 18:47');
  assert.equal(signatureText(record('2026-11-18T09:42:00Z', '2026-11-19T09:47:00Z'), item), '박도윤 11월 18일 18:42, 이하린 11월 19일 18:47');
  assert.equal(signatureText(record('', ''), item), '박도윤, 이하린');
  assert.equal(signatureText(record('2026-11-19T09:42:00Z', '2026-11-19T09:47:00Z'), { ...item, docNo: 'L-20261119-0042-2' }), null);
  assert.equal(signatureText(null, item), null);
});

test('협상 기록: 상대가 거둔 제안은 세지 않는다', () => {
  const offer = (round: number, status: 'ACCEPTED' | 'COUNTERED' | 'WITHDRAWN', proposerRole: 'LENDER' | 'BORROWER' = 'BORROWER') => ({ round, status, proposerRole });
  assert.equal(offersText([offer(1, 'COUNTERED'), offer(2, 'COUNTERED'), offer(3, 'ACCEPTED')], 'LENDER'), '1~3차 제안');
  assert.equal(offersText([offer(1, 'ACCEPTED')], 'LENDER'), '1차 제안');
  assert.equal(offersText([offer(1, 'WITHDRAWN'), offer(2, 'ACCEPTED')], 'LENDER'), '2차 제안');
  assert.equal(offersText([offer(1, 'WITHDRAWN'), offer(2, 'ACCEPTED')], 'BORROWER'), '1~2차 제안');
  assert.equal(offersText([], 'LENDER'), null);
  assert.equal(offersText(undefined, 'LENDER'), null);
});

test('잠김 글: 송금 전과 취소된 약속', () => {
  assert.equal(lockText('CONCLUDED', 300_000).line, '30만 원 송금이 끝나면 열려요');
  assert.equal(lockText('DISBURSING', 300_000).strong, '30만 원 송금이 끝나면 열려요.');
  assert.ok(!lockText('CANCELLED', 300_000).line.includes('열려요'));
  // PDF 를 볼 수 없는 곳(휴대폰 웹, 그리는 부품이 없는 안드로이드 앱)에서는 원문을 볼 수 있다고 하지 않는다
  for (const status of ['CONCLUDED', 'CANCELLED'] as const) {
    assert.ok(lockText(status, 300_000).rest.startsWith('원문'));
    assert.ok(!lockText(status, 300_000, false).rest.includes('원문'));
  }
});

test('「지금 약속」은 체결, 송금 중, 상환 중에만', () => {
  assert.deepEqual((['CONCLUDED', 'DISBURSING', 'REPAYING'] as const).map(isLiveContract), [true, true, true]);
  assert.deepEqual((['COMPLETED', 'CANCELLED', 'SIGNING', 'ENDED'] as const).map(isLiveContract), [false, false, false, false]);
});

test('만드는 중: 409(null), GENERATING, READY 인데 주소 없음. 아직 못 읽은 것은 아님', () => {
  const doc = { status: 'READY', url: 'https://example.invalid/a.pdf' } as SignedDocument;
  assert.equal(isMaking(doc), false);
  assert.equal(isMaking(undefined), false);
  assert.equal(isMaking(null), true);
  assert.equal(isMaking({ ...doc, url: null }), true);
  assert.equal(isMaking({ ...doc, status: 'GENERATING', url: null }), true);
});

test('이 판만 보여 줄 수 없음: 없는 판과 서명한 원문과 다른 PDF 만. 약속을 볼 수 없음과 통신 오류는 아님', () => {
  for (const code of ['DOCUMENT_NOT_FOUND', 'VERSION_NOT_FOUND']) assert.equal(paperStop({ code, status: 404 }), 'gone', code);
  assert.equal(paperStop({ code: 'DOCUMENT_INTEGRITY_FAILED', status: 500 }), 'broken');
  for (const code of ['NOT_PARTY', 'CONTRACT_NOT_FOUND', 'HTTP_404', 'INTERNAL_ERROR', 'UPSTREAM_UNAVAILABLE', 'NETWORK_ERROR']) assert.equal(paperStop({ code }), null, code);
  for (const none of [null, undefined, new Error('x')]) assert.equal(paperStop(none), null);
});

test('일정, 뷰어 둘째 줄, 주소의 판 번호', () => {
  assert.deepEqual(scheduleItems({ amount: 70_000, installments: [{ label: '2-1', dueDate: '2027-02-28', amount: 70_000 }] }), [
    { key: '2-1-0', name: '2-1회차', date: '2월 28일', amount: '7만 원' },
  ]);
  assert.equal(paperNote({ changeType: null }), '처음 차용증, 두 사람 서명');
  assert.equal(paperNote({ changeType: 'SPLIT' }), '회차를 나눈 새 차용증, 두 사람 서명');
  assert.equal(paperNote(undefined), '두 사람 서명');
  assert.equal(paperVersion('2'), 2);
  for (const bad of [undefined, '', '0', '-1', '1.5', 'abc', '1e3', ['1', '2']]) assert.equal(paperVersion(bad), null);
});

test('송금을 기다리는 중: 잠긴 차용증만, 취소된 약속은 아님', () => {
  const locked = { downloadable: false } as SignedDocument;
  assert.equal(awaitsMoney('CONCLUDED', locked), true);
  assert.equal(awaitsMoney(undefined, locked), true);
  assert.equal(awaitsMoney('CANCELLED', locked), false);
  assert.equal(awaitsMoney('REPAYING', { downloadable: true } as SignedDocument), false);
  assert.equal(awaitsMoney('CONCLUDED', null), false);
});

test('서명 전 새 차용증: 대체되지 않은 SIGNED 이고 서명 시각이 없을 때만', () => {
  const doc = (over: Partial<DocumentItem>) => ({ kind: 'SIGNED', superseded: false, signedAt: null, ...over }) as DocumentItem;
  assert.equal(hasUnsignedPaper([doc({ signedAt: item.signedAt }), doc({})]), true);
  assert.equal(hasUnsignedPaper([doc({ signedAt: undefined })]), true);
  assert.equal(hasUnsignedPaper([]), false);
  assert.equal(hasUnsignedPaper([doc({ signedAt: item.signedAt })]), false);
  assert.equal(hasUnsignedPaper([doc({ superseded: true })]), false);
  assert.equal(hasUnsignedPaper([doc({ kind: 'REPAYMENT_RECEIPT' as DocumentItem['kind'] })]), false);
});
