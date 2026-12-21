import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openReceiptPdf, RECEIPT_PDF_OPENED, type PdfTarget } from './receiptPdfOpen.ts';

const URL_A = 'https://example.invalid/mock-documents/301.pdf';

function recorder() {
  const log: string[] = [];
  const target: PdfTarget = {
    go: (url) => {
      log.push(`go ${url}`);
    },
    cancel: () => log.push('cancel'),
  };
  return { log, target };
}

test('토스트 글은 「열었어요」 하나다(12-21 결정, 버튼 이름은 「PDF 저장」 그대로)', () => {
  assert.equal(RECEIPT_PDF_OPENED, '영수증 PDF를 열었어요');
});

test('웹 팝업이 막히면(창을 못 엶) 주소를 읽지도 않고 실패다(성공 토스트 없음)', async () => {
  let reads = 0;
  const result = await openReceiptPdf({
    prepare: () => null,
    current: () => URL_A,
    refetch: async () => {
      reads += 1;
      return URL_A;
    },
  });
  assert.equal(result, 'failed');
  assert.equal(reads, 0);
});

test('열 곳은 누른 때 먼저 준비하고, 주소를 다시 읽은 뒤 그곳에서 연다', async () => {
  const { log, target } = recorder();
  const result = await openReceiptPdf({
    prepare: () => {
      log.push('prepare');
      return target;
    },
    current: () => null,
    refetch: async () => {
      log.push('refetch');
      return URL_A;
    },
  });
  assert.equal(result, 'opened');
  assert.deepEqual(log, ['prepare', 'refetch', `go ${URL_A}`]);
});

test('가진 주소를 쓸 수 있으면 다시 읽지 않는다', async () => {
  const { log, target } = recorder();
  const result = await openReceiptPdf({ prepare: () => target, current: () => URL_A, refetch: async () => assert.fail('읽으면 안 된다') });
  assert.equal(result, 'opened');
  assert.deepEqual(log, [`go ${URL_A}`]);
});

test('다시 읽어도 주소가 없으면 준비한 창을 닫고 실패다', async () => {
  const { log, target } = recorder();
  const result = await openReceiptPdf({ prepare: () => target, current: () => null, refetch: async () => null });
  assert.equal(result, 'failed');
  assert.deepEqual(log, ['cancel']);
});

test('다시 읽기가 던지거나 열기가 실패하면 창을 닫고 실패다', async () => {
  const first = recorder();
  const thrown = await openReceiptPdf({
    prepare: () => first.target,
    current: () => null,
    refetch: () => Promise.reject(new Error('NETWORK_ERROR')),
  });
  assert.equal(thrown, 'failed');
  assert.deepEqual(first.log, ['cancel']);

  const log: string[] = [];
  const rejected = await openReceiptPdf({
    prepare: () => ({ go: () => Promise.reject(new Error('cannot open')), cancel: () => log.push('cancel') }),
    current: () => URL_A,
    refetch: async () => null,
  });
  assert.equal(rejected, 'failed');
  assert.deepEqual(log, ['cancel']);
});

/** 웹 새 창처럼 닫혔는지 알려 주는 열 곳. closeAt: 'refetch' 면 주소를 다시 읽는 사이에, 'go' 면 주소를 보낸 직후에 닫힌다 */
function windowTarget(closeAt: 'refetch' | 'go' | null) {
  const log: string[] = [];
  let closed = false;
  const target: PdfTarget = {
    go: (url) => {
      log.push(`go ${url}`);
      if (closeAt === 'go') closed = true;
    },
    cancel: () => log.push('cancel'),
    closed: () => closed,
  };
  const refetch = async () => {
    if (closeAt === 'refetch') closed = true;
    return URL_A;
  };
  return { log, target, refetch };
}

test('웹: 주소를 다시 읽는 사이에 새 창을 닫으면 주소를 보내지 않고 실패다(a3, 성공 토스트 없음)', async () => {
  const { log, target, refetch } = windowTarget('refetch');
  const result = await openReceiptPdf({ prepare: () => target, current: () => null, refetch });
  assert.equal(result, 'failed');
  assert.deepEqual(log, []);
});

test('웹: 주소를 보낸 뒤 창이 닫혀 있으면 실패다', async () => {
  const { log, target, refetch } = windowTarget('go');
  const result = await openReceiptPdf({ prepare: () => target, current: () => null, refetch });
  assert.equal(result, 'failed');
  assert.deepEqual(log, [`go ${URL_A}`]);
});

test('웹: 창을 그대로 두면 다시 읽은 주소로 보내고 열었다', async () => {
  const { log, target, refetch } = windowTarget(null);
  const result = await openReceiptPdf({ prepare: () => target, current: () => null, refetch });
  assert.equal(result, 'opened');
  assert.deepEqual(log, [`go ${URL_A}`]);
});
