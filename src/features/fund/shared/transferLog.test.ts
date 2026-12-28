// F4o 송금 기록을 실제 화면과 목업으로, 가짜 시계로 돌린다. 주인 진성민(4.4.11)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as LogMock from '../../../api/mock/fixtures/transferLog.ts';
import { real } from '../../connect/shared/testing/renderScreen.ts';
import { bubble, fundKeys, ids, newClient, openScreen, peer, resetEachTest, type Screen, sheetTitle, useDevState } from '../lender/F4fSendMoney/testing/fundScreen.ts';

const { setTransferLogScenario } = real<typeof LogMock>('api/mock/fixtures/transferLog');
resetEachTest();
test.beforeEach(() => setTransferLogScenario(undefined));

const LOG = { path: 'features/fund/shared/F4oTransferLog', name: 'F4oTransferLog' };
const plain = (screen: Screen) => bubble(screen).replace(/\s/g, ' ');
async function open(contractId: number | undefined, client = newClient()) {
  const screen = await openScreen(LOG, { contractId }, client);
  assert.ok(await screen.until(() => bubble(screen) !== '' || sheetTitle(screen) !== undefined));
  return screen;
}

test('확인 중이던 송금이 도착하면 5초 다시 읽기만으로 바뀐다. 그 전에는 됐다고 하지 않는다', async () => {
  const screen = await open(ids.sending);
  assert.equal(plain(screen), '30만 원을 확인하고 있어요');
  assert.ok(screen.has('결과가 나오면 알려 드려요'));
  assert.equal(screen.has('들어갔어요'), false);
  await screen.wait(20_000);
  assert.equal(plain(screen), '30만 원을 확인하고 있어요');
  peer(ids.sending, 'arrive');
  assert.ok(await screen.until(() => plain(screen) === '30만 원을 보냈어요', 6_000));
  assert.ok(screen.has('하린님 주계좌에 들어갔어요'));
  assert.equal(screen.has('결과가 나오면 알려 드려요'), false);
});

test('되돌아오면 돌려받았다고 알린다. 다시 읽기가 실패하는 동안은 확인 중 그대로', async () => {
  const screen = await open(ids.sending);
  await screen.run(() => useDevState.setState({ networkError: true }));
  peer(ids.sending, 'return');
  assert.ok(await screen.until(() => screen.has('새로 확인하지 못했어요'), 6_000));
  assert.equal(plain(screen), '30만 원을 확인하고 있어요');
  await screen.run(() => useDevState.setState({ networkError: false }));
  assert.ok(await screen.until(() => plain(screen) === '30만 원을 돌려받았어요', 11_000));
  assert.ok(screen.has('내 주계좌로 돌려받았어요'));
});

test('보는 사이 볼 수 없음이 오면 기록을 감추고, 그 뒤 통신 오류에도 그대로다가 새로 읽히면 다시 보인다', async () => {
  const client = newClient();
  const screen = await open(1042, client);
  const again = async (flags: { notParty: boolean; networkError: boolean }) => {
    useDevState.setState(flags);
    await screen.run(() => client.invalidateQueries({ queryKey: fundKeys.transfers(1042) }));
    await screen.wait(1_000);
  };
  const hidden = () => sheetTitle(screen) === '이 약속을 볼 수 없어요' && !screen.has('들어갔어요');
  await again({ notParty: true, networkError: false });
  assert.ok(hidden());
  await again({ notParty: false, networkError: true });
  assert.equal((client.getQueryState(fundKeys.transfers(1042))?.error as { code?: string } | null)?.code, 'NETWORK_ERROR');
  assert.ok(hidden());
  await again({ notParty: false, networkError: false });
  assert.equal(plain(screen), '30만 원을 보냈어요');
});

test('빌린 사람은 받는 사람 말로 보고, 보내기 전이면 기록이 없다고 한다', async () => {
  const screen = await open(ids.waitArrived);
  assert.equal(plain(screen), '30만 원을 받았어요');
  assert.ok(screen.has('내 주계좌에 들어왔어요'));
  await screen.back();
  await screen.back();
  assert.deepEqual(screen.navigations, [{ how: 'back' }], '뒤로는 한 번만');
  const before = await open(ids.ready);
  assert.equal(plain(before), '아직 송금한 기록이 없어요');
  assert.equal(before.parts('StepCard').length, 0);
});

test('볼 수 없는 약속과 잘못된 주소는 a2, 못 읽으면 다시 불러오기', async () => {
  for (const id of [undefined, 999_999]) assert.equal(sheetTitle(await open(id)), '이 약속을 볼 수 없어요');
  useDevState.setState({ networkError: true });
  const screen = await open(1042);
  assert.equal(sheetTitle(screen), '약속을 불러오지 못했어요');
  await screen.run(() => useDevState.setState({ networkError: false }));
  await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
  assert.ok(await screen.until(() => plain(screen) === '30만 원을 보냈어요'));
  useDevState.setState({ notParty: true });
  const denied = await open(1042);
  assert.equal(sheetTitle(denied), '이 약속을 볼 수 없어요');
  assert.equal(denied.has('들어갔어요'), false);
});
