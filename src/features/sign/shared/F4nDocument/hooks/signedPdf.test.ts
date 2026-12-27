import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SignedDocument } from '../../../../../types/index.ts';
import { withSignedPdf } from './signedPdf.ts';

const doc = (n: number, change: Partial<SignedDocument> = {}): SignedDocument => ({
  documentId: 1,
  contractNo: 'L-1',
  docHash: null,
  url: `https://example.invalid/${n}`,
  urlExpiresAt: null,
  status: 'READY',
  downloadable: true,
  terms: { amount: 1, installments: [] },
  ...change,
});
const failure = (status: number, code = 'DOCUMENT_FETCH_FAILED') => ({ code, status, message: '' });

function setup(docs: (SignedDocument | null)[], fails: unknown[] = []) {
  const reads: boolean[] = [];
  const urls: string[] = [];
  const controller = new AbortController();
  return {
    reads,
    urls,
    controller,
    start: (download = false) =>
      withSignedPdf({
        read: async (fresh) => {
          reads.push(fresh);
          return docs[Math.min(reads.length, docs.length) - 1];
        },
        run: async (url) => {
          urls.push(url);
          const fail = fails[urls.length - 1];
          if (fail) throw fail;
          return url;
        },
        signal: controller.signal,
        download,
      }),
  };
}

test('403(만료된 주소)이면 새로 읽은 주소로 한 번만 더 받는다', async () => {
  const one = setup([doc(1), doc(2)], [failure(403)]);
  const result = await one.start();
  assert.equal(result.kind === 'done' && result.value, 'https://example.invalid/2');
  assert.deepEqual(one.reads, [false, true]);
  const twice = setup([doc(1), doc(2)], [failure(403), failure(403)]);
  await assert.rejects(twice.start());
  assert.equal(twice.urls.length, 2);
});

test('403 이 아닌 실패(인터넷, 500)와 다른 403 은 다시 받지 않는다', async () => {
  for (const fail of [failure(0, 'NETWORK_ERROR'), failure(500), failure(403, 'NOT_PARTY'), new Error('x')]) {
    const it = setup([doc(1)], [fail]);
    await assert.rejects(it.start());
    assert.equal(it.urls.length, 1);
  }
});

test('만드는 중이면 받지 않고, 내려받기는 늘 새로 읽어 서버가 열었을 때만 받는다', async () => {
  for (const making of [null, doc(1, { status: 'GENERATING', url: null }), doc(1, { url: null })]) {
    const it = setup([making]);
    assert.equal((await it.start()).kind, 'making');
    assert.equal(it.urls.length, 0);
  }
  const locked = setup([doc(1, { downloadable: false })]);
  assert.equal((await locked.start(true)).kind, 'locked');
  assert.deepEqual([locked.reads, locked.urls], [[true], []]);
  // 보기는 송금 전에도 된다
  assert.equal((await setup([doc(1, { downloadable: false })]).start()).kind, 'done');
});

test('읽는 사이 떠나면 받지 않고, 받는 사이 떠나면 다시 읽지 않는다', async () => {
  const reading = setup([doc(1)]);
  const waiting = reading.start();
  reading.controller.abort();
  await assert.rejects(waiting);
  assert.equal(reading.urls.length, 0);

  const reads: boolean[] = [];
  const controller = new AbortController();
  await assert.rejects(
    withSignedPdf({
      read: async (fresh) => (reads.push(fresh), doc(1)),
      run: async () => {
        controller.abort();
        throw failure(403);
      },
      signal: controller.signal,
    }),
  );
  assert.equal(reads.length, 1);
});

test('받은 뒤라도 떠났으면 넘기지 않는다', async () => {
  const controller = new AbortController();
  await assert.rejects(
    withSignedPdf({
      read: async () => doc(1),
      run: async (url) => (controller.abort(), url),
      signal: controller.signal,
    }),
  );
});
