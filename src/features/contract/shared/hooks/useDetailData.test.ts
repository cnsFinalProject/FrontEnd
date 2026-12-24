// useDetailData(약속 상세 F5a, F5c 가 같이 읽는 값)를 실제 React 와 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts, 시험용 부품 testing/DetailProbe).
// 주인 탁유진(10번, PR #69 코드래빗). 목업 약속 1044(정유나, 빌린 사람)의 회차를 목업 값을 읽을 때 정하는 값으로 잠깐 바꿔 만든다(끝나면 되돌림).

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as BundleReceivedMock from '../../../../api/mock/fixtures/bundleReceived.ts';
import type * as DevState from '../../../../store/devState.ts';
import type { Installment, InstallmentList } from '../../../../types/index.ts';
import { closeScreens, openScreen, query, real } from '../../../connect/shared/testing/renderScreen.ts';

const { contractKeys } = real<{ contractKeys: { installments: (id: number) => readonly unknown[] } }>('api/contract');
const { documentKeys } = real<{ documentKeys: { list: (id: number) => readonly unknown[] } }>('api/document');
const { useDevState } = real<typeof DevState>('store/devState');
const { homeInstallmentLists, YUNA_CONTRACT_ID } = real<{ homeInstallmentLists: Record<number, InstallmentList>; YUNA_CONTRACT_ID: number }>(
  'api/mock/fixtures/contract',
);
const { RECEIPT_WAIT_LIMIT } = real<{ RECEIPT_WAIT_LIMIT: number }>('features/contract/shared/hooks/detailPoll');
const { RECEIVED_CONTRACT_ID, setReceivedScenario } = real<typeof BundleReceivedMock>('api/mock/fixtures/bundleReceived');

const PROBE = { path: 'features/contract/shared/hooks/testing/DetailProbe', name: 'DetailProbe' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
/** 영수증 기다리기 간격(3초)보다 조금 길게 */
const ONE_POLL = 3_600;

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Seen = { receipts: Record<string, number | null>; statuses: Record<string, string>; failed: boolean; fetching: boolean };
const seen = (screen: Screen): Seen =>
  (screen.parts('View').find((part) => part.probe) as unknown as Seen | undefined) ?? { receipts: {}, statuses: {}, failed: false, fetching: false };
/** 회차마다 영수증 번호. 아직 그리기 전이면 빈 값 */
const receipts = (screen: Screen) => seen(screen).receipts;
/** 회차마다 상태 */
const statuses = (screen: Screen) => seen(screen).statuses;

const item = (installmentId: number, label: string, dueDate: string, change: Partial<Installment> = {}): Installment => ({
  installmentId,
  label,
  dueDate,
  amount: 50_000,
  status: 'SCHEDULED',
  overdueDays: 0,
  paidAt: null,
  payable: false,
  receiptDocumentId: null,
  ...change,
});

/** 서버 모습: 1회차(4451)는 냈고 영수증은 늦게 옴, 2회차(4452)는 아직 안 냄. 회차 읽기 횟수를 센다 */
function fakeServer() {
  const state = { first: null as number | null, secondPaid: false, second: null as number | null, reads: 0 };
  const list = (): InstallmentList => {
    state.reads += 1;
    const installments = [
      item(4451, '1', '2027-03-18', { status: 'PAID', paidAt: '2027-03-18T09:00:00Z', receiptDocumentId: state.first }),
      item(4452, '2', '2027-04-18', state.secondPaid ? { status: 'PAID', paidAt: '2027-04-18T09:00:00Z', receiptDocumentId: state.second } : {}),
    ];
    const paid = installments.filter((one) => one.status === 'PAID').reduce((sum, one) => sum + one.amount, 0);
    return { principal: 100_000, paid, remaining: 100_000 - paid, installments, pendingRepayment: null, disbursedAt: '2027-02-20T04:00:00Z' };
  };
  const saved = Object.getOwnPropertyDescriptor(homeInstallmentLists, YUNA_CONTRACT_ID) as PropertyDescriptor;
  Object.defineProperty(homeInstallmentLists, YUNA_CONTRACT_ID, { configurable: true, enumerable: true, get: list });
  return { state, restore: () => Object.defineProperty(homeInstallmentLists, YUNA_CONTRACT_ID, saved) };
}

/** 회차를 새로 읽게 한다(실시간 신호나 갚기 결과처럼) */
const reread = (screen: Screen, client: InstanceType<typeof query.QueryClient>) =>
  screen.run(() => void client.invalidateQueries({ queryKey: contractKeys.installments(YUNA_CONTRACT_ID) }));

test.afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
});

test('같은 약속 상세에서 두 회차를 이어 내면, 앞 회차 영수증 기다리기가 끝난 뒤 다음 회차의 늦은 영수증도 기다려 보인다', async () => {
  const server = fakeServer();
  try {
    const client = newClient();
    const screen = await openScreen(PROBE, { contractId: YUNA_CONTRACT_ID }, client);
    assert.ok(await screen.until(() => statuses(screen)['4451'] === 'PAID' && receipts(screen)['4451'] === null), '1회차는 냈는데 영수증이 아직 없다');
    // 1회차 영수증이 늦게 생긴다: 상세가 3초마다 다시 읽어 받는다
    server.state.first = 9701;
    assert.ok(await screen.until(() => receipts(screen)['4451'] === 9701, 8_000), '1회차 영수증');
    // 같은 화면에서 2회차를 낸다(갚기 결과로 회차를 새로 읽음). 영수증은 아직 없다
    server.state.secondPaid = true;
    await reread(screen, client);
    assert.ok(await screen.until(() => statuses(screen)['4452'] === 'PAID'), '2회차를 냈다');
    assert.equal(receipts(screen)['4452'], null, '2회차 영수증은 아직 없다');
    // 2회차 영수증이 늦게 생겨도 다시 읽기가 이어져 보인다(앞 회차 기다리기가 남아 막지 않는다)
    server.state.second = 9702;
    assert.ok(await screen.until(() => receipts(screen)['4452'] === 9702, 8_000), '2회차 영수증도 다시 읽어 받는다');
  } finally {
    server.restore();
  }
});

