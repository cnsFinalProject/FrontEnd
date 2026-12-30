// F1b 가입 중 가입 요청 토큰(30분)이 만료됐을 때(4.1.4), 가입 요청이 끝난 알림창을 닫을 때(4.2.2)를
// 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import type * as SignupMock from '../../../api/mock/fixtures/signup.ts';
import type * as TestIdentity from '../../../lib/testIdentity.ts';
import type * as Toast from '../../../ui/toast.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real } from '../../connect/shared/testing/renderScreen.ts';

const mock = real<{ -readonly [K in keyof typeof SignupMock]: (typeof SignupMock)[K] }>('api/mock/fixtures/signup');
const { closeTestIdentityWindow, getTestIdentityOpenId, registerTestIdentityHost } = real<typeof TestIdentity>('lib/testIdentity');
const { useToastStore } = real<typeof Toast>('ui/toast');
const { forgetSignup } = real<{ forgetSignup: () => void }>('features/auth/F1bSignup/signupMemory');

const { mockAgreeTerms, mockSubmitIdentity } = mock;
const EXPIRED_TOAST = '가입 시간이 지났어요, 처음부터 다시 해 주세요';
const LOST_TOAST = '가입 정보를 확인하지 못했어요, 로그인해서 이어 주세요';
const TO_LOGIN = { how: 'replace', to: '/(auth)/login-id' };

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Sheet = { title: string; primary: { label: string; onPress: () => void }; onClose: () => void };
const toastText = () => useToastStore.getState().current?.message;
const fail = (code: string, status: number) => () => {
  throw { code, message: '로그인이 만료됐어요. 다시 로그인해 주세요.', status };
};
const expired = fail('TOKEN_EXPIRED', 401);

let unhost: () => void;
beforeEach(() => {
  mock.resetSignupMock();
  forgetSignup();
  useToastStore.setState({ current: null });
  unhost = registerTestIdentityHost();
});
afterEach(async () => {
  await closeScreens();
  unhost();
  Object.assign(mock, { mockAgreeTerms, mockSubmitIdentity });
});

/** s1 을 채우고 s2 에서 모두 동의한 데까지. resumed 면 앞 가입 요청을 이어 아이디 확인 창이 없다 */
async function openTerms(resumed = false, platform: 'ios' | 'android' = 'ios'): Promise<Screen> {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false } } });
  const screen = await openScreen({ path: 'features/auth/F1bSignup/F1bSignup', name: 'F1bSignup' }, {}, client, platform);
  const fields = () => screen.parts('Field') as { onChangeText: (text: string) => void }[];
  await screen.run(() => fields()[0].onChangeText('hello123'));
  await screen.run(() => fields()[1].onChangeText('Test1234!'));
  await screen.run(() => fields()[2].onChangeText('Test1234!'));
  await agreeTerms(screen, resumed);
  return screen;
}

/** s1 「약관 동의」부터 s2 에서 모두 동의한 데까지 */
async function agreeTerms(screen: Screen, resumed = false) {
  await screen.press('약관 동의');
  if (!resumed) await pressSheet(screen, '이 아이디로 정하기');
  const all = () => screen.parts('Pressable').find((part) => part.accessibilityRole === 'checkbox' && !part.accessibilityLabel) as { onPress: () => void } | undefined;
  assert.ok(await screen.until(() => all() !== undefined), 's2');
  await screen.run(() => all()?.onPress());
  assert.ok(await screen.until(() => screen.canPress('본인인증하기')));
}

async function pressSheet(screen: Screen, label: string) {
  const sheet = () => screen.sheet() as Sheet | undefined;
  assert.ok(await screen.until(() => sheet()?.primary.label === label), label);
  await screen.run(() => sheet()?.primary.onPress());
}

/** s4 에서 테스트 인증 창을 연다 */
async function openIdentity(screen: Screen) {
  await screen.press('본인인증하기');
  assert.ok(await screen.until(() => screen.canPress('휴대폰으로 인증하기')));
  await screen.press('휴대폰으로 인증하기');
  await screen.press('본인인증 하기');
  assert.ok(getTestIdentityOpenId() > 0);
}

/** s4 에서 테스트 인증 창까지 마친다 */
async function verify(screen: Screen) {
  await openIdentity(screen);
  await screen.run(() => closeTestIdentityWindow(true));
}

/** 처음부터: 기한 지남 토스트와 s1(칸이 풀림), 다른 화면으로 가지 않음 */
async function restarted(screen: Screen) {
  assert.ok(await screen.until(() => screen.button('약관 동의') !== undefined), 's1');
  assert.equal(toastText(), EXPIRED_TOAST);
  assert.deepEqual(screen.navigations, []);
}

test('약관 동의(API-USR-04)에서 가입 요청 토큰이 만료되면 「다시 로그인」이 아니라 가입 시간 지남으로 처음부터', async () => {
  const screen = await openTerms();
  mock.mockAgreeTerms = expired;
  await screen.press('본인인증하기');
  await restarted(screen);
});

test('본인인증 확인(API-USR-05)이 처음부터 만료면 가입 시간 지남으로 처음부터', async () => {
  const screen = await openTerms();
  mock.mockSubmitIdentity = expired;
  await verify(screen);
  await restarted(screen);
});

