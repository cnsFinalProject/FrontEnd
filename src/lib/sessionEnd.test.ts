import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import { levelsAboveInvite, stackedLevels } from '../features/auth/hooks/stackedLevels.ts';
import { clearTokens, configureSessionStorage, createMemoryStorage, getAccessToken, hasSession, saveTokens, sessionGeneration, type SessionStorage } from './session.ts';
import { hostSessionEnd, isReturningToLogin, type LoginHref, reportSessionEnd, reportSignupIncomplete, returnToLogin, screenChanged, screenHandlesSessionEnd, subscribeReturningToLogin, whileUserEnds } from './sessionEnd.ts';

const mine = { accessToken: 'mine', refreshToken: 'mine-r', accessTokenExpiresAt: '2027-01-01T00:00:00+09:00', refreshTokenExpiresAt: '2027-01-02T00:00:00+09:00' };
const other = { ...mine, accessToken: 'other', refreshToken: 'other-r' };
const REPLACED: LoginHref = { pathname: '/(auth)/login', params: { reason: 'replaced' } };
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 5));

let storage: SessionStorage;
let segments: string[];
let went: (LoginHref | '가입 단계')[];
let unhost: () => void;

beforeEach(async () => {
  storage = createMemoryStorage();
  configureSessionStorage(storage);
  segments = ['(tabs)', 'home'];
  went = [];
  unhost = hostSessionEnd({ segments: () => segments, goToLogin: (href) => void went.push(href), goToSignup: () => void went.push('가입 단계') });
  await saveTokens(mine, 'ACTIVE');
});
afterEach(() => unhost());

const report = (replaced = false, generation = sessionGeneration()) => reportSessionEnd({ generation, replaced });

test('401 을 스스로 안내하는 화면: 로그인, 가입 묶음과 받은 초대 열기만. 로그인한 채 쓰는 F1j 는 아니다', () => {
  for (const screen of ['login', 'login-id', 'signup', 'account', 'pin', 'find', 'new-password', 'terms']) assert.equal(screenHandlesSessionEnd(['(auth)', screen]), true, screen);
  assert.equal(screenHandlesSessionEnd(['(auth)', 'reset-pin']), false);
  assert.equal(screenHandlesSessionEnd(['connect', 'open', '[id]']), true);
  for (const place of [[], ['(tabs)', 'home'], ['(tabs)', 'me', 'account'], ['connect', 'scan'], ['contract', '[id]', 'repay']]) assert.equal(screenHandlesSessionEnd(place), false, place.join('/'));
});

test('여러 번 알려도 한 번만: 토큰을 지운 뒤 로그인으로. 다른 기기면 a2 주소', async () => {
  let tokenWhenLeaving: string | null = 'none';
  unhost();
  unhost = hostSessionEnd({
    segments: () => segments,
    goToLogin: (href) => {
      went.push(href);
      void getAccessToken().then((token) => (tokenWhenLeaving = token));
    },
    goToSignup: () => assert.fail(),
  });
  const sentIn = sessionGeneration();
  for (let i = 0; i < 3; i += 1) report(true, sentIn);
  await settle();
  report(true, sentIn);
  await settle();
  assert.deepEqual(went, [REPLACED]);
  assert.equal(tokenWhenLeaving, null);
  // 다시 로그인한 뒤 또 끝나면 그때도 한다
  await saveTokens(mine, 'ACTIVE');
  report();
  await settle();
  assert.deepEqual(went, [REPLACED, '/(auth)/login']);
});

test('앞 세션의 늦은 401 은 지금 로그인한 계정을 건드리지 않는다', async () => {
  const before = sessionGeneration();
  await saveTokens(other, 'ACTIVE');
  report(true, before);
  await settle();
  assert.equal(await getAccessToken(), 'other');
  assert.deepEqual(went, []);
});

test('알린 뒤 처리하기 전에 화면이 스스로 토큰을 지웠으면(F10b) 화면을 또 옮기지 않는다', async () => {
  report();
  await clearTokens();
  await settle();
  assert.deepEqual(went, []);
});

