// F10h 알림 설정과 F10a 「상환 알림」 줄(parts/AlertRow)을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(14번)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../store/devState.ts';
import { closeScreens, openScreen, query, real, setSearchParams } from '../connect/shared/testing/renderScreen.ts';

type Screen = Awaited<ReturnType<typeof openScreen>>;
type ToggleProps = { value: boolean; disabled?: boolean; onValueChange: (value: boolean) => void };

const F10H = { path: 'features/me/F10hNotifications', name: 'F10hNotifications' };
const F10A = { path: 'features/me/parts/AlertRow', name: 'AlertRow' };
const { useDevState } = real<typeof DevState>('store/devState');
const { resetNoticeMock, mockAlertSettings } = real<{ resetNoticeMock: () => void; mockAlertSettings: () => { repaymentAlertEnabled: boolean } }>('api/mock/fixtures/notice');
const { useToastStore } = real<{ useToastStore: { getState: () => { current: { message: string; sub?: string } | null }; setState: (state: unknown) => void } }>('ui/toast');
const { clearTokens } = real<{ clearTokens: () => Promise<void> }>('lib/session');

let opened = 0;
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { retry: false } } });
const toggle = (screen: Screen) => screen.parts('Toggle')[0] as ToggleProps | undefined;
const labels = (screen: Screen) => (screen.parts('Pressable') as { accessibilityLabel?: string }[]).map((part) => part.accessibilityLabel);
const tap = (screen: Screen, start: string) =>
  screen.run(() => (screen.parts('Pressable') as { accessibilityLabel?: string; onPress: () => void }[]).find((part) => part.accessibilityLabel?.startsWith(start))?.onPress());
/** 누른 값과 잠금이 보일 때까지. 저장 중 표시는 다음 순간(setTimeout 0)에 온다 */
const saving = (screen: Screen, value: boolean) => screen.until(() => toggle(screen)?.value === value && toggle(screen)?.disabled === true);
const message = () => useToastStore.getState().current?.message;
const ready = (screen: Screen) => screen.until(() => toggle(screen)?.disabled === false);

test.afterEach(async () => {
  opened = 0;
  await closeScreens();
  useDevState.getState().reset();
  resetNoticeMock();
  useToastStore.setState({ current: null });
  query.onlineManager.setOnline(true);
});

test('정상: 날은 먼 날부터 「갚는 날」까지, 끄고 켜면 토스트, 두 번 눌러도 저장은 하나', async () => {
  const client = newClient();
  const screen = await openScreen(F10H, {}, client);
  assert.equal(toggle(screen)?.disabled, true, '읽는 중에는 잠근다');
  assert.equal(screen.has('이렇게 알려요'), false);
  assert.ok(await ready(screen));
  assert.equal(toggle(screen)?.value, true);
  for (const text of ['7일 전', '5일 전', '3일 전', '1일 전', '갚는 날', '늘 켜짐', '상대에게는 내 알림 설정이 보이지 않아요']) assert.ok(screen.has(text), text);

  await screen.run(() => {
    toggle(screen)?.onValueChange(false);
    toggle(screen)?.onValueChange(false);
  });
  assert.equal(client.getMutationCache().getAll().length, 1, '같은 순간 두 번 눌러도 하나');
  assert.ok(await saving(screen, false), '저장하는 동안 누른 값으로 잠근다');
  assert.ok(await screen.until(() => message() === '상환 알림을 껐어요'));
  assert.ok(await ready(screen));
  assert.equal(toggle(screen)?.value, false);
  assert.equal(mockAlertSettings().repaymentAlertEnabled, false);
  assert.ok(screen.has('이렇게 알려요'), '꺼도 카드는 흐리게 남는다');

  await screen.run(() => toggle(screen)?.onValueChange(true));
  assert.ok(await screen.until(() => message() === '상환 알림을 켰어요'));
});

test('저장 못 함: 스위치는 앞 값으로 돌아오고 토스트', async () => {
  const screen = await openScreen(F10H, {}, newClient());
  assert.ok(await ready(screen));
  useDevState.getState().toggle('alertSaveFail');
  await screen.run(() => toggle(screen)?.onValueChange(false));
  assert.ok(await saving(screen, false));
  assert.ok(await screen.until(() => message() === '상환 알림을 바꾸지 못했어요'));
  assert.equal(useToastStore.getState().current?.sub, '잠시 뒤 다시 눌러 주세요');
  assert.ok(await ready(screen));
  assert.equal(toggle(screen)?.value, true);
});

test('못 읽음: 스위치와 날 없이 「불러오지 못했어요」, 누르면 다시 읽는다', async () => {
  useDevState.getState().toggle('alertReadFail');
  const screen = await openScreen(F10H, {}, newClient());
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
  assert.equal(toggle(screen), undefined);
  assert.equal(screen.has('이렇게 알려요'), false);
  assert.ok(screen.has('늘 켜짐'), '다른 판은 그대로');
  useDevState.getState().reset();
  await tap(screen, '상환 알림, 불러오지 못했어요');
  assert.ok(await ready(screen));
  assert.ok(screen.has('이렇게 알려요'));
});

