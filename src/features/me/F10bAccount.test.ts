// F10b: 주계좌가 없는 회원(F4f a0 에서 옴)도 여기서 등록할 수 있는지 실제 화면과 목업으로 본다. 주인 진성민(4.4.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as UserMock from '../../api/mock/fixtures/user.ts';
import type * as ToastStore from '../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from '../connect/shared/testing/renderScreen.ts';

const users = real<typeof UserMock>('api/mock/fixtures/user') as { mockMe: typeof UserMock.mockMe; resetUserMock: () => void };
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const F10B = { path: 'features/me/F10bAccount', name: 'F10bAccount' };
const load = users.mockMe;

test.afterEach(async () => {
  users.mockMe = load;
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
    assert.ok(await screen.until(() => screen.navigations.length > 0));
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/me' }]);
    assert.equal(useToastStore.getState().current?.message, none ? '주계좌를 등록했어요' : '주계좌를 바꿨어요');
    await screen.close();
  }
});
