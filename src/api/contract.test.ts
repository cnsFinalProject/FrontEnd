// 회차(API-TR-03)의 빈 영수증 번호를 문서 목록(API-DOC-02)에서 채우는 것을 실제 API 모드로 본다. 주소와 fetch 만 가짜다. 주인 탁유진(4.5.14)
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import { real } from '../features/connect/shared/testing/renderScreen.ts';
import type { DocumentItem, Installment, InstallmentList } from '../types/index.ts';
import type * as Client from './client.ts';
import type * as Contract from './contract.ts';

const client = real<{ USE_MOCK: boolean; API_BASE_URL: string }>('api/client');
const { setAuthSource } = real<typeof Client>('api/client');
const { getInstallments, RECEIPT_FILL_LIMIT_MS } = real<typeof Contract>('api/contract');

const turn = (installmentId: number, label: string, change: Partial<Installment> = {}): Installment => ({
  installmentId,
  label,
  dueDate: '2027-01-31',
  amount: 70_000,
  status: 'PAID',
  overdueDays: 0,
  paidAt: '2027-01-31T05:00:00Z',
  payable: false,
  receiptDocumentId: null,
  ...change,
});
const waiting = { status: 'SCHEDULED', paidAt: null } as const;
const listOf = (...installments: Installment[]): InstallmentList => ({ principal: 0, paid: 0, remaining: 0, installments, pendingRepayment: null, disbursedAt: null });

const receipt = (documentId: number, installmentLabel: string, change: Partial<DocumentItem> = {}): DocumentItem => ({
  documentId,
  docNo: `R-${documentId}`,
  verifyCode: null,
  signedAt: null,
  kind: 'RECEIPT',
  version: null,
  changeId: null,
  changeType: null,
  superseded: false,
  installmentLabel,
  status: 'READY',
  createdAt: '2027-01-31T05:00:00Z',
  ...change,
});

type Answer = Response | Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const documentsOf = (...items: DocumentItem[]) => json({ items, signatureRecord: null });

/** 실제 API 모드에서 읽는다. 회차와 문서 목록의 답을 주고, 문서 목록을 몇 번 읽었는지 센다 */
async function withServer(list: () => Answer, documents: (signal: AbortSignal) => Answer, run: (documentReads: () => number) => Promise<void>) {
  let reads = 0;
  const before = { mock: client.USE_MOCK, base: client.API_BASE_URL, fetch: globalThis.fetch };
  client.USE_MOCK = false;
  client.API_BASE_URL = 'https://api.example.test';
  globalThis.fetch = (async (url: unknown, init: RequestInit) => {
    if (String(url).endsWith('/contracts/7/installments')) return list();
    assert.match(String(url), /\/contracts\/7\/documents$/);
    reads += 1;
    return documents(init.signal as AbortSignal);
  }) as typeof fetch;
  try {
    await run(() => reads);
  } finally {
    client.USE_MOCK = before.mock;
    client.API_BASE_URL = before.base;
    globalThis.fetch = before.fetch;
  }
}

const idsOf = (list: InstallmentList) => list.installments.map((item) => item.receiptDocumentId ?? null);

test('다 낸 회차의 빈 영수증 번호를 회차 이름이 같은 영수증으로 채운다(나눈 회차 2-1 포함). 다른 값은 그대로', async () => {
  const sent = listOf(turn(1, '1'), turn(2, '2-1'), turn(3, '2-2', waiting));
  // 차용증은 회차 이름이 같아도 영수증이 아니다
  const documents = () => documentsOf(receipt(50, '1', { kind: 'SIGNED' }), receipt(9001, '1'), receipt(9002, '2-1'), receipt(9003, '2'));
  await withServer(() => json(sent), documents, async (reads) => {
    const list = await getInstallments(7);
    assert.deepEqual(idsOf(list), [9001, 9002, null]);
    assert.deepEqual({ ...list, installments: list.installments.map((item) => ({ ...item, receiptDocumentId: null })) }, sent);
    assert.equal(reads(), 1);
  });
});

