import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { OriginalDocument } from '../../../../types/index.ts';
import { generatingAsNull, isOriginalGenerating, ORIGINAL_GENERATING_POLL_MS, originalPollMs, originalState } from './originalState.ts';

const HASH = 'a'.repeat(64);
const ready: OriginalDocument = {
  documentId: 1,
  contractNo: 'L-1',
  docHash: HASH,
  url: 'https://example.invalid/1.pdf',
  urlExpiresAt: '2026-12-22T00:05:00Z',
  status: 'READY',
  downloadable: false,
  terms: { amount: 300_000, installments: [] },
};
const base = { original: ready, originalFailed: false, computed: undefined, hashFailed: false };

test('지문이 서버 값과 같을 때만 확인됨이고 그 값을 서명에 싣는다', () => {
  assert.deepEqual(originalState({ ...base, computed: HASH }), { kind: 'verified', docHash: HASH });
  assert.equal(originalState({ ...base, computed: 'b'.repeat(64) }).kind, 'mismatch');
  assert.equal(originalState(base).kind, 'checking');
});

test('서버 지문이 없거나 64자 16진수가 아니면 계산하기 전에 다름으로 본다', () => {
  assert.equal(originalState({ ...base, original: { ...ready, docHash: null }, computed: HASH }).kind, 'mismatch');
  assert.equal(originalState({ ...base, original: { ...ready, docHash: 'a'.repeat(63) }, computed: HASH }).kind, 'mismatch');
  // 대문자로 와도 같은 지문으로 본다
  assert.deepEqual(originalState({ ...base, original: { ...ready, docHash: HASH.toUpperCase() }, computed: HASH }), { kind: 'verified', docHash: HASH });
});

test('만드는 중: GENERATING, url 없음, DOCUMENT_GENERATING(409, null 로 받음) 모두 같게', () => {
  assert.equal(originalState({ ...base, original: { ...ready, status: 'GENERATING', url: null, docHash: null } }).kind, 'generating');
  assert.equal(originalState({ ...base, original: { ...ready, url: null } }).kind, 'generating');
  assert.equal(originalState({ ...base, original: null }).kind, 'generating');
});

test('409 DOCUMENT_GENERATING 만 「만드는 중」 값(null)이 되고 다른 오류는 그대로 실패', () => {
  assert.equal(generatingAsNull({ code: 'DOCUMENT_GENERATING', message: '', status: 409 }), null);
  const other = { code: 'NETWORK_ERROR', message: '', status: 0 };
  assert.throws(() => generatingAsNull(other), (error) => error === other);
  assert.throws(() => generatingAsNull(new Error('x')), /x/);
});

test('만드는 중으로 보이는 응답은 모두 다시 읽는다(READY 인데 주소가 없을 때도 안내만 뜨고 멈추지 않게)', () => {
  assert.equal(isOriginalGenerating({ ...ready, status: 'GENERATING', url: null }), true);
  assert.equal(isOriginalGenerating({ ...ready, url: null }), true);
  assert.equal(isOriginalGenerating(null), true);
  assert.equal(isOriginalGenerating(ready), false);
  assert.equal(isOriginalGenerating(undefined), false);
});

test('만드는 중 다음 읽기: 볼 수 없음(403, 404)이면 실패를 먼저 보이고 멈춘다. 잠깐의 실패는 만드는 중 그대로 다시 읽는다', () => {
  for (const original of [null, { ...ready, status: 'GENERATING' as const, url: null }, { ...ready, url: null }]) {
    for (const code of ['NOT_PARTY', 'CONTRACT_NOT_FOUND', 'DOCUMENT_NOT_FOUND', 'HTTP_403', 'HTTP_404']) {
      assert.equal(originalState({ ...base, original, originalFailed: true, originalError: { code } }).kind, 'failed', code);
      assert.equal(originalPollMs(original, { code }), false, code);
    }
    for (const code of ['NETWORK_ERROR', 'TIMEOUT', 'INTERNAL_ERROR']) {
      assert.equal(originalState({ ...base, original, originalFailed: true, originalError: { code } }).kind, 'generating', code);
      assert.equal(originalPollMs(original, { code }), ORIGINAL_GENERATING_POLL_MS, code);
    }
    assert.equal(originalPollMs(original, null), ORIGINAL_GENERATING_POLL_MS);
  }
  assert.equal(originalPollMs(ready, null), false);
});

test('읽는 중, 원문이나 PDF 를 받지 못함', () => {
  assert.equal(originalState({ ...base, original: undefined }).kind, 'loading');
  assert.equal(originalState({ ...base, original: undefined, originalFailed: true }).kind, 'failed');
  assert.equal(originalState({ ...base, hashFailed: true }).kind, 'failed');
  // 다시 읽기가 실패해도 받아 둔 원문과 지문은 그대로 쓴다
  assert.equal(originalState({ ...base, originalFailed: true, computed: HASH }).kind, 'verified');
});
