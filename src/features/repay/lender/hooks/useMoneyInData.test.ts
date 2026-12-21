// useMoneyInData(들어옴 F5b, F6e)를 실제 React 와 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts, 시험용 부품 testing/MoneyInProbe).
// 주인 탁유진(4.5.2, PR #65 코드래빗). 목업 약속 1042 는 F6e(이번에 받은 회차 2-1), 1043 은 F5b(최민재 1회차).
// 서버가 본문 코드 없이 403, 404 로 답하는 경우는 목업 값을 읽을 때 그 오류를 던지게 잠깐 바꿔 만든다(끝나면 되돌림).
// 회차를 몇 번 읽었는지도 같은 방식으로 목업 값을 읽을 때 센다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../../../store/devState.ts';
import type { Contract, DocumentList, InstallmentList } from '../../../../types/index.ts';
import { closeScreens, openScreen, query, real } from '../../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => unknown }>('api/client');
const { contractKeys, getContract, getInstallments } = real<{
  contractKeys: { installments: (id: number) => readonly unknown[] };
  getContract: (id: number) => Promise<Contract>;
  getInstallments: (id: number) => Promise<InstallmentList>;
}>('api/contract');
const { documentKeys, getContractDocuments } = real<{
  documentKeys: { list: (id: number) => readonly unknown[] };
  getContractDocuments: (id: number) => Promise<DocumentList>;
}>('api/document');
const { latestPaid } = real<{ latestPaid: (items: InstallmentList['installments']) => { label: string } | null }>('domain/moneyIn');
const { homeInstallmentLists } = real<{ homeInstallmentLists: Record<number, InstallmentList> }>('api/mock/fixtures/contract');
const { documentLists } = real<{ documentLists: Record<number, DocumentList> }>('api/mock/fixtures/document');

const PROBE = { path: 'features/repay/lender/hooks/testing/MoneyInProbe', name: 'MoneyInProbe' };
const F6E_ID = 1042;
const F5B_ID = 1043;
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Probe = { blocked: string | null; nothingPaid: boolean; label: string | null; failed: boolean };
type Screen = Awaited<ReturnType<typeof openScreen>>;
const probe = (screen: Screen) => screen.parts('View').find((part) => part.probe) as unknown as Probe;

/** 목업 값 하나를 읽으면 그 오류를 던지게 바꾼다. 되돌리는 함수를 준다 */
function failOn(record: Record<number, unknown>, id: number, error: unknown): () => void {
  const saved = Object.getOwnPropertyDescriptor(record, id) as PropertyDescriptor;
  Object.defineProperty(record, id, {
    configurable: true,
    enumerable: true,
    get: () => {
      throw error;
    },
  });
  return () => Object.defineProperty(record, id, saved);
}

/** 목업 값 하나를 읽은 횟수(목업 서버를 부른 횟수)를 센다. 되돌리는 함수를 준다 */
function countReads(record: Record<number, unknown>, id: number): { reads: () => number; restore: () => void } {
  const saved = Object.getOwnPropertyDescriptor(record, id) as PropertyDescriptor;
  let reads = 0;
  Object.defineProperty(record, id, {
    configurable: true,
    enumerable: true,
    get: () => {
      reads += 1;
      return saved.value;
    },
  });
  return { reads: () => reads, restore: () => Object.defineProperty(record, id, saved) };
}

/** 그 회차를 아직 안 받은 모습으로(상세를 본 때의 옛 캐시) */
function beforePaid(list: InstallmentList, label: string): InstallmentList {
  return {
    ...list,
    installments: list.installments.map((item) => (item.label === label ? { ...item, status: 'SCHEDULED', paidAt: null, receiptDocumentId: null } : item)),
  };
}

/** 약속 상세에서 막 넘어온 것처럼 캐시를 채운다(전역 staleTime 30초 안이라 저절로 다시 읽지 않는 값) */
async function cachedClient(contractId: number, installments?: InstallmentList) {
  const client = newClient();
  client.setQueryData(contractKeys.installments(contractId), installments ?? (await getInstallments(contractId)));
  client.setQueryData(documentKeys.list(contractId), await getContractDocuments(contractId));
  return client;
}

test.afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
  query.onlineManager.setOnline(true);
});

test('옛 캐시에 이전 입금만 있어도 들어올 때 회차를 새로 읽고, 그 전에는 옛 회차를 그리지 않는다(F6e 2-1회차)', async () => {
  const server = await getInstallments(F6E_ID);
  const now = latestPaid(server.installments);
  assert.equal(now?.label, '2-1');
  // 상세를 볼 때는 2-1 회차를 아직 안 받았다(옛 캐시의 이번에 받은 회차는 1)
  const client = await cachedClient(F6E_ID, beforePaid(server, '2-1'));
  const screen = await openScreen(PROBE, { contract: await getContract(F6E_ID) }, client);
  assert.equal(probe(screen).label, null, '새로 읽기 전에는 옛 캐시(1회차)로 그리지 않는다');
  assert.equal(probe(screen).nothingPaid, false);
  assert.ok(await screen.until(() => probe(screen).label === '2-1'), '새로 읽은 회차의 이번에 받은 회차');
});