test('인터넷이 끊겨도 읽기를 시작해 멈춰 있지 않는다', async () => {
  query.onlineManager.setOnline(false);
  const screen = await openScreen(F10H, {}, newClient());
  assert.ok(await ready(screen));
});

test('알림 날이 빈 목록이면 카드와 아래 한 줄을 그리지 않는다', async () => {
  useDevState.getState().toggle('alertNoDays');
  const screen = await openScreen(F10H, {}, newClient());
  assert.ok(await ready(screen));
  assert.equal(screen.has('이렇게 알려요'), false);
  assert.equal(screen.has('갚는 날 사이가 짧으면'), false);
});

test('뒤로: 내 정보에서 왔으면 내 정보, 약속 상세에서 왔으면 그 상세', async () => {
  const fromMe = await openScreen(F10H, {}, newClient());
  await fromMe.back();
  assert.deepEqual(fromMe.navigations, [{ how: 'dismissTo', to: '/(tabs)/me' }]);
  await closeScreens();
  const fromDetail = await openScreen(F10H, { contractId: 42 }, newClient());
  await fromDetail.back();
  await fromDetail.back();
  assert.deepEqual(fromDetail.navigations, [{ how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: '42' } } }]);
});

test('주소 값 contractId: 안전한 정수만 약속 번호로 본다. 아니면 내 정보로', async () => {
  const ROUTE = { path: '../app/(tabs)/me/notifications', name: 'default' };
  const toDetail = { pathname: '/contract/[id]', params: { id: '42' } };
  const cases: [string | undefined, unknown][] = [['42', toDetail], ...[undefined, '', '0', '-1', '4x', '../me', '9007199254740993'].map((raw): [string | undefined, unknown] => [raw, '/(tabs)/me'])];
  for (const [raw, to] of cases) {
    setSearchParams({ contractId: raw });
    const screen = await openScreen(ROUTE, {}, newClient());
    await screen.back();
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to }], String(raw));
    await closeScreens();
  }
});

test('밀어서 뒤로: 약속 상세에서 왔으면 끄고(밀면 내 정보가 나옴), 내 정보에서 왔으면 켠다', async () => {
  const swipe = (screen: Screen) => screen.parts('StackScreen').map((part) => (part as { options: { gestureEnabled?: boolean } }).options.gestureEnabled);
  assert.deepEqual(swipe(await openScreen(F10H, { contractId: 42 }, newClient())), [false]);
  await closeScreens();
  assert.deepEqual(swipe(await openScreen(F10H, {}, newClient())), [true]);
});

test('F10a: 글 자리는 F10h 로, 스위치는 켜고 끄기만', async () => {
  const screen = await openScreen(F10A, { onOpen: () => (opened += 1) }, newClient());
  assert.ok(await ready(screen));
  await screen.run(() => toggle(screen)?.onValueChange(false));
  assert.equal(opened, 0, '스위치를 눌러도 화면이 넘어가지 않는다');
  assert.ok(await saving(screen, false));
  assert.ok(await ready(screen));
  assert.equal(toggle(screen)?.value, false);
  assert.equal(message(), undefined, 'F10a 는 되면 스위치만 바뀐다');
  await tap(screen, '상환 알림 설정 보기');
  assert.equal(opened, 1);
});

test('F10a 못 읽음: 줄을 누르면 넘어가지 않고 다시 읽는다', async () => {
  useDevState.getState().toggle('alertReadFail');
  const screen = await openScreen(F10A, { onOpen: () => (opened += 1) }, newClient());
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
  assert.equal(labels(screen).includes('상환 알림 설정 보기'), false);
  useDevState.getState().reset();
  await screen.run(() => (screen.parts('Pressable')[0] as { onPress: () => void }).onPress());
  assert.ok(await ready(screen));
  assert.equal(opened, 0);
});

test('저장 중에 F10a 에서 F10h 로 옮겨도 누른 값과 잠금이 같다', async () => {
  const client = newClient();
  const me = await openScreen(F10A, { onOpen: () => (opened += 1) }, client);
  assert.ok(await ready(me));
  await me.run(() => toggle(me)?.onValueChange(false));
  assert.ok(await saving(me, false));
  const next = await openScreen(F10H, {}, client);
  assert.equal(toggle(next)?.value, false);
  assert.equal(toggle(next)?.disabled, true);
  assert.ok(await ready(next));
  assert.equal(toggle(next)?.value, false);
});

test('저장하는 동안 세션이 바뀌면 늦은 결과를 알리지 않는다', async () => {
  const screen = await openScreen(F10H, {}, newClient());
  assert.ok(await ready(screen));
  await screen.run(() => toggle(screen)?.onValueChange(false));
  await screen.run(() => void clearTokens());
  await screen.wait(600);
  assert.equal(message(), undefined);
});
