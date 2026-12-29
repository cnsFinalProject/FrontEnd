// 로그인 문이 막은 화면을 기억했다가 한 번 돌려주기. 문, 로그인과 이어진 흐름은 parts/entryFlow.test.ts 가 본다.

import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { clearTokens, configureSessionStorage, createMemoryStorage, saveTokens } from '../../../lib/session.ts';
import { noteScreen, rememberBlocked, RETURN_TTL_MS, returnPathOf, takeReturn } from './returnPath.ts';

const pair = { accessToken: 'a', accessTokenExpiresAt: '2027-02-19T10:15:00+09:00', refreshToken: 'r', refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00' };
const login = () => saveTokens(pair, 'ACTIVE');
const at = (path: string) => path.split('/').filter(Boolean);
const block = () => rememberBlocked(at('contract/[id]'), { id: '42' });
const DETAIL = { pathname: '/contract/[id]', params: { id: '42' } };

beforeEach(() => {
  configureSessionStorage(createMemoryStorage());
  takeReturn();
});

test('회원 화면만 받는다. 로그인 없이 여는 화면, 홈, 주소 값만 보이는 F2e 는 받지 않는다', () => {
  assert.deepEqual(returnPathOf(at('(tabs)/inbox'), {}), { pathname: '/(tabs)/inbox', params: {} });
  assert.deepEqual(returnPathOf(at('contract/[id]/receipt/[no]'), { id: '42', no: '2-1' }), { pathname: '/contract/[id]/receipt/[no]', params: { id: '42', no: '2-1' } });
  for (const path of ['', '+not-found', '(auth)/login', '(auth)/reset-pin', 'connect/open/[contractId]', 'dev/ui', '(tabs)/home', 'connect/failed']) {
    assert.equal(returnPathOf(at(path), { contractId: '5001', reason: 'CONNECT_REJECTED' }), null, path);
  }
});

test('화면이 서버 상태로 고르는 데 필요한 값만 남긴다. 본인인증 결과, 들어온 곳, 목업 상황은 버린다', () => {
  const extra = { transactionType: 'IDENTITY_VERIFICATION', identityVerificationId: 'test-1', code: 'X', from: 'inbox', devState: 'a3', section: 'memory', noAccount: '1' };
  for (const path of ['contract/[id]', 'contract/[id]/sign', 'contract/[id]/fund', 'contract/[id]/repay', 'contract/[id]/negotiate']) {
    assert.deepEqual(returnPathOf(at(path), { id: '42', ...extra }), { pathname: `/${path}`, params: { id: '42' } });
  }
  assert.deepEqual(returnPathOf(at('contract/[id]/change/review'), { id: '42', requestId: '7', ...extra })?.params, { id: '42', requestId: '7' });
  assert.deepEqual(returnPathOf(at('(tabs)/me/notifications'), { contractId: '42' })?.params, {}, '뒤로가 약속 상세가 아니라 내 정보');
});

test('이상한 값이 든 주소는 받지 않고, 덧붙은 값만 이상하면 그 값만 버린다', () => {
  for (const id of [undefined, '', '../home', '42?x=1', 'https://example.com', ['42', '43']]) assert.equal(returnPathOf(at('contract/[id]'), { id }), null, String(id));
  assert.deepEqual(returnPathOf(at('contract/[id]/change/review'), { id: '42', requestId: '7/8' })?.params, { id: '42' });
});

test('바로 다음 로그인에 한 번만 준다', async () => {
  block();
  await login();
  assert.deepEqual(takeReturn(), DETAIL);
  assert.equal(takeReturn(), null);
});

test('막힌 지 10분이 되면 버린다. 기기 시계가 막힌 때보다 이전으로 돌아가도 버린다', async () => {
  const now = 1_800_000_000_000;
  assert.equal(RETURN_TTL_MS, 600_000);
  for (const [elapsed, expected] of [[0, DETAIL], [RETURN_TTL_MS - 1, DETAIL], [RETURN_TTL_MS, null], [RETURN_TTL_MS + 1, null], [-1, null]] as const) {
    rememberBlocked(at('contract/[id]'), { id: '42' }, now);
    await login();
    assert.deepEqual(takeReturn(now + elapsed), expected, String(elapsed));
    assert.equal(takeReturn(now), null, '버린 것도 다시 나오지 않는다');
  }
});

test('10분은 마지막에 막힌 때부터 센다', async () => {
  const now = 1_800_000_000_000;
  rememberBlocked(at('(tabs)/inbox'), {}, now);
  rememberBlocked(at('contract/[id]'), { id: '42' }, now + RETURN_TTL_MS);
  await login();
  assert.deepEqual(takeReturn(now + RETURN_TTL_MS + 1), DETAIL);
});

test('마지막에 막힌 것만. 돌아갈 수 없는 화면이 막히면 앞의 것도 버린다', async () => {
  rememberBlocked(at('(tabs)/inbox'), {});
  block();
  await login();
  assert.deepEqual(takeReturn(), DETAIL);
  block();
  rememberBlocked(at('(auth)/reset-pin'), {});
  await login();
  assert.equal(takeReturn(), null);
});

test('그사이 세션이 다르게 바뀌었으면(가입, 초대에서 로그인, 로그아웃) 버린다', async () => {
  block();
  await saveTokens(pair, 'PENDING');
  await saveTokens(pair, 'ACTIVE');
  assert.equal(takeReturn(), null, '가입하고 마침');
  block();
  await login();
  await clearTokens();
  await login();
  assert.equal(takeReturn(), null, '다른 데서 로그인하고 로그아웃한 뒤의 로그인');
});

test('로그인하러 가는 길을 벗어나면 버린다. F1a, F1g, F1h 와 회원 화면에서는 남는다', async () => {
  for (const path of ['(auth)/signup', '(auth)/new-password', 'connect/open/[contractId]']) {
    block();
    noteScreen(at(path));
    await login();
    assert.equal(takeReturn(), null, path);
  }
  block();
  for (const path of ['contract/[id]', '(auth)/login', '(auth)/find', '(auth)/login-id']) noteScreen(at(path));
  await login();
  assert.deepEqual(takeReturn(), DETAIL);
});