test('스스로 안내하는 화면에서는 토큰도 화면도 그대로. 나온 뒤 다음 401 에서 처리한다', async () => {
  segments = ['connect', 'open', '[id]'];
  report();
  await settle();
  assert.equal(await hasSession(), true);
  assert.deepEqual(went, []);
  segments = ['(tabs)', 'home'];
  report();
  await settle();
  assert.deepEqual(went, ['/(auth)/login']);
});

test('기기 저장소에서 토큰을 못 지워도 로그인으로는 보내고, 되풀이하지 않는다', async () => {
  storage.remove = () => Promise.reject(new Error('locked'));
  report();
  await settle();
  report();
  await settle();
  assert.deepEqual(went, ['/(auth)/login']);
});

test('로그아웃처럼 스스로 끝내는 동안의 401 은 적어만 두고, 되면 버린다', async () => {
  await whileUserEnds(async () => report(true));
  await settle();
  assert.deepEqual(went, [], '토큰은 부른 쪽이 지운다');
  assert.equal(await hasSession(), true);
});

test('스스로 끝내는 요청이 실패하면 그동안의 401 을 그때 처리하고, 실패는 그대로 던진다', async () => {
  await assert.rejects(
    whileUserEnds(async () => {
      report(true);
      await settle();
      assert.deepEqual(went, []);
      throw new Error('실패');
    }),
    { message: '실패' },
  );
  await settle();
  assert.deepEqual(went, [REPLACED]);
});

test('401 을 알린 직후 스스로 끝내는 일을 시작해도 그 일이 끝날 때까지 미룬다. 되면 버리고, 실패하면 그때 처리한다', async () => {
  report(true);
  await whileUserEnds(settle);
  await settle();
  assert.deepEqual(went, []);
  assert.equal(await getAccessToken(), 'mine', '토큰은 부른 쪽이 지운다');

  report(true);
  const failed = async () => {
    await settle();
    throw new Error('실패');
  };
  await assert.rejects(whileUserEnds(failed), { message: '실패' });
  await settle();
  assert.deepEqual(went, [REPLACED]);
  assert.equal(await hasSession(), false);
});

test('로그인으로 돌아가는 중 표시: 보낼 때 켜지고 새로 로그인하면 꺼진다', async () => {
  const seen: boolean[] = [];
  const off = subscribeReturningToLogin(() => seen.push(isReturningToLogin()));
  report();
  await settle();
  assert.equal(isReturningToLogin(), true);
  await saveTokens(mine, 'ACTIVE');
  assert.equal(isReturningToLogin(), false);
  off();
  assert.deepEqual(seen, [true, false]);
});

test('쌓인 스택 수: 약속 상세 위에 연 내 정보 안의 알림 설정은 두 겹, 탭만 열려 있으면 0', () => {
  const me = (index: number) => ({ type: 'stack', index, routes: [{}, {}] });
  const tabs = (index: number) => ({ type: 'tab', index: 2, routes: [{}, {}, { state: me(index) }] });
  assert.equal(stackedLevels(undefined), 0);
  assert.equal(stackedLevels({ type: 'stack', index: 0, routes: [{ state: tabs(0) }] }), 0);
  assert.equal(stackedLevels({ type: 'stack', index: 0, routes: [{ state: tabs(1) }] }), 1);
  assert.equal(stackedLevels({ type: 'stack', index: 2, routes: [{}, {}, { state: tabs(1) }] }), 2);
  // F1j: F10g(내 정보 안) 위, 약속 갚기(F1i) 위. (auth) 묶음 안에는 F1j 하나뿐이라 뿌리 한 겹
  const auth = { type: 'stack', index: 0, routes: [{}] };
  assert.equal(stackedLevels({ type: 'stack', index: 1, routes: [{ state: tabs(1) }, { state: auth }] }), 1);
  assert.equal(stackedLevels({ type: 'stack', index: 3, routes: [{ state: tabs(0) }, {}, {}, { state: auth }] }), 1);
});

