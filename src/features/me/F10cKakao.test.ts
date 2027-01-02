// F10c 카카오 연결에서 내 정보를 못 읽었을 때를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import type * as UserApi from '../../api/user.ts';
import type * as DevState from '../../store/devState.ts';
import { closeScreens, openScreen, query, real } from '../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { userKeys } = real<typeof UserApi>('api/user');
const F10C = { path: 'features/me/F10cKakao', name: 'F10cKakao' };
const FAILED = '내 정보를 불러오지 못했어요';
const RETRY = '다시 불러오기';
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false } } });
type Screen = Awaited<ReturnType<typeof openScreen>>;
/** 카카오 노랑 버튼은 공통 Button 이 아니라 Pressable */
const canLink = (screen: Screen) => screen.parts('Pressable').some((part) => part.accessibilityLabel === '카카오 계정 연결하기');

afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
});

test('내 정보를 못 읽으면 그 자리에서 「다시 불러오기」로 다시 읽고, 읽으면 연결하기 버튼이 나온다', async () => {
  useDevState.setState({ networkError: true });
  const client = newClient();
  /** 실패로 끝난 읽기 횟수. 누르기 전 화면과 또 실패한 화면이 같아서 이것으로 가른다 */
  const failures = () => client.getQueryState(userKeys.me)?.errorUpdateCount;
  const screen = await openScreen(F10C, {}, client);
  assert.ok(await screen.until(() => screen.has(FAILED)));
  assert.equal(failures(), 1);
  assert.equal(canLink(screen), false);
  // 또 실패하면 그대로 다시 누를 수 있다
  await screen.press(RETRY);
  assert.ok(await screen.until(() => failures() === 2));
  assert.ok(await screen.until(() => screen.has(FAILED) && screen.canPress(RETRY)));
  assert.equal(client.isFetching(), 0);
  useDevState.setState({ networkError: false });
  await screen.press(RETRY);
  assert.ok(await screen.until(() => canLink(screen)));
  assert.equal(screen.has(FAILED), false);
  assert.equal(screen.button(RETRY), undefined);
});

test('잘 읽히면 다시 불러오기가 없다', async () => {
  const screen = await openScreen(F10C, {}, newClient());
  assert.ok(await screen.until(() => canLink(screen)));
  assert.equal(screen.button(RETRY), undefined);
});
