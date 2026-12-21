// useMoneyInData(들어옴 F5b, F6e)를 실제 React 와 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts, 시험용 부품 testing/MoneyInProbe).
// 주인 탁유진(4.5.2, PR #65 코드래빗, 진성민 리뷰). 목업 약속 1042 는 F6e(이번에 받은 회차 2-1), 1043 은 F5b(최민재 1회차).
// 서버가 본문 코드 없이 403, 404, 500 으로 답하는 경우는 목업 값을 읽을 때 그 오류를 던지게 잠깐 바꿔 만든다(끝나면 되돌림).
// 회차를 몇 번 읽었는지도 같은 방식으로 목업 값을 읽을 때 센다. 화면처럼 약속(API-CTR-02)은 늘 캐시에 있는 채로 연다(화면 고르기가 먼저 읽음).

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../../../store/devState.ts';
import type { Contract, DocumentList, InstallmentList } from '../../../../types/index.ts';
import { closeScreens, openScreen, query, real } from '../../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => unknown }>('api/client');
const { contractKeys, getContract, getInstallments } = real<{
  contractKeys: { detail: (id: number) => readonly unknown[]; installments: (id: number) => readonly unknown[] };
  getContract: (id: number) => Promise<Contract>;
  getInstallments: (id: number) => Promise<InstallmentList>;
}>('api/contract');
const { documentKeys, getContractDocuments } = real<{
  documentKeys: { list: (id: number) => readonly unknown[] };
  getContractDocuments: (id: number) => Promise<DocumentList>;
}>('api/document');
const { latestPaid } = real<{ latestPaid: (items: InstallmentList['installments']) => { label: string } | null }>('domain/moneyIn');
const { homeInstallmentLists, minjaeContract } = real<{
  homeInstallmentLists: Record<number, InstallmentList>;
  minjaeContract: { status: Contract['status'] };
}>('api/mock/fixtures/contract');
const { documentLists } = real<{ documentLists: Record<number, DocumentList> }>('api/mock/fixtures/document');

const PROBE = { path: 'features/repay/lender/hooks/testing/MoneyInProbe', name: 'MoneyInProbe' };
const F6E_ID = 1042;
const F5B_ID = 1043;
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Probe = { blocked: string | null; nothingPaid: boolean; label: string | null; failed: boolean; pill: string | null };
type Screen = Awaited<ReturnType<typeof openScreen>>;
const probe = (screen: Screen) => screen.parts('View').find((part) => part.probe) as unknown as Probe;

/** 목업 값 하나를 읽을 때 get 을 부르게 바꾼다(get 이 던지면 그 읽기가 그 오류로 실패). 되돌리는 함수를 준다(없던 값이면 지움) */
function override(record: Record<number, unknown>, id: number, get: (saved: unknown) => unknown): () => void {
  const saved = Object.getOwnPropertyDescriptor(record, id);
  Object.defineProperty(record, id, { configurable: true, enumerable: true, get: () => get(saved?.value) });
  return () => {
    if (saved) Object.defineProperty(record, id, saved);
    else delete record[id];
  };
}

/** 목업 값 하나를 읽으면 그 오류를 던지게 바꾼다. 되돌리는 함수를 준다 */
function failOn(record: Record<number, unknown>, id: number, error: unknown): () => void {
  return override(record, id, () => {
    throw error;
  });
}

/** 목업 값 하나를 읽은 횟수(목업 서버를 부른 횟수)를 센다. 되돌리는 함수를 준다 */
function countReads(record: Record<number, unknown>, id: number): { reads: () => number; restore: () => void } {
  let reads = 0;
  const restore = override(record, id, (saved) => {
    reads += 1;
    return saved;
  });
  return { reads: () => reads, restore };
}

/** 그 회차를 아직 안 받은 모습으로(상세를 본 때의 옛 캐시) */
function beforePaid(list: InstallmentList, label: string): InstallmentList {
  return {
    ...list,
    installments: list.installments.map((item) => (item.label === label ? { ...item, status: 'SCHEDULED', paidAt: null, receiptDocumentId: null } : item)),
  };
}

