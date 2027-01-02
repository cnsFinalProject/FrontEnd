// 주계좌 없음(a0) 「주계좌 등록하기」의 갈 곳을 F2a, F2b, F2c 실제 화면과 목업으로 본다(testing/renderScreen.ts). 주인 진성민
// 가입을 마친 회원을 가입용 F1c 로 보내면 서버가 받지 않아 나아갈 수 없다(API-USR-08).

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ConnectMock from '../../../api/mock/fixtures/connect.ts';
import type * as UserMock from '../../../api/mock/fixtures/user.ts';
import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import type { Me } from '../../../types/index.ts';
import { closeScreens, openScreen, query, real } from './testing/renderScreen.ts';

const connect = real<typeof ConnectMock>('api/mock/fixtures/connect');
const users = real<typeof UserMock>('api/mock/fixtures/user') as { mockMe: typeof UserMock.mockMe };
const session = real<typeof Session>('lib/session');
const { useDevState } = real<typeof DevState>('store/devState');
const { userKeys } = real<{ userKeys: { me: readonly unknown[] } }>('api/user');
const load = users.mockMe;

type Screen = Awaited<ReturnType<typeof openScreen>>;
type SheetProps = { title: string; primary: { label: string; onPress: () => void } };
const sheet = (screen: Screen) => screen.sheet() as SheetProps | undefined;

/** 화면을 열어 주계좌 없이 나아가려고 한다 */
const WAYS: [string, (client: InstanceType<typeof query.QueryClient>) => Promise<Screen>][] = [
  [
    'F2a 방식 고르기',
    async (client) => {
      const screen = await openScreen({ path: 'features/connect/starter/F2aChoose', name: 'F2aChoose' }, {}, client);
      // 내 정보를 읽어 이름이 보일 때까지
      assert.ok(await screen.until(() => (screen.parts('BubbleHeader')[0].lead as { kind: string }).kind === 'person'));
      const card = screen.parts('Pressable').find((part) => String(part.accessibilityLabel).startsWith('비대면 계약')) as { onPress: () => void };
      await screen.run(() => card.onPress());
      return screen;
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

for (const [name, tryWithoutAccount] of WAYS) {
  test(`${name}: 가입을 마친 회원이면 계좌 관리(F10b), 가입 대기면 가입용 주계좌 등록(F1c). 초대 값은 싣지 않는다`, async () => {
    for (const [status, to] of [
      ['ACTIVE', { how: 'push', to: '/(tabs)/me/account', options: { withAnchor: true } }],
      ['PENDING', { how: 'push', to: '/(auth)/account' }],
    ] as const) {
      users.mockMe = (flags): Me => ({ ...load(flags), status, primaryAccount: null });
      const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
      const screen = await tryWithoutAccount(client);
      assert.ok(await screen.until(() => sheet(screen)?.title === '주계좌를 먼저 등록해 주세요'), status);
      await screen.run(() => sheet(screen)?.primary.onPress());
      assert.deepEqual(screen.navigations, [to], status);
      assert.equal(sheet(screen), undefined);
      await screen.close();
    }
  });
}
