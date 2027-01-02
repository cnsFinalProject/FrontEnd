// 주계좌 없음(a0) 「주계좌 등록하기」의 갈 곳을 F2a, F2b, F2c 실제 화면과 목업으로 본다(testing/renderScreen.ts). 주인 진성민
// 등록하고 돌아온 뒤 이어지는지도 본다. 돌아오는 이동은 me/F10bAccount.test.ts.
// 가입을 마친 회원을 가입용 F1c 로 보내면 서버가 받지 않아 나아갈 수 없다(API-USR-08).

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ConnectMock from '../../../api/mock/fixtures/connect.ts';
import type * as UserMock from '../../../api/mock/fixtures/user.ts';
import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import type { Me } from '../../../types/index.ts';
import { closeScreens, openScreen, query, real, setFocused } from './testing/renderScreen.ts';

const connect = real<typeof ConnectMock>('api/mock/fixtures/connect');
const users = real<typeof UserMock>('api/mock/fixtures/user') as { mockMe: typeof UserMock.mockMe };
const session = real<typeof Session>('lib/session');
const { useDevState } = real<typeof DevState>('store/devState');
const { userKeys } = real<{ userKeys: { me: readonly unknown[] } }>('api/user');
const load = users.mockMe;

type Screen = Awaited<ReturnType<typeof openScreen>>;
const A0 = '주계좌를 먼저 등록해 주세요';
/** 주소에는 돌아오라는 표시 하나뿐이다 */
const F10B = { how: 'push', to: { pathname: '/(tabs)/me/account', params: { back: '1' } }, options: { withAnchor: true } };
type SheetProps = { title: string; primary: { label: string; onPress: () => void } };
const sheet = (screen: Screen) => screen.sheet() as SheetProps | undefined;

type Client = InstanceType<typeof query.QueryClient>;
const newClient = (): Client => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
const pickInvite = (screen: Screen) => screen.run(() => (screen.parts('Pressable').find((part) => String(part.accessibilityLabel).startsWith('비대면 계약')) as { onPress: () => void }).onPress());

/** 화면을 열어 주계좌 없이 나아가려고 한다, 계좌를 등록하고 돌아와 다시 나아간다 */
const WAYS: [string, (client: Client) => Promise<Screen>, (screen: Screen) => Promise<boolean>][] = [
  [
    'F2a 방식 고르기',
    async (client) => {
      const screen = await openScreen({ path: 'features/connect/starter/F2aChoose', name: 'F2aChoose' }, {}, client);
      // 내 정보를 읽어 이름이 보일 때까지
      assert.ok(await screen.until(() => (screen.parts('BubbleHeader')[0].lead as { kind: string }).kind === 'person'));
      await pickInvite(screen);
      return screen;
    },
    async (screen) => {
      await pickInvite(screen);
      return screen.navigations.length === 2 && JSON.stringify(screen.navigations[1]).includes('/connect/invite');
    },
  ],
  [
    'F2b 아이디로 찾기',
    async (client) => {
      const screen = await openScreen({ path: 'features/connect/starter/F2bInviteById/FindFlow', name: 'FindFlow' }, { role: 'LENDER', again: undefined }, client);
      await screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText('harin_lee'));
      await screen.run(() => (screen.parts('Pressable').find((part) => part.accessibilityLabel === '찾기') as { onPress: () => void }).onPress());
      assert.ok(await screen.until(() => screen.canPress('초대 보내기')));
      await screen.press('초대 보내기');
      return screen;
    },
    async (screen) => {
      // 찾은 사람이 그대로 남아 있다
      await screen.press('초대 보내기');
      return sheet(screen)?.primary.label !== undefined && sheet(screen)?.title !== A0;
    },
  ],
  [
    'F2c 초대 확인',
    async (client) => {
      const later = new Date(Date.now() + 3_600_000).toISOString();
      await session.saveTokens({ accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later }, 'ACTIVE');
      const screen = await openScreen({ path: 'features/connect/joiner/F2cOpenInvite/F2cOpenInvite', name: 'F2cOpenInvite' }, { contractId: connect.MOCK_INVITE_CONTRACT_ID }, client);
      assert.ok(await screen.until(() => screen.canPress('맞아요, 시작할게요') && client.getQueryData(userKeys.me) !== undefined));
      // 읽은 내 정보가 화면에 닿을 때까지
      await screen.wait(50);
      await screen.press('맞아요, 시작할게요');
      return screen;
    },
    async (screen) => {
      await screen.press('맞아요, 시작할게요');
      return screen.until(() => screen.canPress('조건 쓰기'));
    },
  ],
];

