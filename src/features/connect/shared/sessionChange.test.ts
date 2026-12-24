// 연결 요청(F2a, F2b, F2d)을 보낸 뒤 다른 계정으로 로그인하면, 늦게 온 앞 계정의 응답을 버리는지 실제 훅과 목업으로 본다. 주인 진성민
// 받은 초대의 받기, 거절(F2c)은 joiner/F2cOpenInvite/openFlow.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ConnectApi from '../../../api/connect.ts';
import type * as ConnectMock from '../../../api/mock/fixtures/connect.ts';
import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real } from './testing/renderScreen.ts';

const api = real<typeof ConnectApi>('api/connect');
const mock = real<typeof ConnectMock>('api/mock/fixtures/connect');
const session = real<typeof Session>('lib/session');
const { getDevFlags } = real<typeof DevState>('store/devState');
const { contractKeys } = real<{ contractKeys: { detail: (id: number) => readonly unknown[] } }>('api/contract');

async function signIn() {
  const later = new Date(Date.now() + 3_600_000).toISOString();
  await session.saveTokens({ accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later }, 'ACTIVE');
}

type Mutation = { mutate: (variables: never) => void; isPending: boolean; status: string };

/** 훅 하나만 그리는 화면. openScreen 은 src 아래 파일이 내보낸 것을 그리므로 불러온 모듈에 잠깐 붙인다 */
async function mount(useHook: () => Mutation, client: InstanceType<typeof query.QueryClient>) {
  let now: Mutation | undefined;
  (api as unknown as Record<string, unknown>).Probe = function Probe() {
    now = useHook();
    return null;
  };
  const screen = await openScreen({ path: 'api/connect', name: 'Probe' }, {}, client);
  return { screen, hook: () => now as Mutation };
}

/** 새 계정이 읽어 둔 값. 앞 계정의 응답 때문에 무효가 되면 안 된다 */
const FRESH = contractKeys.detail(1042);

const createQr = () => mock.createJoin({ method: 'QR', myRole: 'LENDER' }, getDevFlags());
const CASES: { name: string; useHook: () => Mutation; prepare: () => unknown }[] = [
  { name: 'F2a QR 열기', useHook: api.useCreateJoin, prepare: () => ({ method: 'QR', myRole: 'LENDER' }) },
  { name: 'F2a 「맞아요」', useHook: api.useApproveConnect, prepare: () => createQr().contractId },
  { name: 'F2a, F2d 「아니에요」', useHook: api.useRejectConnect, prepare: () => createQr().contractId },
  { name: 'F2a, F2b, F2d 끊기와 거두기', useHook: api.useCancelConnect, prepare: () => ({ contractId: createQr().contractId, version: 1 }) },
  { name: 'F2b 초대 보내기', useHook: api.useCreateJoin, prepare: () => ({ method: 'INVITE', myRole: 'LENDER', inviteeLoginId: 'harin_lee' }) },
  { name: 'F2d 찍기', useHook: api.useScanQr, prepare: () => 'mock-peer-qr' },
  { name: 'F2d 「맞아요」', useHook: api.useConfirmPeer, prepare: () => createQr().contractId },
];

test.beforeEach(async () => {
  mock.resetConnectMock();
  session.configureSessionStorage(session.createMemoryStorage());
  await signIn();
});
test.afterEach(closeScreens);

for (const { name, useHook, prepare } of CASES) {
  test(`${name}: 보낸 뒤 계정이 바뀌면 새 계정의 값을 무효로 하지 않고 캐시에도 남기지 않는다. 그대로면 다시 읽게 한다`, async () => {
    for (const changed of [false, true]) {
      // 앞 차례에 찍은 QR 이 「이미 쓴 QR」이 되지 않게
      mock.resetConnectMock();
      const client = new query.QueryClient({ defaultOptions: { queries: { retry: false } } });
      const { screen, hook } = await mount(useHook, client);
      const variables = prepare() as never;
      await screen.run(() => hook().mutate(variables));
      if (changed) {
        // useLogin 처럼 토큰을 바꾸고 불러온 값을 지운다
        await signIn();
        client.clear();
      }
      client.setQueryData(FRESH, { contractId: 1042 });
      // 목업 응답은 300ms 뒤에 온다
      await screen.wait(600);
      assert.equal(client.getQueryState(FRESH)?.isInvalidated, !changed, `계정 바뀜 ${changed}`);
      if (changed) assert.deepEqual(client.getQueryCache().findAll({ queryKey: api.connectKeys.all }), []);
      await closeScreens();
    }
  });
}

test('그대로인 계정이면 찍은 응답과 첫 QR 값을 캐시에 넣는다', async () => {
  for (const [useHook, variables] of [
    [api.useScanQr, 'mock-peer-qr'],
    [api.useCreateJoin, { method: 'QR', myRole: 'LENDER' }],
  ] as const) {
    const client = new query.QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { screen, hook } = await mount(useHook as () => Mutation, client);
    await screen.run(() => hook().mutate(variables as never));
    await screen.wait(600);
    assert.equal(client.getQueryCache().findAll({ queryKey: api.connectKeys.all }).length, 1);
    await closeScreens();
  }
});