test('영수증 기다리기가 읽기 실패로 끝나면, 다시 읽기가 성공해도 같은 회차를 또 기다리지 않고 다음 회차 기다리기는 바로 시작한다', async () => {
  const server = fakeServer();
  try {
    const client = newClient();
    const screen = await openScreen(PROBE, { contractId: YUNA_CONTRACT_ID }, client);
    assert.ok(await screen.until(() => statuses(screen)['4451'] === 'PAID' && receipts(screen)['4451'] === null), '1회차 영수증을 기다린다');
    // 다시 읽기가 인터넷 끊김으로 실패한다: 1회차 기다리기가 끝난다
    useDevState.setState({ networkError: true });
    await reread(screen, client);
    assert.ok(await screen.until(() => seen(screen).failed), '읽기 실패');
    // 다시 읽기가 성공한다. 1회차 영수증은 아직 없다
    useDevState.setState({ networkError: false });
    await reread(screen, client);
    assert.ok(await screen.until(() => !seen(screen).failed), '다시 읽기 성공');
    const before = server.state.reads;
    await screen.wait(ONE_POLL);
    assert.equal(server.state.reads, before, '끝난 1회차 기다리기를 되살려 다시 읽지 않는다');
    // 2회차를 내면 그 회차 기다리기는 바로 시작해, 늦게 온 영수증을 다시 읽어 받는다
    server.state.secondPaid = true;
    await reread(screen, client);
    assert.ok(await screen.until(() => statuses(screen)['4452'] === 'PAID'), '2회차를 냈다');
    server.state.second = 9702;
    assert.ok(await screen.until(() => receipts(screen)['4452'] === 9702, ONE_POLL + 1_000), '2회차 영수증을 다시 읽어 받는다');
  } finally {
    server.restore();
  }
});

test('영수증 기다리기가 한도로 끝난 뒤 그 회차 영수증 번호가 늦게 와도 문서 목록을 한 번만 다시 읽는다', async () => {
  const server = fakeServer();
  try {
    const client = newClient();
    // 문서 목록 다시 읽기(무효로 만들기)를 센다
    let documentReloads = 0;
    const invalidate = client.invalidateQueries.bind(client);
    client.invalidateQueries = ((filters?: { queryKey?: readonly unknown[] }, ...rest: unknown[]) => {
      if (JSON.stringify(filters?.queryKey) === JSON.stringify(documentKeys.list(YUNA_CONTRACT_ID))) documentReloads += 1;
      return (invalidate as (...args: unknown[]) => Promise<void>)(filters, ...rest);
    }) as typeof client.invalidateQueries;
    const screen = await openScreen(PROBE, { contractId: YUNA_CONTRACT_ID }, client);
    assert.ok(await screen.until(() => statuses(screen)['4451'] === 'PAID' && receipts(screen)['4451'] === null), '1회차 영수증을 기다린다');
    // 한도만큼 다시 읽어도 영수증이 없다(3초를 기다리지 않고 바로 다시 읽게 한다)
    for (let index = 0; index < RECEIPT_WAIT_LIMIT; index += 1) {
      const reads = server.state.reads;
      await reread(screen, client);
      assert.ok(await screen.until(() => server.state.reads > reads && !seen(screen).fetching));
    }
    const before = server.state.reads;
    await screen.wait(ONE_POLL);
    assert.equal(server.state.reads, before, '한도에 닿아 기다리기가 끝났다');
    assert.equal(documentReloads, 0);
    // 그 뒤 다른 까닭으로 회차를 다시 읽었더니 1회차 영수증 번호가 와 있다
    server.state.first = 9701;
    await reread(screen, client);
    assert.ok(await screen.until(() => receipts(screen)['4451'] === 9701), '늦게 온 영수증 번호');
    assert.ok(await screen.until(() => documentReloads === 1), '문서 목록을 다시 읽는다');
    // 또 읽어도 한 번뿐
    await reread(screen, client);
    await screen.wait(600);
    assert.equal(documentReloads, 1, '한 번만');
  } finally {
    server.restore();
  }
});

test('받은 변경 요청에 서명까지 한 빌려준 사람의 약속 상세는 「수락하고 서명했어요」, 서명 전이면 「이제 서명만 남았어요」', async () => {
  const [signed, unsigned] = ['수락하고 서명했어요', '수락했어요, 이제 서명만 남았어요'];
  for (const [scenario, body, other] of [['7m-signed', signed, unsigned], ['7m-sign', unsigned, signed]] as const) {
    setReceivedScenario(scenario);
    const screen = await openScreen({ path: 'features/contract/shared/ContractDetailRoute', name: 'ContractDetailRoute' }, { contractId: RECEIVED_CONTRACT_ID }, newClient());
    assert.ok(await screen.until(() => screen.has(body)), scenario);
    assert.equal(screen.has(other), false, scenario);
    await closeScreens();
  }
});
