import assert from 'node:assert/strict';
import { test } from 'node:test';

import { useDevState } from '../../../store/devState.ts';
import { NEGOTIATE_SEED_IDS } from './negotiate.ts';
import { concludedDocuments, concludedSigned, mockSignedPdf, takeExpired, withMaking } from './signedPaper.ts';
import { SIGN_SEED_IDS } from './signSeeds.ts';

const flags = useDevState.getState();
const url = (id: number) => `https://example.invalid/${id}.pdf`;
const ID = NEGOTIATE_SEED_IDS.recordAgreed;

test('체결한 약속(송금 전)은 차용증이 한 판 있고 내려받기는 잠김, 아직 서명 전이면 빈 목록, 모르는 약속이면 null', () => {
  const list = concludedDocuments(ID, flags);
  assert.equal(list?.items.length, 1);
  assert.equal(list?.signatureRecord?.contractNo, list?.items[0].docNo);
  assert.deepEqual(list?.signatureRecord?.signatures.map((one) => one.role), ['LENDER', 'BORROWER']);
  const doc = concludedSigned(ID, 1, url, flags);
  assert.equal(doc?.downloadable, false);
  assert.equal(doc?.terms.installments.reduce((sum, row) => sum + row.amount, 0), doc?.terms.amount);
  assert.equal(concludedSigned(ID, 2, url, flags), null);
  assert.deepEqual(concludedDocuments(SIGN_SEED_IDS.signReady, flags), { items: [], signatureRecord: null });
  assert.equal(concludedDocuments(999_999, flags), null);
});

test('스위치: 만드는 중이면 주소가 없고, 주소 만료는 첫 받기만 403', () => {
  const doc = concludedSigned(ID, 1, url, flags)!;
  assert.deepEqual([withMaking(doc, flags).status, withMaking(doc, { ...flags, signedPdfMaking: true }).url], ['READY', null]);
  const expired = { ...flags, signedPdfExpired: true };
  assert.deepEqual([takeExpired(expired), takeExpired(expired), takeExpired(expired)], [true, false, false]);
  // 껐다 켜면 다시 한 번
  assert.deepEqual([takeExpired(flags), takeExpired(expired), takeExpired(expired), takeExpired(flags)], [false, true, false, false]);
});

test('목업 PDF: 모든 물건 위치(xref)가 맞고 ASCII 만 쓴다', () => {
  const text = Buffer.from(mockSignedPdf(concludedSigned(ID, 1, url, flags)!)).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4') && text.trimEnd().endsWith('%%EOF'));
  assert.ok([...text].every((char) => char.charCodeAt(0) < 128));
  const start = Number(/startxref\n(\d+)/.exec(text)?.[1]);
  assert.equal(text.slice(start, start + 4), 'xref');
  const offsets = [...text.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map((match) => Number(match[1]));
  assert.equal(offsets.length, 7);
  offsets.forEach((at, i) => assert.ok(text.slice(at).startsWith(`${i + 1} 0 obj`)));
});
