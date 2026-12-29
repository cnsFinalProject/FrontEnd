// 끝난 약속 주소의 목업 상황(?devState=)이 바뀌면 캐시의 앞 상황을 그리지 않는지. 주인 탁유진(13번, PR #83 코드래빗)
// 실제 주소 파일(app/contract/[id]/done, app/(tabs)/me/closed)을 그린다. 개발 모드(__DEV__)에서만 바뀌고 실제 빌드에서는 아무 영향이 없다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ClosedStory from '../../../../api/mock/fixtures/closedStory.ts';
import type * as ContractApi from '../../../../api/contract.ts';
import { closeScreens, openScreen, query, real, setFocused, setSearchParams } from '../../../connect/shared/testing/renderScreen.ts';

const { setClosedScenario, closedScenario } = real<typeof ClosedStory>('api/mock/fixtures/closedStory');
const { contractKeys, isClosedMockKey, setClosedDevState } = real<typeof ContractApi>('api/contract');

const DONE = { path: '../app/contract/[id]/done', name: 'default' };
const CLOSED = { path: '../app/(tabs)/me/closed', name: 'default' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
const sheetTitle = (screen: Screen) => (screen.sheet() as { title: string } | undefined)?.title;
const A2 = '이 약속은\n볼 수 없어요';

const dev = (on: boolean) => {
  (globalThis as { __DEV__?: boolean }).__DEV__ = on;
};

/** 그리는 중에 다른 화면 상태를 바꾸면 React 가 console.error 로 알린다 */
const errors: string[] = [];
const savedError = console.error;

test.beforeEach(() => {
  errors.length = 0;
  console.error = (...args: unknown[]) => errors.push(String(args[0]));
  dev(true);
});
test.afterEach(async () => {
  await closeScreens();
  setClosedScenario('normal');
  console.error = savedError;
  dev(false);
});

test('정상 F9e 를 본 뒤 30초 안에 ?devState=a2 로 가면 앞 화면을 그리지 않고 바로 a2', async () => {
  const client = newClient();
  setSearchParams({ id: '1301' });
  const normal = await openScreen(DONE, {}, client);
  assert.ok(await normal.until(() => normal.has('완납 확인서')));
  await normal.close();

  setSearchParams({ id: '1301', devState: 'a2' });
  const screen = await openScreen(DONE, {}, client);
  assert.equal(screen.has('완납 확인서'), false);
  assert.ok(
    await screen.until(() => {
      assert.equal(screen.has('완납 확인서'), false);
      return sheetTitle(screen) === A2;
    }),
  );
  assert.deepEqual(errors, []);
});

test('같은 화면에서 devState 값만 바뀌어도 새 상황으로 처음부터 읽고, 지우면 정본으로 돌아온다', async () => {
  const client = newClient();
  setSearchParams({ id: '1301' });
  const screen = await openScreen(DONE, {}, client);
  assert.ok(await screen.until(() => screen.has('완납 확인서')));
  await screen.run(() => setSearchParams({ id: '1301', devState: 'a2' }));
  assert.equal(screen.has('완납 확인서'), false);
  assert.ok(await screen.until(() => sheetTitle(screen) === A2));
  await screen.run(() => setSearchParams({ id: '1301' }));
  assert.ok(await screen.until(() => screen.has('완납 확인서')));
  assert.equal(sheetTitle(screen), undefined);
  assert.deepEqual(errors, []);
});

test('상황이 그대로면 캐시를 비우지 않아 다시 들어와도 바로 그려지고, 다른 화면에 갔다 와도 처음부터 그리지 않는다', async () => {
  const client = newClient();
  setSearchParams({ id: '1301' });
  const first = await openScreen(DONE, {}, client);
  assert.ok(await first.until(() => first.has('완납 확인서')));
  await first.close();
  const again = await openScreen(DONE, {}, client);
  assert.ok(again.has('완납 확인서'), '캐시로 바로 그린다');
  await again.run(() => setFocused(false));
  await again.run(() => setFocused(true));
  assert.ok(again.has('완납 확인서'));
  assert.deepEqual(errors, []);
});

test('다른 상황의 화면에 갔다 돌아오면 그 주소의 상황으로 다시 읽는다', async () => {
  const client = newClient();
  setSearchParams({ id: '1301', devState: 'a2' });
  const screen = await openScreen(DONE, {}, client);
  assert.ok(await screen.until(() => sheetTitle(screen) === A2));
  await screen.run(() => setFocused(false));
  // 위에 열린 화면이 정본을 골랐다
  setClosedScenario('normal');
  await screen.run(() => setFocused(true));
  assert.equal(closedScenario(), 'notParty');
  assert.ok(await screen.until(() => sheetTitle(screen) === A2));
});

test('끝난 약속 목록도 상황이 바뀌면 앞 목록을 그리지 않는다. 홈과 다른 약속의 캐시는 그대로', async () => {
  const client = newClient();
  client.setQueryData(contractKeys.detail(42), { contractId: 42 });
  client.setQueryData(['contracts', 'list', 'ACTIVE'], { pages: [] });
  setSearchParams({});
  const list = await openScreen(CLOSED, {}, client);
  assert.ok(await list.until(() => list.has('30만원')));
  await list.run(() => setSearchParams({ devState: 'b3' }));
  assert.equal(list.has('30만원'), false);
  await list.wait(700);
  assert.equal(list.has('30만원'), false);
  assert.ok(client.getQueryData(contractKeys.detail(42)));
  assert.ok(client.getQueryData(['contracts', 'list', 'ACTIVE']));
  assert.deepEqual(errors, []);
});

test('내 정보가 읽어 둔 목록으로 먼저 그린 끝난 약속 목록도, 상황이 바뀌면 앞 목록이 되살아나지 않는다', async () => {
  const client = newClient();
  const me = await openScreen({ path: 'features/me/F10aMe', name: 'F10aMe' }, {}, client);
  assert.ok(await me.until(() => me.has('5건')));
  setSearchParams({});
  const list = await openScreen(CLOSED, {}, client);
  assert.ok(list.has('30만원'), '읽어 둔 목록으로 바로');
  await list.run(() => setSearchParams({ devState: 'b3' }));
  assert.equal(list.has('30만원'), false);
  await list.wait(100);
  assert.equal(list.has('30만원'), false);
  assert.ok(await list.until(() => list.has('아직 끝난 약속이 없어요')));
  assert.deepEqual(errors, []);
});

test('실제 빌드(__DEV__ 아님)에서는 devState 를 무시하고 첫 그리기부터 화면을 그리며 상황과 캐시를 바꾸지 않는다', async () => {
  dev(false);
  assert.equal(setClosedDevState('F9e', 'a2'), false);
  assert.equal(closedScenario(), 'normal');
  const client = newClient();
  setSearchParams({ id: '1301', devState: 'a2' });
  const screen = await openScreen(DONE, {}, client);
  assert.ok(await screen.until(() => screen.has('완납 확인서')));
  assert.equal(sheetTitle(screen), undefined);
  assert.equal(closedScenario(), 'normal');
});

test('비우는 캐시는 끝난 약속 목업에서 읽은 것만', () => {
  const yes = [
    ['contracts', 'detail', 1301],
    ['contracts', 'installments', 1304],
    ['contracts', 'list', 'CLOSED', 'x'],
    ['documents', 'contract', 1301],
    ['documents', 'signed', 1301, 2],
    ['documents', 'payoff', 13105],
    ['documents', 'certificate', 13106],
  ];
  const no = [['contracts', 'detail', 42], ['contracts', 'list', 'ACTIVE'], ['documents', 'contract', 1050], ['documents', 'detail', 9001], ['me'], ['banks']];
  for (const key of yes) assert.equal(isClosedMockKey(key), true, key.join(' '));
  for (const key of no) assert.equal(isClosedMockKey(key), false, key.join(' '));
});