test('서버가 준 번호가 있으면 그 값을 쓴다', async () => {
  await withServer(() => json(listOf(turn(1, '1', { receiptDocumentId: 77 }), turn(2, '2'))), () => documentsOf(receipt(9001, '1'), receipt(9002, '2')), async () => {
    assert.deepEqual(idsOf(await getInstallments(7)), [77, 9002]);
  });
});

test('다 낸 회차가 아니면(예정, 연체, 대체됨) 같은 이름의 영수증이 있어도 채우지 않는다', async () => {
  const sent = listOf(turn(1, '1'), turn(2, '2', { status: 'SUPERSEDED' }), turn(3, '3', { ...waiting, status: 'OVERDUE' }), turn(4, '4', waiting));
  await withServer(() => json(sent), () => documentsOf(receipt(9001, '1'), receipt(9002, '2'), receipt(9003, '3'), receipt(9004, '4')), async () => {
    assert.deepEqual(idsOf(await getInstallments(7)), [9001, null, null, null]);
  });
});

test('채울 번호가 없으면 문서 목록을 읽지 않는다(다 낸 회차 없음, 번호가 모두 있음, 대체된 회차만 비어 있음, 빈 회차)', async () => {
  const lists = [
    listOf(turn(1, '1', waiting), turn(2, '2', { ...waiting, status: 'OVERDUE' })),
    listOf(turn(1, '1', { receiptDocumentId: 77 }), turn(2, '2', waiting)),
    listOf(turn(1, '1', { receiptDocumentId: 77 }), turn(2, '2', { status: 'SUPERSEDED' })),
    listOf(),
  ];
  for (const sent of lists) {
    await withServer(() => json(sent), () => documentsOf(), async (reads) => {
      assert.deepEqual(await getInstallments(7), sent);
      assert.equal(reads(), 0);
    });
  }
});

test('PDF 를 만드는 중이거나 실패한 영수증도 채우고, 같은 회차 영수증이 여럿이면 영수증 화면(receiptOf)처럼 목록의 첫 번째를 쓴다', async () => {
  const documents = () => documentsOf(receipt(9001, '1', { status: 'GENERATING' }), receipt(9002, '2', { status: 'FAILED' }), receipt(9003, '2'));
  await withServer(() => json(listOf(turn(1, '1'), turn(2, '2'))), documents, async () => {
    assert.deepEqual(idsOf(await getInstallments(7)), [9001, 9002]);
  });
});

test('문서 읽기가 실패해도(401, 403, 404, 503, 끊김, 모르는 모양) 회차는 받은 그대로 나온다', async () => {
  const sent = listOf(turn(1, '1'), turn(2, '2', waiting));
  const failures: [string, () => Answer][] = [
    ['401', () => json({ code: 'UNAUTHENTICATED', message: '' }, 401)],
    ['403', () => json({ code: 'NOT_PARTY', message: '' }, 403)],
    ['404', () => json({ code: 'CONTRACT_NOT_FOUND', message: '' }, 404)],
    ['503', () => json({ code: 'UPSTREAM_UNAVAILABLE', message: '' }, 503)],
    ['끊김', () => Promise.reject(new TypeError('failed'))],
    ['빈 답', () => new Response('', { status: 200 })],
    ['items 없음', () => json({})],
  ];
  for (const [name, documents] of failures) {
    await withServer(() => json(sent), documents, async (reads) => {
      assert.deepEqual(await getInstallments(7), sent, name);
      assert.equal(reads(), 1, `${name}: 되풀이해 읽지 않는다`);
    });
  }
});

test('회차 읽기의 실패는 그대로 던지고 문서 목록은 읽지 않는다', async () => {
  await withServer(() => json({ code: 'NOT_PARTY', message: '' }, 403), () => documentsOf(), async (reads) => {
    await assert.rejects(getInstallments(7), { code: 'NOT_PARTY', status: 403 });
    assert.equal(reads(), 0);
  });
});

/** 답하지 않는 서버. 앱이 요청을 끊으면(시간 한도) 실제 fetch 처럼 실패한다 */
const never = (signal: AbortSignal) => new Promise<Response>((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));

