// 연결을 마친 화면에서 협상으로 가면 아래에 방식 고르기(/connect)를 남기지 않는지 실제 화면으로 본다(testing/renderScreen.ts). 주인 진성민
// 상세를 캐시에 넣고 열어 목업 응답(300ms)을 기다리지 않는다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ConnectMock from '../../../api/mock/fixtures/connect.ts';
import type * as DevState from '../../../store/devState.ts';
import type { ContractDetail } from '../../../types/index.ts';
import { closeScreens, openScreen, query, real } from './testing/renderScreen.ts';

const { confirmPeer, createJoin, getConnectContract, harinFirstOffer, resetConnectMock, scanQr, simulatePeer } = real<typeof ConnectMock>('api/mock/fixtures/connect');
const { getDevFlags } = real<typeof DevState>('store/devState');
const { contractKeys } = real<{ contractKeys: { detail: (id: number) => readonly unknown[] } }>('api/contract');

const F2A = { path: 'features/connect/starter/F2aShowQr/F2aShowQr', name: 'F2aShowQr' };
const F2B = { path: 'features/connect/starter/F2bInviteById/WaitFlow', name: 'WaitFlow' };
const F2D = { path: 'features/connect/joiner/F2dScanQr/F2dScanQr', name: 'F2dScanQr' };

/** 내가 찍은 계약이 이어진 상세(빌리는 사람, 조건을 쓸 차례) */
function connected(patch: Partial<ContractDetail> = {}): ContractDetail {
  resetConnectMock();
  const { contractId } = scanQr('test-qr', getDevFlags());
  confirmPeer(contractId, getDevFlags());
  simulatePeer(contractId, getDevFlags());
  const detail = getConnectContract(contractId, getDevFlags()) as ContractDetail;
  assert.deepEqual([detail.status, detail.myAction], ['NEGOTIATING', 'PROPOSE']);
  return { ...detail, ...patch };
}

const offer = harinFirstOffer(new Date().toISOString());
const offered: Partial<ContractDetail> = { myRole: 'LENDER', myAction: 'RESPOND_OFFER', turnRole: 'LENDER', latestOffer: offer };

async function open(file: typeof F2A, detail: ContractDetail) {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  client.setQueryData(contractKeys.detail(detail.contractId), detail);
  return openScreen(file, { contractId: detail.contractId }, client, 'android');
}

const toNegotiate = (id: number) => [
  { how: 'dismissTo', to: '/(tabs)/home' },
  { how: 'push', to: { pathname: '/contract/[id]/negotiate', params: { id: String(id) } } },
];

test.afterEach(closeScreens);

for (const [name, file, patch] of [
  ['F2d s4', F2D, {}],
  ['F2b s3', F2B, { method: 'INVITE' }],
] as const) {
  test(`${name} 「조건 쓰기」: 두 번 눌러도 한 번, 홈까지 돌아간 뒤 협상을 연다`, async () => {
    const detail = connected(patch);
    const screen = await open(file, detail);
    const press = screen.button('조건 쓰기')?.onPress as () => void;
    await screen.run(() => {
      press();
      press();
    });
    assert.deepEqual(screen.navigations, toNegotiate(detail.contractId));
  });
}

for (const [name, file, patch] of [
  ['F2a s5', F2A, {}],
  ['F2b s3', F2B, { method: 'INVITE' }],
] as const) {
  test(`${name} 「조건을 보냈어요」 띠: 두 번 눌러도 한 번, 홈까지 돌아간 뒤 협상을 연다`, async () => {
    const detail = connected({ ...offered, ...patch });
    const screen = await open(file, detail);
    const bar = screen.parts('NoticeBar')[0] as { onPress: () => void };
    await screen.run(() => {
      bar.onPress();
      bar.onPress();
    });
    assert.deepEqual(screen.navigations, toNegotiate(detail.contractId));
  });
}

test('F2b: 보고 있지 않은 사이 협상이 더 나아갔으면 저절로 넘길 때도 홈까지 돌아간 뒤 연다', async () => {
  const detail = connected({ method: 'INVITE', myAction: 'WAIT_OFFER', latestOffer: offer });
  const screen = await open(F2B, detail);
  assert.deepEqual(screen.navigations, toNegotiate(detail.contractId));
});

// 보는 사이 이미 협상을 지난 약속: 약속 상세가 그 단계 화면으로 보낸다. 그 화면의 뒤로도 방식 고르기가 아니라 홈
for (const [name, file, patch] of [
  ['F2a', F2A, { myRole: 'LENDER' }],
  ['F2d', F2D, {}],
  ['F2b', F2B, { method: 'INVITE' }],
] as const) {
  test(`${name}: 협상을 지난 약속이면 저절로 넘길 때 홈까지 돌아간 뒤 약속 상세를 연다`, async () => {
    const detail = connected({ status: 'CANCELLED', endReason: 'CANCEL_AGREED', myAction: 'NONE', ...patch });
    const screen = await open(file, detail);
    assert.deepEqual(screen.navigations, [
      { how: 'dismissTo', to: '/(tabs)/home' },
      { how: 'push', to: { pathname: '/contract/[id]', params: { id: String(detail.contractId) } } },
    ]);
  });
}

test('F2d a2 「아니에요」 창: 알림은 가지 않고 상대가 열어 둔 화면만 바뀐다(F-CTR-06)', async () => {
  resetConnectMock();
  const { contractId } = scanQr('test-qr', getDevFlags());
  const screen = await open(F2D, getConnectContract(contractId, getDevFlags()) as ContractDetail);
  await screen.press('아니에요');
  const sheet = screen.sheet() as { title: string; body: string };
  assert.equal(sheet.title, '도윤님이 아닌가요?');
  assert.equal(sheet.body, '연결을 끊으면 도윤님 화면에도 보여요. 끊은 사실은 기록으로 남아요.');
});

test('F2a: 띄운 QR 로 이어진 약속도 조건이 오기 전에는 떠나지 않는다', async () => {
  resetConnectMock();
  const { contractId } = createJoin({ method: 'QR', myRole: 'LENDER' }, getDevFlags());
  const screen = await open(F2A, getConnectContract(contractId, getDevFlags()) as ContractDetail);
  assert.deepEqual(screen.navigations, []);
});