/** 화면 고르기(RoleRoute)가 약속을 막 읽은 것처럼 약속만 캐시에 둔다(알림이나 주소로 바로 들어옴) */
async function contractClient(contractId: number) {
  const client = newClient();
  client.setQueryData(contractKeys.detail(contractId), await getContract(contractId));
  return client;
}

/** 약속 상세에서 막 넘어온 것처럼 캐시를 채운다(전역 staleTime 30초 안이라 저절로 다시 읽지 않는 값) */
async function cachedClient(contractId: number, installments?: InstallmentList) {
  const client = await contractClient(contractId);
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
  const screen = await openScreen(PROBE, { contractId: F6E_ID }, client);
  assert.equal(probe(screen).label, null, '새로 읽기 전에는 옛 캐시(1회차)로 그리지 않는다');
  assert.equal(probe(screen).nothingPaid, false);
  assert.ok(await screen.until(() => probe(screen).label === '2-1'), '새로 읽은 회차의 이번에 받은 회차');
});

test('옛 캐시에 받은 회차가 없어도 새로 읽기 전에는 약속 상세로 보내지 않는다(F5b 최민재 1회차)', async () => {
  const server = await getInstallments(F5B_ID);
  const client = await cachedClient(F5B_ID, beforePaid(server, '1'));
  const screen = await openScreen(PROBE, { contractId: F5B_ID }, client);
  assert.equal(probe(screen).nothingPaid, false, '옛 캐시로 「받은 회차 없음」을 정하지 않는다');
  assert.ok(await screen.until(() => probe(screen).label === '1'));
  assert.equal(probe(screen).nothingPaid, false);
});

test('들어올 때 새로 읽기가 인터넷 끊김으로 실패하면 옛 금액 대신 a1(볼 수 없음은 아님)', async () => {
  const client = await cachedClient(F5B_ID);
  query.onlineManager.setOnline(false);
  useDevState.setState({ networkError: true });
  const screen = await openScreen(PROBE, { contractId: F5B_ID }, client);
  assert.ok(await screen.until(() => probe(screen).failed), '새로 읽기 실패');
  assert.equal(probe(screen).blocked, null, 'NETWORK_ERROR 는 볼 수 없음이 아니다');
  assert.equal(probe(screen).label, null, '옛 캐시 금액을 그리지 않는다');
});