test('옛 캐시에 받은 회차가 없어도 새로 읽기 전에는 약속 상세로 보내지 않는다(F5b 최민재 1회차)', async () => {
  const server = await getInstallments(F5B_ID);
  const client = await cachedClient(F5B_ID, beforePaid(server, '1'));
  const screen = await openScreen(PROBE, { contract: await getContract(F5B_ID) }, client);
  assert.equal(probe(screen).nothingPaid, false, '옛 캐시로 「받은 회차 없음」을 정하지 않는다');
  assert.ok(await screen.until(() => probe(screen).label === '1'));
  assert.equal(probe(screen).nothingPaid, false);
});

test('들어올 때 새로 읽기가 인터넷 끊김으로 실패하면 옛 금액 대신 a1(볼 수 없음은 아님)', async () => {
  const client = await cachedClient(F5B_ID);
  const contract = await getContract(F5B_ID);
  query.onlineManager.setOnline(false);
  useDevState.setState({ networkError: true });
  const screen = await openScreen(PROBE, { contract }, client);
  assert.ok(await screen.until(() => probe(screen).failed), '새로 읽기 실패');
  assert.equal(probe(screen).blocked, null, 'NETWORK_ERROR 는 볼 수 없음이 아니다');
  assert.equal(probe(screen).label, null, '옛 캐시 금액을 그리지 않는다');
});

test('한 번 새로 받은 뒤 다시 읽기가 인터넷 끊김으로 실패해도 받은 회차 화면을 그대로 둔다(a1 로 바꾸지 않음)', async () => {
  const client = await cachedClient(F5B_ID);
  const screen = await openScreen(PROBE, { contract: await getContract(F5B_ID) }, client);
  assert.ok(await screen.until(() => probe(screen).label === '1'), '들어올 때 새로 읽음');
  // 그 뒤 다시 읽기(실시간 신호의 무효화, 영수증 기다리기 등)가 인터넷이 끊겨 실패한다
  await screen.run(() => {
    query.onlineManager.setOnline(false);
    useDevState.setState({ networkError: true });
    void client.invalidateQueries({ queryKey: contractKeys.installments(F5B_ID) });
  });
  assert.ok(await screen.until(() => probe(screen).failed), '다시 읽기는 실패까지 간다(networkMode always)');
  // 화면(F5bMoneyIn)은 blocked, nothingPaid 가 아니고 view 가 있으면 실패여도 그린다
  assert.equal(probe(screen).label, '1', '새로 받은 회차로 계속 그린다');
  assert.equal(probe(screen).blocked, null, 'NETWORK_ERROR 는 볼 수 없음이 아니다');
  assert.equal(probe(screen).nothingPaid, false, '약속 상세로 보내지 않는다');
});

for (const [name, cached] of [
  ['약속 상세에서 넘어와 캐시가 있을 때', true],
  ['알림이나 주소로 바로 들어와 캐시가 없을 때', false],
] as const) {
  test(`들어올 때 회차는 한 번만 읽고, 나갔다 다시 들어오면 또 한 번 읽는다(${name})`, async () => {
    const client = cached ? await cachedClient(F5B_ID) : newClient();
    const contract = await getContract(F5B_ID);
    // 목업 서버의 F5b 회차(API-TR-03)를 부른 횟수. 위 준비에서 부른 것은 세지 않는다
    const counter = countReads(homeInstallmentLists, F5B_ID);
    try {
      const first = await openScreen(PROBE, { contract }, client);
      assert.ok(await first.until(() => probe(first).label === '1'));
      await first.wait(700);
      assert.equal(counter.reads(), 1, '들어올 때 한 번');
      await first.close();

      // 30초(전역 staleTime) 안에 다시 들어와도 새로 읽는다
      const again = await openScreen(PROBE, { contract }, client);
      assert.ok(await again.until(() => counter.reads() === 2 && probe(again).label === '1'), '다시 들어오면 새로 읽음');
      await again.wait(700);
      assert.equal(counter.reads(), 2, '다시 들어와도 한 번');
    } finally {
      counter.restore();
    }
  });
}

test('캐시가 있어도 회차 다시 읽기가 본문 코드 없는 403(HTTP_403)이면 볼 수 없음(a2)', async () => {
  const client = await cachedClient(F5B_ID);
  const contract = await getContract(F5B_ID);
  const restore = failOn(homeInstallmentLists, F5B_ID, apiError('HTTP_403', '요청을 처리하지 못했어요.', 403));
  try {
    const screen = await openScreen(PROBE, { contract }, client);
    assert.ok(await screen.until(() => probe(screen).blocked === 'HTTP_403'));
    assert.ok(client.getQueryData(contractKeys.installments(F5B_ID)), '예전 data 는 캐시에 남아 있다');
  } finally {
    restore();
  }
});

test('캐시가 있어도 문서 목록 다시 읽기가 본문 코드 없는 404(HTTP_404)면 볼 수 없음(a2)', async () => {
  const client = await cachedClient(F5B_ID);
  // 문서 목록은 들어올 때 꼭 다시 읽지는 않으므로, 상세를 본 지 30초가 지나 다시 읽는 캐시로 둔다
  client.setQueryData(documentKeys.list(F5B_ID), await getContractDocuments(F5B_ID), { updatedAt: Date.now() - 60_000 });
  const contract = await getContract(F5B_ID);
  const restore = failOn(documentLists, F5B_ID, apiError('HTTP_404', '요청을 처리하지 못했어요.', 404));
  try {
    const screen = await openScreen(PROBE, { contract }, client);
    assert.ok(await screen.until(() => probe(screen).blocked === 'HTTP_404'));
    assert.ok(client.getQueryData(documentKeys.list(F5B_ID)), '예전 data 는 캐시에 남아 있다');
  } finally {
    restore();
  }
});
