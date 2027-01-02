// F10b: 주계좌가 없는 회원(a0 에서 옴: F2a, F2b, F2c, F4f)도 여기서 등록할 수 있는지 실제 화면과 목업으로 본다. 주인 진성민(4.4.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as UserMock from '../../api/mock/fixtures/user.ts';
import type * as ToastStore from '../../ui/toast.ts';
import { closeScreens, fakePackage, openScreen, query, real, setSearchParams } from '../connect/shared/testing/renderScreen.ts';

const users = real<typeof UserMock>('api/mock/fixtures/user') as { mockMe: typeof UserMock.mockMe; mockSetPrimaryAccount: typeof UserMock.mockSetPrimaryAccount; resetUserMock: () => void };
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => Error }>('api/client');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const F10B = { path: 'features/me/F10bAccount', name: 'F10bAccount' };
const load = users.mockMe;
const save = users.mockSetPrimaryAccount;

test.afterEach(async () => {
  users.mockMe = load;
  users.mockSetPrimaryAccount = save;
  await closeScreens();
  users.resetUserMock();
});

test('F10b: 주계좌가 없으면 「주계좌 등록하기」로 등록하고, 있으면 전과 같이 「주계좌 바꾸기」', async () => {
  for (const none of [true, false]) {
    users.resetUserMock();
    let registered = false;
    users.mockMe = (flags) => (none && !registered ? { ...load(flags), primaryAccount: null } : load(flags));
    const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
    const screen = await openScreen(F10B, {}, client);
    const label = none ? '주계좌 등록하기' : '주계좌 바꾸기';
    assert.ok(await screen.until(() => screen.canPress(label)), label);
    assert.equal(screen.has('아직 주계좌가 없어요'), none);
    await screen.press(label);
    assert.ok(await screen.until(() => screen.canPress('주계좌로 쓰기')));
    await screen.press('주계좌로 쓰기');
    const sheet = screen.sheet();
    assert.equal(sheet?.title, none ? '이 계좌를 주계좌로 등록할까요?' : '주계좌를 바꿀까요?');
    assert.equal(String(sheet?.body).includes('지금 주계좌는 더 쓰지 않아요'), !none);
    registered = true;
    await screen.run(() => (sheet?.primary as { onPress: () => void }).onPress());
    // 등록이 되어 내 정보에 새 주계좌가 들어온 뒤에도 창 글은 연 때 그대로다
    const titles = new Set<unknown>();
    assert.ok(await screen.until(() => {
      const open = screen.sheet();
      if (open) titles.add(open.title);
      return screen.navigations.length > 0;
    }));
    assert.deepEqual([...titles], [none ? '이 계좌를 주계좌로 등록할까요?' : '주계좌를 바꿀까요?']);
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/me' }]);
    assert.equal(useToastStore.getState().current?.message, none ? '주계좌를 등록했어요' : '주계좌를 바꿨어요');
    await screen.close();
  }
});

test('F10b: 처음 등록이 실패하면 「주계좌는 그대로예요」라고 하지 않는다. 바꾸기 실패 글은 전과 같다', async () => {
  const cases = [
    { code: 'NETWORK_ERROR', status: 0, first: ['주계좌를 등록하지 못했어요', '잠시 뒤 다시 해 주세요'], change: ['주계좌는 그대로예요', '지금 계좌를 다시 불러왔어요'] },
    { code: 'CONSENT_REQUIRED', status: 403, first: ['오픈뱅킹 동의를 다시 받아야 해요', '동의한 뒤 다시 등록해 주세요'], change: ['오픈뱅킹 동의를 다시 받아야 해요', '지금 주계좌는 그대로예요'] },
    { code: 'ACCOUNT_NOT_CANDIDATE', status: 422, first: ['이 계좌는 등록할 수 없어요', '목록을 다시 불러왔어요'], change: ['이 계좌로는 바꿀 수 없어요', '목록을 다시 불러왔어요'] },
    { code: 'INTERNAL_ERROR', status: 500, first: ['주계좌를 등록하지 못했어요', '잠시 뒤 다시 해 주세요'], change: ['주계좌를 바꾸지 못했어요', '지금 주계좌는 그대로예요'] },
  ];
  for (const { code, status, first, change } of cases) {
    for (const none of [true, false]) {
      users.resetUserMock();
      useToastStore.setState(useToastStore.getInitialState());
      users.mockMe = (flags) => (none ? { ...load(flags), primaryAccount: null } : load(flags));
      users.mockSetPrimaryAccount = () => {
        throw apiError(code, '', status);
      };
      const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
      const screen = await openScreen(F10B, {}, client);
      const label = none ? '주계좌 등록하기' : '주계좌 바꾸기';
      assert.ok(await screen.until(() => screen.canPress(label)));
      await screen.press(label);
      assert.ok(await screen.until(() => screen.canPress('주계좌로 쓰기')));
      await screen.press('주계좌로 쓰기');
      await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
      assert.ok(await screen.until(() => useToastStore.getState().current != null));
      const shown = useToastStore.getState().current;
      assert.deepEqual([shown?.message, shown?.sub], none ? first : change, `${code} ${none}`);
      assert.equal(screen.sheet(), undefined);
      await screen.close();
    }
  }
});