/** 밀린 Promise 를 다 돌린다. setImmediate 는 가짜 시계에 넣지 않아 실제로 돈다 */
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

/** 시계를 멈춘 채 회차를 읽는다. 한도 1ms 전까지는 기다리고, 한도가 되면 회차가 나와야 한다(실제 시간은 재지 않음) */
async function endsAtLimit(clock: TestContext['mock']['timers'], asked: () => boolean, sent: InstallmentList) {
  let list: InstallmentList | null = null;
  void getInstallments(7).then((value) => (list = value));
  // 요청이 나가지 않게 망가져도 멈추지 않고 까닭을 보이며 끝나게 횟수를 막는다(보통 몇 번이면 나간다)
  for (let turns = 0; !asked() && turns < 100; turns += 1) await settle();
  assert.ok(asked(), '문서 목록 요청(또는 토큰 재발급)이 나가지 않았다');
  await settle();
  clock.tick(RECEIPT_FILL_LIMIT_MS - 1);
  await settle();
  assert.equal(list, null, '한도 전에는 문서를 기다린다');
  clock.tick(1);
  await settle();
  assert.deepEqual(list, sent, '한도가 되면 회차를 그대로 준다');
}

test('문서 서비스가 답하지 않으면 한도에서 요청을 끊고 회차를 그대로 준다', { timeout: 10_000 }, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sent = listOf(turn(1, '1'));
  let signal: AbortSignal | undefined;
  await withServer(() => json(sent), (one) => ((signal = one), never(one)), async (reads) => {
    await endsAtLimit(t.mock.timers, () => reads() === 1, sent);
    assert.equal(signal?.aborted, true);
  });
});

test('문서 읽기에서 토큰이 만료돼 재발급이 오래 걸려도 회차는 같은 한도에 나온다', { timeout: 10_000 }, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sent = listOf(turn(1, '1'));
  const done = () => undefined;
  let renews = 0;
  setAuthSource({
    read: () => ({ accessToken: 'test-access', generation: 1 }),
    renew: () => ((renews += 1), new Promise(done)),
    assertCurrent: done,
    onSessionEnded: done,
    onSignupIncomplete: done,
  });
  try {
    await withServer(() => json(sent), () => json({ code: 'TOKEN_EXPIRED', message: '' }, 401), async () => {
      await endsAtLimit(t.mock.timers, () => renews === 1, sent);
      assert.equal(renews, 1);
    });
  } finally {
    setAuthSource(null);
  }
});

test('문서 읽기가 끝난 세션으로 거절되면 회차 읽기와 똑같이 세션 끝을 한 번 알린다', async () => {
  const ended: string[] = [];
  const done = () => undefined;
  setAuthSource({
    read: () => ({ accessToken: 'test-access', generation: 1 }),
    renew: () => Promise.reject(new Error('재발급하지 않는다')),
    assertCurrent: done,
    onSessionEnded: (_, code) => void ended.push(code),
    onSignupIncomplete: done,
  });
  const denied = () => json({ code: 'SESSION_REPLACED', message: '' }, 401);
  try {
    await withServer(() => json(listOf(turn(1, '1'))), denied, async () => void (await getInstallments(7)));
    assert.deepEqual(ended, ['SESSION_REPLACED'], '문서 읽기');
    await withServer(denied, denied, async () => void (await getInstallments(7).catch(done)));
    assert.deepEqual(ended, ['SESSION_REPLACED', 'SESSION_REPLACED'], '회차 읽기');
  } finally {
    setAuthSource(null);
  }
});

test('처음엔 영수증이 없다가 회차를 다시 읽으면 문서 목록도 다시 읽어 채운다', async () => {
  const made: DocumentItem[] = [];
  await withServer(() => json(listOf(turn(1, '1'))), () => documentsOf(...made), async (reads) => {
    assert.deepEqual(idsOf(await getInstallments(7)), [null]);
    made.push(receipt(9001, '1'));
    assert.deepEqual(idsOf(await getInstallments(7)), [9001]);
    assert.equal(reads(), 2);
  });
});
