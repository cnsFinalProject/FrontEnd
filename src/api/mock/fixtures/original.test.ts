import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { beforeEach, test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { getNegotiateContract, NEGOTIATE_SEED_IDS, resetNegotiateMock } from './negotiate.ts';
import { getOriginal, mockOriginalBytes, utf8Bytes } from './original.ts';
import { reopen, simulateSignPeer } from './sign.ts';
import { SIGN_SEED_IDS } from './signSeeds.ts';

const off = {} as DevFlags;
const T0 = Date.parse('2026-12-22T09:00:00Z');
const id = SIGN_SEED_IDS.signReady;
const read = (contractId = id) => getNegotiateContract(contractId, off, T0)!;
const rejects = (run: () => unknown, code: string) => assert.throws(run, (error: { code: string }) => error.code === code);
const nodeHash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

beforeEach(() => resetNegotiateMock());

test('원문 조건은 합의한 제안 그대로이고, 지문은 원문 바이트의 SHA-256 이다', () => {
  const original = getOriginal(id, off, T0);
  const offer = read().latestOffer!;
  assert.equal(original.status, 'READY');
  assert.equal(original.contractNo, read().contractNo);
  assert.equal(original.terms.amount, offer.terms.amount);
  assert.deepEqual(
    original.terms.installments.map((item) => [item.dueDate, item.amount]),
    offer.terms.installments.map((item) => [item.dueDate, item.amount]),
  );
  assert.equal(original.docHash, nodeHash(mockOriginalBytes(id, off, T0)));
  assert.equal(original.downloadable, false);
  assert.ok(original.url && original.urlExpiresAt);
});

test('원문 글: 제1~5조, 안내 세 줄, 계약일은 날짜 없이, 계좌번호 없음, 채권자가 먼저', () => {
  const content = getOriginal(id, off, T0).content!;
  assert.deepEqual(content.articles.map((article) => article.no), [1, 2, 3, 4, 5]);
  assert.equal(content.notes.length, 3);
  assert.equal(content.contractDateLine, '계약일 두 사람 서명이 모두 끝난 날');
  assert.deepEqual(content.parties.map((party) => party.role), ['LENDER', 'BORROWER']);
  // 계좌번호 모양(예: 110-234-567890)이 없다. 생년월일(1990-05-12)과 가린 휴대폰은 그 모양이 아니다
  assert.equal(/계좌번호|\d{3,6}-\d{2,6}-\d{4,}/.test(JSON.stringify(content)), false);
});

test('스위치: 만드는 중이면 주소와 지문 없이 GENERATING, 지문 다름이면 바이트와 다른 지문', () => {
  const generating = getOriginal(id, { ...off, originalGenerating: true }, T0);
  assert.deepEqual([generating.status, generating.url, generating.docHash], ['GENERATING', null, null]);
  assert.ok(generating.terms.amount > 0);
  const mismatch = getOriginal(id, { ...off, originalHashMismatch: true }, T0);
  assert.notEqual(mismatch.docHash, nodeHash(mockOriginalBytes(id, off, T0)));
  assert.match(mismatch.docHash ?? '', /^[0-9a-f]{64}$/);
});

test('서명 단계가 아니면 원문이 없다', () => {
  rejects(() => getOriginal(NEGOTIATE_SEED_IDS.borrowerCountered, off, T0), 'DOCUMENT_NOT_FOUND');
  rejects(() => getOriginal(999_999, off, T0), 'CONTRACT_NOT_FOUND');
});

test('UTF-8 바꾸기는 한글과 4바이트 글자도 Buffer 와 같다', () => {
  for (const text of ['abc', '차용증', '₩300,000', '😀 끝']) assert.deepEqual(Array.from(utf8Bytes(text)), Array.from(Buffer.from(text, 'utf8')), text);
});

test('다시 협상(API-CTR-21): 차례는 누른 사람, 안전 확인과 원문은 무효, 두 번째는 INVALID_STATE', () => {
  const agreed = { offerId: read().latestOffer!.offerId };
  assert.deepEqual(reopen(id, agreed, off, T0), { status: 'NEGOTIATING', turnRole: 'LENDER' });
  const after = read();
  assert.deepEqual([after.status, after.myAction, after.mySafetyCheck, after.contractNo, after.document], ['NEGOTIATING', 'PROPOSE', 'NONE', null, null]);
  rejects(() => reopen(id, agreed, off, T0), 'INVALID_STATE');
  rejects(() => getOriginal(id, off, T0), 'DOCUMENT_NOT_FOUND');
});

test('다시 협상 응답 못 받음: 서버는 풀고 응답만 TIMEOUT', () => {
  rejects(() => reopen(id, { offerId: read().latestOffer!.offerId }, { ...off, reopenReplyLost: true }, T0), 'TIMEOUT');
  assert.equal(read().status, 'NEGOTIATING');
});

test('상대가 풀면 차례는 상대이고 나는 기다린다', () => {
  simulateSignPeer(id, 'reopen', off, T0);
  assert.deepEqual([read().myAction, read().turnRole], ['WAIT_OFFER', 'BORROWER']);
});