test('한 번 새로 받은 뒤 다시 읽기가 인터넷 끊김으로 실패해도 받은 회차 화면을 그대로 둔다(a1 로 바꾸지 않음)', async () => {
  const client = await cachedClient(F5B_ID);
  const screen = await openScreen(PROBE, { contractId: F5B_ID }, client);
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
    const client = cached ? await cachedClient(F5B_ID) : await contractClient(F5B_ID);
    // 목업 서버의 F5b 회차(API-TR-03)를 부른 횟수. 위 준비에서 부른 것은 세지 않는다
    const counter = countReads(homeInstallmentLists, F5B_ID);
    try {
      const first = await openScreen(PROBE, { contractId: F5B_ID }, client);
      assert.ok(await first.until(() => probe(first).label === '1'));
      await first.wait(700);
      assert.equal(counter.reads(), 1, '들어올 때 한 번');
      await first.close();

      // 30초(전역 staleTime) 안에 다시 들어와도 새로 읽는다
      const again = await openScreen(PROBE, { contractId: F5B_ID }, client);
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
  const restore = failOn(homeInstallmentLists, F5B_ID, apiError('HTTP_403', '요청을 처리하지 못했어요.', 403));
  try {
    const screen = await openScreen(PROBE, { contractId: F5B_ID }, client);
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
  const restore = failOn(documentLists, F5B_ID, apiError('HTTP_404', '요청을 처리하지 못했어요.', 404));
  try {
    const screen = await openScreen(PROBE, { contractId: F5B_ID }, client);
    assert.ok(await screen.until(() => probe(screen).blocked === 'HTTP_404'));
    assert.ok(client.getQueryData(documentKeys.list(F5B_ID)), '예전 data 는 캐시에 남아 있다');
  } finally {
    restore();
  }
});

test('30초가 지난 캐시(앞 회차)로 들어와 새로 읽기가 500이면 앞 회차를 「이번에 받은 돈」으로 그리지 않고 a1(PR #65 진성민)', async () => {
  const server = await getInstallments(F6E_ID);
  const client = await contractClient(F6E_ID);
  // 상세를 본 지 30초가 지나 캐시가 낡았다. 옛 캐시의 이번에 받은 회차는 앞 회차(1)이고, 서버에는 2-1 회차가 들어와 있다
  client.setQueryData(contractKeys.installments(F6E_ID), beforePaid(server, '2-1'), { updatedAt: Date.now() - 60_000 });
  client.setQueryData(documentKeys.list(F6E_ID), await getContractDocuments(F6E_ID));
  const restore = failOn(homeInstallmentLists, F6E_ID, apiError('HTTP_500', '요청을 처리하지 못했어요.', 500));
  try {
    const screen = await openScreen(PROBE, { contractId: F6E_ID }, client);
    assert.equal(probe(screen).label, null, '새로 읽기 전에도 앞 회차를 그리지 않는다');
    assert.ok(await screen.until(() => probe(screen).failed), '새로 읽기 실패');
    assert.equal(probe(screen).label, null, '실패해도 옛 캐시의 앞 회차(1)를 그리지 않는다(화면은 a1)');
    assert.equal(probe(screen).blocked, null, '500 은 볼 수 없음(a2)이 아니다');
    assert.equal(probe(screen).nothingPaid, false, '약속 상세로 보내지 않는다');
  } finally {
    restore();
  }
});

/** 최민재 약속의 회차를 모두 받은 모습(마지막 4회차를 가장 늦게 받음). 서버는 약속을 아직 상환 중으로 둔다(EVT-09 전) */
async function allPaidF5b(): Promise<InstallmentList> {
  const server = await getInstallments(F5B_ID);
  return {
    ...server,
    paid: server.principal,
    remaining: 0,
    installments: server.installments.map((item, index) => ({ ...item, status: 'PAID', overdueDays: 0, paidAt: `2027-03-0${index + 1}T01:00:00Z` })),
  };
}

test('마지막 회차를 받았는데 약속이 아직 상환 중이면 완납이 될 때까지 약속을 다시 읽고, 완납이면 멈춘다(PR #65 진성민)', async () => {
  const paidAll = await allPaidF5b();
  const restore = override(homeInstallmentLists, F5B_ID, () => paidAll);
  const status = minjaeContract.status;
  try {
    const client = await contractClient(F5B_ID);
    const contractReads = () => client.getQueryState(contractKeys.detail(F5B_ID))?.dataUpdateCount ?? 0;
    const screen = await openScreen(PROBE, { contractId: F5B_ID }, client);
    assert.ok(await screen.until(() => probe(screen).label === '4'), '마지막 회차');
    assert.equal(probe(screen).pill, '상환 중', '완납은 약속 상태 그대로(앱이 정하지 않음)');
    const before = contractReads();
    assert.ok(await screen.until(() => contractReads() > before), '조건이 맞으면 약속을 다시 읽는다(처음은 바로, 그 뒤 3초마다)');
    assert.equal(probe(screen).pill, '상환 중');

    // 서버가 약속을 완납으로 바꿨다(EVT-09)
    minjaeContract.status = 'COMPLETED';
    assert.ok(await screen.until(() => probe(screen).pill === '완납'), '다음 읽기에서 「완납」');
    const stopped = contractReads();
    await screen.wait(3_500);
    assert.equal(contractReads(), stopped, '완납이면 더 읽지 않는다');
  } finally {
    minjaeContract.status = status;
    restore();
  }
});

test('완납을 기다리며 약속을 다시 읽다 실패하면 멈추고 화면을 그대로 둔다(끝없이 읽지 않음)', async () => {
  const paidAll = await allPaidF5b();
  const restore = override(homeInstallmentLists, F5B_ID, () => paidAll);
  try {
    const client = await contractClient(F5B_ID);
    const state = () => client.getQueryState(contractKeys.detail(F5B_ID));
    const screen = await openScreen(PROBE, { contractId: F5B_ID }, client);
    assert.ok(await screen.until(() => probe(screen).label === '4'));
    // 인터넷이 끊겨 다음 약속 읽기가 실패한다
    await screen.run(() => useDevState.setState({ networkError: true }));
    assert.ok(await screen.until(() => state()?.status === 'error'), '약속 다시 읽기 실패');
    const failures = state()?.errorUpdateCount;
    await screen.wait(3_500);
    assert.equal(state()?.errorUpdateCount, failures, '실패한 뒤에는 다시 읽지 않는다');
    assert.equal(state()?.fetchStatus, 'idle');
    assert.equal(probe(screen).label, '4', '화면은 그대로');
    assert.equal(probe(screen).pill, '상환 중');
  } finally {
    restore();
  }
});

/** 시계를 멈춘 채 run 을 돌린다(캐시를 넣은 때와 다시 읽기가 성공한 때가 같은 밀리초). 끝나면 되돌린다 */
async function withFrozenClock(run: (frozen: number) => Promise<void>): Promise<void> {
  const realNow = Date.now;
  const frozen = realNow();
  Date.now = () => frozen;
  try {
    await run(frozen);
  } finally {
    Date.now = realNow;
  }
}

for (const [name, contractId, label, stale] of [
  ['캐시와 서버가 같은 회차(F5b)', F5B_ID, '1', null],
  ['캐시는 앞 회차, 서버는 새 입금(F6e)', F6E_ID, '2-1', '2-1'],
] as const) {
  test(`캐시를 넣은 때와 다시 읽기가 성공한 때가 같은 밀리초여도 새로 받은 회차를 그린다(${name}, PR #65 코드래빗)`, async () => {
    const server = await getInstallments(contractId);
    await withFrozenClock(async (frozen) => {
      const client = await cachedClient(contractId, stale ? beforePaid(server, stale) : server);
      const screen = await openScreen(PROBE, { contractId }, client);
      assert.ok(await screen.until(() => probe(screen).label === label), '빈 틀에 머물지 않는다');
      const state = client.getQueryState(contractKeys.installments(contractId));
      assert.equal(state?.dataUpdatedAt, frozen, '받은 시각은 캐시를 넣은 때와 같다(시각으로는 새로 받았는지 모름)');
      assert.equal(probe(screen).nothingPaid, false);
    });
  });
}

test('완납 기다리기 조건이 처음 맞으면 3초를 기다리지 않고 약속을 바로 읽는다(옛 상환 중 캐시, 서버는 이미 완납, PR #65 코드래빗)', async () => {
  const paidAll = await allPaidF5b();
  const restore = override(homeInstallmentLists, F5B_ID, () => paidAll);
  const status = minjaeContract.status;
  try {
    // 마지막 회차 전에 읽어 둔 약속(상환 중)이 캐시에 있고, 서버는 그 뒤 완납이 됐다
    const client = await contractClient(F5B_ID);
    minjaeContract.status = 'COMPLETED';
    const screen = await openScreen(PROBE, { contractId: F5B_ID }, client);
    assert.ok(await screen.until(() => probe(screen).label === '4'), '마지막 회차');
    assert.ok(await screen.until(() => probe(screen).pill === '완납', 2_000), '3초 간격을 기다리지 않고 「완납」');
  } finally {
    minjaeContract.status = status;
    restore();
  }
});

test('상환 중인 보통 약속(안 받은 회차가 있음)은 약속을 다시 읽지 않는다', async () => {
  const client = await cachedClient(F5B_ID);
  const contractState = () => client.getQueryState(contractKeys.detail(F5B_ID));
  const before = contractState()?.dataUpdateCount;
  const screen = await openScreen(PROBE, { contractId: F5B_ID }, client);
  assert.ok(await screen.until(() => probe(screen).label === '1'));
  await screen.wait(3_500);
  assert.equal(contractState()?.dataUpdateCount, before, '바로 읽기도, 3초 다시 읽기도 없다');
  assert.equal(contractState()?.fetchStatus, 'idle');
  assert.equal(probe(screen).pill, '상환 중');
});