for (const [code, status] of [
  ['RATE_LIMITED', 429],
  ['HTTP_500', 500],
] as const) {
  test(`본인인증 확인의 답을 잃은 뒤(a8) 다시 확인이 ${status} 로 실패하고, 그다음 만료여도 로그인으로 잇는다`, async () => {
    const screen = await openTerms();
    mock.mockSubmitIdentity = fail('TIMEOUT', 0);
    await verify(screen);
    assert.ok(await screen.until(() => screen.sheet() !== undefined), 'a8');
    mock.mockSubmitIdentity = fail(code, status);
    await pressSheet(screen, '다시 확인하기');
    assert.ok(await screen.until(() => screen.sheet() === undefined && screen.canPress('인증 완료')));
    assert.deepEqual(screen.navigations, []);
    mock.mockSubmitIdentity = expired;
    await screen.press('인증 완료');
    assert.ok(await screen.until(() => screen.navigations.length > 0 || screen.button('약관 동의') !== undefined));
    assert.deepEqual(screen.navigations, [TO_LOGIN]);
    assert.equal(toastText(), LOST_TOAST);
  });
}

test('결과를 모르는 채(a8) 화면을 나갔다 같은 아이디로 이어도, 만료면 로그인으로 잇는다', async () => {
  const before = await openTerms();
  mock.mockSubmitIdentity = fail('TIMEOUT', 0);
  await verify(before);
  assert.ok(await before.until(() => before.sheet() !== undefined), 'a8');
  await closeScreens();
  const screen = await openTerms(true);
  mock.mockAgreeTerms = expired;
  await screen.press('본인인증하기');
  assert.ok(await screen.until(() => screen.navigations.length > 0 || screen.button('약관 동의') !== undefined));
  assert.deepEqual(screen.navigations, [TO_LOGIN]);
  assert.equal(toastText(), LOST_TOAST);
});

test('결과를 모르던 가입 요청을 버리고 새로 시작한 요청이 만료되면 가입 시간 지남으로 처음부터', async () => {
  const screen = await openTerms();
  mock.mockSubmitIdentity = fail('TIMEOUT', 0);
  await verify(screen);
  assert.ok(await screen.until(() => screen.sheet() !== undefined), 'a8');
  // 서버가 기한 지남(410)이라고 답하면 결과를 몰랐어도 처음부터(기존 규칙)
  mock.mockSubmitIdentity = fail('SIGNUP_EXPIRED', 410);
  await pressSheet(screen, '다시 확인하기');
  await restarted(screen);
  useToastStore.setState({ current: null });
  // 앞 요청이 아이디를 잡고 있어 다른 아이디로
  await screen.run(() => (screen.parts('Field') as { onChangeText: (text: string) => void }[])[0].onChangeText('hello456'));
  await agreeTerms(screen);
  mock.mockSubmitIdentity = expired;
  await verify(screen);
  await restarted(screen);
});

test('본인인증 확인의 답을 잃은 뒤(a8) 다시 확인할 때 만료면, 앞 요청이 성공했을 수 있어 로그인으로 잇는다', async () => {
  const screen = await openTerms();
  mock.mockSubmitIdentity = fail('TIMEOUT', 0);
  await verify(screen);
  assert.ok(await screen.until(() => screen.sheet() !== undefined), 'a8');
  mock.mockSubmitIdentity = expired;
  await pressSheet(screen, '다시 확인하기');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [TO_LOGIN]);
  assert.equal(toastText(), LOST_TOAST);
});

for (const [code, status, title] of [
  ['UNDERAGE', 403, '아직 가입할 수 없어요'],
  ['DUPLICATE_IDENTITY', 409, '이미 가입한 계정이 있어요'],
] as const) {
  test(`「${title}」 창을 바깥이나 뒤로로 닫으면 끝난 가입 화면에 남지 않고 F1a 로 간다`, async () => {
    const screen = await openTerms();
    mock.mockSubmitIdentity = fail(code, status);
    await verify(screen);
    const sheet = () => screen.sheet() as Sheet | undefined;
    assert.ok(await screen.until(() => sheet()?.title === title), title);
    await screen.run(() => sheet()?.onClose());
    assert.equal(screen.sheet(), undefined);
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(auth)/login' }]);
  });
}

test('안드로이드: 본인인증 창이 떠 있을 때 뒤로 버튼은 창만 취소하고 가입 화면은 s4 그대로다', async () => {
  await openScreen({ path: 'features/auth/parts/TestIdentityWindow', name: 'TestIdentityWindow' }, {}, new query.QueryClient(), 'android');
  const screen = await openTerms(false, 'android');
  await openIdentity(screen);
  await screen.run(() => assert.equal(pressHardwareBack(), true));
  assert.equal(getTestIdentityOpenId(), 0);
  // 취소 알림창(a2)이 뜨고, 화면은 앞 단계로 가지 않는다
  assert.ok(await screen.until(() => screen.sheet() !== undefined), 'a2');
  assert.ok(screen.button('본인인증 하기'));
  assert.deepEqual(screen.navigations, []);
});