test('F10b: 처음 등록의 답도 못 받고 다시 읽기도 실패하면 「등록됐는지」 확인하게 한다', async () => {
  let broken = false;
  users.mockMe = (flags) => {
    if (broken) throw apiError('NETWORK_ERROR', '', 0);
    return { ...load(flags), primaryAccount: null };
  };
  users.mockSetPrimaryAccount = () => {
    broken = true;
    throw apiError('TIMEOUT', '', 0);
  };
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  const screen = await openScreen(F10B, {}, client);
  assert.ok(await screen.until(() => screen.canPress('주계좌 등록하기')));
  await screen.press('주계좌 등록하기');
  assert.ok(await screen.until(() => screen.canPress('주계좌로 쓰기')));
  await screen.press('주계좌로 쓰기');
  await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
  assert.ok(await screen.until(() => screen.has('주계좌가 등록됐는지 먼저 확인해 주세요')));
  assert.equal(useToastStore.getState().current?.message, '주계좌가 등록됐는지 확인하지 못했어요');
});

/** 뿌리 스택에서 본 하단 탭 묶음. 뿌리 스택을 target 으로 준 GO_BACK 만 이 묶음을 걷는다(없으면 맨 위 화면이 걷힘) */
const tabs = { under: true, sent: [] as unknown[], asked: [] as unknown[] };
fakePackage('expo-router', {
  useNavigation: (parent: unknown) => {
    tabs.asked.push(parent);
    return { canGoBack: () => tabs.under, getState: () => ({ key: 'root-stack' }), dispatch: (action: unknown) => void tabs.sent.push(action) };
  },
});

test('F10b: a0 에서 열었으면(back=1) 등록한 뒤 열었던 화면으로 돌아가고 토스트는 그대로. 아래에 화면이 없거나 내 정보에서 열었으면 내 정보로', async () => {
  const me = [{ how: 'dismissTo', to: '/(tabs)/me' }];
  for (const lost of [false, true]) {
    for (const [back, under, sent, moves] of [
      ['1', true, [{ type: 'GO_BACK', target: 'root-stack' }], []],
      ['1', false, [], me],
      [undefined, true, [], me],
    ] as const) {
      users.resetUserMock();
      useToastStore.setState(useToastStore.getInitialState());
      Object.assign(tabs, { under, sent: [], asked: [] });
      let registered = false;
      users.mockMe = (flags) => (registered ? load(flags) : { ...load(flags), primaryAccount: null });
      users.mockSetPrimaryAccount = (...args) => {
        const result = save(...args);
        registered = true;
        // 저장은 됐는데 답만 못 받은 때도 다시 읽어 알고 같은 길로 간다
        if (lost) throw apiError('TIMEOUT', '', 0);
        return result;
      };
      setSearchParams({ back });
      const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
      const screen = await openScreen({ path: '../app/(tabs)/me/account', name: 'default' }, {}, client);
      assert.ok(await screen.until(() => screen.canPress('주계좌 등록하기')));
      await screen.press('주계좌 등록하기');
      assert.ok(await screen.until(() => screen.canPress('주계좌로 쓰기')));
      await screen.press('주계좌로 쓰기');
      await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
      assert.ok(await screen.until(() => useToastStore.getState().current != null));
      assert.equal(useToastStore.getState().current?.message, '주계좌를 등록했어요');
      assert.deepEqual([tabs.sent, screen.navigations], [sent, moves], `${back} ${under} ${lost}`);
      assert.ok(tabs.asked.every((parent) => parent === '/'));
      // 돌아간 화면이 읽을 내 정보에는 이미 새 주계좌가 있다
      assert.ok(client.getQueryData<{ primaryAccount: unknown }>(['user', 'me'])?.primaryAccount);
      await screen.close();
    }
  }
});