/** 뿌리 스택: 아래에 깔린 화면(below) 위에 연 로그인 묶음. inAuth 는 묶음 안에 쌓인 화면 */
const authOver = (below: readonly string[], inAuth: readonly string[]) => ({
  routes: [{ name: '__root', state: { type: 'stack', index: below.length, routes: [...below.map((name) => ({ name })), { name: '(auth)', state: { type: 'stack', index: inAuth.length - 1, routes: inAuth.map((name) => ({ name })) } }] } }],
});
const INVITE = 'connect/open/[contractId]';

for (const [name, below, inAuth, levels] of [
  ['비밀번호 재설정 뒤 F1a 위에서 연 F1g: 아래 F1a 까지 걷는다', ['(auth)'], ['login-id'], 1],
  ['F1a 를 보다가 연 회원 화면을 로그인 문이 F1a 로 바꿈: 아래 F1a 까지 걷는다', ['(auth)'], ['login'], 1],
  ['없는 주소만 아래: 모두 걷는다', ['+not-found'], ['login', 'login-id'], 2],
  ['받은 초대만 아래: 초대는 남기고 묶음 안만', [INVITE], ['login', 'login-id'], 1],
  ['F1a 와 받은 초대가 아래: 초대를 남긴다', ['(auth)', INVITE], ['find', 'new-password'], 1],
  ['회원 화면과 받은 초대가 아래: 모두 걷는다', ['(tabs)', INVITE], ['login', 'login-id'], 2],
  ['아래에 아무것도 없음: 묶음 안만', [], ['login', 'login-id'], 1],
  ['로그인 화면 하나뿐: 걷을 것이 없다', [], ['login'], 0],
] as const) {
  test(`로그인 묶음을 떠날 때 걷을 겹 수: ${name}`, () => assert.equal(levelsAboveInvite(authOver(below, inAuth)), levels));
}

test('로그인 묶음을 떠날 때 걷을 겹 수: 이동 상태를 아직 모르면 0', () => assert.equal(levelsAboveInvite(undefined), 0));

test('가입을 덜 마친 계정: 로그인이 끝났거나 사용자가 끝내는 중이면 가입 단계로 보내지 않는다', async () => {
  // 로그아웃이 도는 중
  await whileUserEnds(async () => reportSignupIncomplete(sessionGeneration()));
  assert.deepEqual(went, []);
  // 같은 세션이 끝난 것을 먼저 알았으면 로그인으로만
  const sentIn = sessionGeneration();
  report();
  reportSignupIncomplete(sentIn);
  await settle();
  reportSignupIncomplete(sentIn);
  assert.deepEqual(went, ['/(auth)/login']);
});

test('가입을 덜 마친 계정: 가는 동안만 뒤로 막던 화면을 비키게 하고, 가입 화면에 닿으면 푼다', () => {
  reportSignupIncomplete(sessionGeneration());
  assert.equal(isReturningToLogin(), true);
  screenChanged(['contract', '[id]']);
  assert.equal(isReturningToLogin(), true);
  screenChanged(['(auth)', 'account']);
  assert.equal(isReturningToLogin(), false);
  assert.deepEqual(went, ['가입 단계']);
});

test('화면이 스스로 토큰을 지운 뒤 로그인으로: 뒤로 막던 화면도 비켜 주고, 로그인하면 풀린다', async () => {
  await clearTokens();
  returnToLogin();
  returnToLogin({ replaced: true });
  assert.deepEqual(went, ['/(auth)/login', REPLACED]);
  assert.equal(isReturningToLogin(), true);
  await saveTokens(mine, 'ACTIVE');
  assert.equal(isReturningToLogin(), false);
  // 로그인하지 않아도 로그인 화면에 닿으면 풀린다(이어서 여는 비밀번호 재설정이 보내는 중 뒤로를 막게)
  returnToLogin();
  screenChanged(['(tabs)', 'me']);
  assert.equal(isReturningToLogin(), true);
  screenChanged(['(auth)', 'login']);
  assert.equal(isReturningToLogin(), false);
});