test.beforeEach(() => {
  connect.resetConnectMock();
  session.configureSessionStorage(session.createMemoryStorage());
});
test.afterEach(async () => {
  await closeScreens();
  users.mockMe = load;
  useDevState.getState().reset();
});

/** F10b 가 위에 열려 등록을 마치고(내 정보를 새로 읽음) 이 화면으로 돌아온 것처럼 */
async function registerAndReturn(screen: Screen, client: Client) {
  await screen.run(() => setFocused(false));
  users.mockMe = load;
  await screen.run(() => client.invalidateQueries({ queryKey: userKeys.me }));
  // 읽은 내 정보가 화면에 닿을 때까지
  assert.ok(await screen.until(() => client.getQueryData<Me>(userKeys.me)?.primaryAccount != null));
  await screen.wait(50);
  await screen.run(() => setFocused(true));
}

for (const [name, tryWithoutAccount, tryAgain] of WAYS) {
  test(`${name}: 가입을 마친 회원이면 계좌 관리(F10b), 가입 대기면 가입용 주계좌 등록(F1c). 초대 값은 싣지 않는다`, async () => {
    for (const [status, to] of [
      ['ACTIVE', F10B],
      ['PENDING', { how: 'push', to: '/(auth)/account' }],
    ] as const) {
      users.mockMe = (flags): Me => ({ ...load(flags), status, primaryAccount: null });
      const screen = await tryWithoutAccount(newClient());
      assert.ok(await screen.until(() => sheet(screen)?.title === A0), status);
      await screen.run(() => sheet(screen)?.primary.onPress());
      assert.deepEqual(screen.navigations, [to], status);
      assert.equal(sheet(screen), undefined);
      await screen.close();
    }
  });

  test(`${name}: 등록하고 돌아오면 새 주계좌로 바로 이어 간다. a0 이 또 뜨지 않는다`, async () => {
    users.mockMe = (flags): Me => ({ ...load(flags), primaryAccount: null });
    const client = newClient();
    const screen = await tryWithoutAccount(client);
    assert.ok(await screen.until(() => sheet(screen)?.title === A0));
    await screen.run(() => sheet(screen)?.primary.onPress());
    await registerAndReturn(screen, client);
    assert.equal(sheet(screen), undefined);
    assert.ok(await tryAgain(screen));
    assert.notEqual(sheet(screen)?.title, A0);
  });
}

test('F2c: 등록하는 사이 초대 3분이 끝났으면 돌아오자마자 「초대 시간이 지났어요」. 가려진 동안에는 창을 띄우지 않는다', async () => {
  users.mockMe = (flags): Me => ({ ...load(flags), primaryAccount: null });
  const client = newClient();
  const screen = await WAYS[2][1](client);
  assert.ok(await screen.until(() => sheet(screen)?.title === A0));
  await screen.run(() => sheet(screen)?.primary.onPress());
  await screen.run(() => setFocused(false));
  const clock = Date.now;
  try {
    Date.now = () => clock() + 4 * 60_000;
    await screen.wait(600);
    assert.equal(sheet(screen), undefined);
    await registerAndReturn(screen, client);
    assert.ok(await screen.until(() => sheet(screen)?.title === '초대 시간이 지났어요', 2_000));
    assert.equal(screen.canPress('맞아요, 시작할게요'), false);
  } finally {
    Date.now = clock;
  }
});
