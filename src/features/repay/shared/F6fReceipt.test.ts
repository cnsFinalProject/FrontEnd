// F6f 영수증 화면을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(4.5.1 리뷰, PR #61)
// 무엇을 그릴지 고르는 규칙만 보는 것은 receiptGate.test.ts. 목업 약속 42: 영수증은 1, 2-1 회차, 회차는 1, 2-1, 2-2, 3.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { contractKeys, getContract, getInstallments } = real<{
  contractKeys: { detail: (id: number) => readonly unknown[]; installments: (id: number) => readonly unknown[] };
  getContract: (id: number) => Promise<unknown>;
  getInstallments: (id: number) => Promise<unknown>;
}>('api/contract');
const { documentKeys, getContractDocuments } = real<{
  documentKeys: { list: (id: number) => readonly unknown[] };
  getContractDocuments: (id: number) => Promise<unknown>;
}>('api/document');

const ROUTE = { path: 'features/repay/shared/F6fReceipt', name: 'F6fReceipt' };
const CONTRACT_ID = 42;
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type SheetProps = { title: string; primary: { label: string; onPress: () => void } };
const sheetTitle = (screen: Screen) => (screen.sheet() as SheetProps | undefined)?.title;

test.afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
  query.onlineManager.setOnline(true);
});

test('갚은 회차(2-1)는 영수증을 그린다', async () => {
  const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, newClient());
  assert.ok(await screen.until(() => screen.parts('StepCard').length === 1));
  assert.equal(sheetTitle(screen), undefined);
});

test('약속에 있는데 아직 안 갚은 회차(3)는 「아직 영수증이 없어요」와 「약속 보기」', async () => {
  const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '3' }, newClient());
  assert.ok(await screen.until(() => sheetTitle(screen) === '아직 영수증이 없어요'));
  assert.equal((screen.sheet() as SheetProps).primary.label, '약속 보기');
});

for (const [name, label] of [
  ['그 약속에 없는 회차(9)', '9'],
  ['회차 이름이 없는 주소', undefined],
] as const) {
  test(`${name}는 「아직 영수증이 없어요」가 아니라 a2`, async () => {
    const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label }, newClient());
    assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속을 볼 수 없어요'));
    // 늦게 끝난 읽기가 바꾸지 않는다
    await screen.wait(700);
    assert.equal(sheetTitle(screen), '이 약속을 볼 수 없어요');
  });
}

test('목록에 그 회차가 없는 채 인터넷이 끊기면 다시 읽기가 실패까지 가서 a1, 다시 불러오면 판단한다', async () => {
  const client = newClient();
  // 약속 상세에서 막 넘어온 것처럼 캐시가 새것이다(열 때 저절로 다시 읽지 않음)
  client.setQueryData(contractKeys.detail(CONTRACT_ID), await getContract(CONTRACT_ID));
  client.setQueryData(documentKeys.list(CONTRACT_ID), await getContractDocuments(CONTRACT_ID));
  client.setQueryData(contractKeys.installments(CONTRACT_ID), await getInstallments(CONTRACT_ID));
  query.onlineManager.setOnline(false);
  useDevState.setState({ networkError: true });

  const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-2' }, client);
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속을 불러오지 못했어요'));

  query.onlineManager.setOnline(true);
  useDevState.setState({ networkError: false });
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === '아직 영수증이 없어요'));
});
