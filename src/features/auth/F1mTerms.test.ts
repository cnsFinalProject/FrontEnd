// F1m 약관 원문과, 읽고 돌아온 F1b s2, F1c 체크를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(14번)
// 시험 도우미는 「다시 보임」을 흉내 내지 않으므로, 돌아온 화면은 훅(useTermsReading)을 감싸 다시 받게 한다(returnToScreen).
// 가입 칸에 넣는 값은 시험 값이다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { useCallback, useReducer } from 'react';

import { closeScreens, openScreen, query, real, setCanGoBack } from '../connect/shared/testing/renderScreen.ts';

type Screen = Awaited<ReturnType<typeof openScreen>>;
type CheckProps = { accessibilityLabel?: string; accessibilityRole?: string; onPress?: () => void; 'aria-checked'?: boolean; accessibilityState?: { checked?: boolean } };
type Agreed = ReadonlySet<string>;
type SetAgreed = (change: (before: Agreed) => Agreed) => void;

const F1M = { path: 'features/auth/F1mTerms', name: 'F1mTerms' };
const F1B = { path: 'features/auth/F1bSignup/F1bSignup', name: 'F1bSignup' };
const F1C = { path: 'features/auth/F1cMainAccount', name: 'F1cMainAccount' };
const reading = real<{
  clearTermsReading: () => void;
  openTermsReading: (owner: object, items: readonly { termsId: string; version: string; code: string }[]) => void;
  finishTermsReading: (codes: readonly string[]) => void;
  takeTermsRead: (owner: object) => readonly string[];
}>('features/auth/hooks/termsReading');
const { resetSignupMock } = real<{ resetSignupMock: () => void }>('api/mock/fixtures/signup');

// 화면이 다시 보이면 useFocusEffect 가 한 번 더 돈다. 도우미는 처음 한 번만 돌므로, 감싼 훅이 새 함수를 넘겨 다시 돌게 한다
const hook = real<{ useTermsReading: (items: readonly unknown[], setAgreed: SetAgreed) => unknown }>('features/auth/hooks/useTermsReading');
const original = hook.useTermsReading;
let refocus: () => void = () => undefined;
hook.useTermsReading = function useReturning(items, setAgreed) {
  const [turn, bump] = useReducer((count: number) => count + 1, 0);
  refocus = bump;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- turn 이 바뀌면 새 함수
  const again = useCallback<SetAgreed>((change) => setAgreed(change), [setAgreed, turn]);
  return original(items, again);
};

const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { retry: false } } });
const pressable = (screen: Screen, label: string) => (screen.parts('Pressable') as CheckProps[]).find((part) => part.accessibilityLabel === label);
const tap = (screen: Screen, label: string) => {
  const found = pressable(screen, label);
  assert.ok(found?.onPress, `누를 곳 「${label}」`);
  return screen.run(() => found.onPress?.());
};
const head = (screen: Screen) => (screen.parts('StepCard')[0] as { header: { index: number; total: number; title: string } }).header;
const faded = (screen: Screen, label: string) => Boolean((screen.button(label) as { faded?: boolean } | undefined)?.faded);
const checkOf = (screen: Screen) => (screen.parts('Pressable') as CheckProps[]).find((part) => part.accessibilityRole === 'checkbox');
const readIt = (screen: Screen) => screen.run(() => checkOf(screen)?.onPress?.());

/** 구역마다 「다 읽었어요」 → 버튼. 지나온 구역 번호를 준다 */
async function readAll(screen: Screen) {
  const seen: number[] = [];
  for (;;) {
    seen.push(head(screen).index);
    await readIt(screen);
    const last = screen.button('확인') !== undefined;
    await screen.press(last ? '확인' : '다음 약관 보기');
    if (last) return seen;
  }
}

/** 원문에서 읽고 돌아온 것처럼. 도우미는 새 화면을 열면 앞 화면의 기록을 지우므로 F1m 대신 F1m 이 적는 결과(finishTermsReading)만 쓴다 */
const returnToScreen = (screen: Screen) => screen.run(() => refocus());

test.afterEach(async () => {
  await closeScreens();
  reading.clearTermsReading();
  resetSignupMock();
});

test('서비스 약관부터: 하나씩 4개, 체크해야 다음, 순번은 늘 n / 4, 마지막 「확인」은 들어온 화면으로 한 번', async () => {
  const screen = await openScreen(F1M, { code: 'SERVICE' }, newClient());
  assert.deepEqual(head(screen), { index: 1, total: 4, title: '서비스 이용약관', strong: true });
  assert.equal(checkOf(screen)?.['aria-checked'], false);
  assert.ok(faded(screen, '다음 약관 보기'), '체크 전에는 흐리다');
  await screen.press('다음 약관 보기');
  assert.equal(head(screen).index, 1, '체크 전에는 넘어가지 않는다');

  await readIt(screen);
  assert.equal(checkOf(screen)?.['aria-checked'], true);
  assert.equal(faded(screen, '다음 약관 보기'), false);
  await screen.press('다음 약관 보기');
  assert.equal(head(screen).title, '개인정보 수집과 이용');
  assert.equal(checkOf(screen)?.['aria-checked'], false, '체크는 약관마다 따로');

  assert.deepEqual(await readAll(screen), [2, 3, 4]);
  assert.deepEqual(screen.navigations, [{ how: 'back' }]);
  await screen.press('확인');
  assert.equal(screen.navigations.length, 1, '두 번 눌러도 한 번만 돌아간다');
});

test('「확인」이면 읽은 구역의 약관만 돌려주고, 모르는 code 로 연 원문이나 뒤로는 아무것도 돌려주지 않는다', async () => {
  const items = ['SERVICE', 'PRIVACY', 'ESIGN'].map((code) => ({ termsId: code.toLowerCase(), version: '1', code }));
  const owner = {};
  reading.openTermsReading(owner, items);
  await readAll(await openScreen(F1M, { code: 'PRIVACY' }, newClient()));
  assert.deepEqual(reading.takeTermsRead(owner), ['privacy@1', 'esign@1']);

  await closeScreens();
  reading.openTermsReading(owner, items);
  await readAll(await openScreen(F1M, {}, newClient()));
  assert.deepEqual(reading.takeTermsRead(owner), []);

  await closeScreens();
  reading.openTermsReading(owner, items);
  const screen = await openScreen(F1M, { code: 'ESIGN' }, newClient());
  await readIt(screen);
  await screen.back();
  assert.deepEqual(reading.takeTermsRead(owner), []);
});

test('뒤로는 어느 구역에서든 들어온 화면으로, 두 번째 구역에서도 앞 구역으로 가지 않는다', async () => {
  const screen = await openScreen(F1M, { code: 'PRIVACY' }, newClient());
  await readIt(screen);
  await screen.press('다음 약관 보기');
  assert.equal(head(screen).index, 3);
  await screen.back();
  assert.deepEqual(screen.navigations, [{ how: 'back' }]);
});

test('오픈뱅킹 동의로 오면 4번만, 바로 「확인」', async () => {
  const screen = await openScreen(F1M, { code: 'OPENBANKING_WITHDRAW' }, newClient());
  assert.deepEqual(head(screen), { index: 4, total: 4, title: '오픈뱅킹 조회, 출금이체', strong: true });
  assert.deepEqual(await readAll(screen), [4]);
});

test('모르는 code 로 바로 열면 1번부터, 돌아갈 화면이 없으면 F1a', async () => {
  setCanGoBack(false);
  const screen = await openScreen(F1M, { code: 'NOPE' }, newClient());
  assert.deepEqual(await readAll(screen), [1, 2, 3, 4]);
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: '/(auth)/login' }]);
});

for (const read of [true, false]) {
  test(`F1c: 줄을 누르면 그 종류의 원문, ${read ? '4번을 읽고 오면 두 줄 모두 체크' : '뒤로만 오면 그대로'}`, async () => {
    const screen = await openScreen(F1C, {}, newClient());
    const tile = () => screen.parts('Pressable') as CheckProps[];
    const openers = () => tile().filter((part) => part.accessibilityLabel?.includes('원문'));
    const rows = () => tile().filter((part) => part.accessibilityRole === 'checkbox' && ['계좌 조회', '출금이체'].some((name) => part.accessibilityLabel?.includes(name)));
    const checked = () => rows().filter((part) => part.accessibilityState?.checked ?? part['aria-checked']).length;
    assert.ok(await screen.until(() => openers().length === 2), '동의 줄 둘');
    assert.equal(rows().length, 2);

    await screen.run(() => openers()[0].onPress?.());
    await screen.run(() => openers()[1].onPress?.());
    assert.deepEqual(screen.navigations, [{ how: 'push', to: { pathname: '/(auth)/terms', params: { code: 'OPENBANKING_INQUIRY' } } }], '두 번 눌러도 하나만');
    if (read) reading.finishTermsReading(['OPENBANKING_INQUIRY', 'OPENBANKING_WITHDRAW']);
    await returnToScreen(screen);
    assert.equal(checked(), read ? 2 : 0);
  });
}

test('F1b s2: 개인정보부터 읽고 오면 그 뒤 약관만 체크되고, 서비스 이용약관은 그대로', async () => {
  const screen = await openScreen(F1B, {}, newClient());
  const field = (label: string) => (screen.parts('Field') as { label: string; onChangeText: (text: string) => void }[]).find((part) => part.label === label);
  const labels = (screen.parts('Field') as { label: string }[]).map((part) => part.label);
  await screen.run(() => field('아이디')?.onChangeText('readtest1'));
  for (const label of labels.slice(1)) await screen.run(() => field(label)?.onChangeText('Test-pass1!'.toLowerCase()));
  await screen.press('약관 동의');
  assert.ok(await screen.until(() => screen.sheets().some((part) => part.visible)), 'a1');
  await screen.run(() => (screen.sheet() as { primary: { onPress: () => void } }).primary.onPress());
  assert.ok(await screen.until(() => pressable(screen, '개인정보 수집과 이용 원문 보기') !== undefined), `s2 약관 목록: ${(screen.parts('Pressable') as CheckProps[]).map((part) => part.accessibilityLabel).join(', ')}`);

  await tap(screen, '개인정보 수집과 이용 원문 보기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/(auth)/terms', params: { code: 'PRIVACY' } } });
  reading.finishTermsReading(['PRIVACY', 'ESIGN', 'OPENBANKING_INQUIRY', 'OPENBANKING_WITHDRAW']);
  await returnToScreen(screen);
  const on = (screen.parts('Pressable') as CheckProps[]).filter((part) => part.accessibilityRole === 'checkbox' && part.accessibilityState?.checked).map((part) => part.accessibilityLabel);
  assert.equal(on.length, 2);
  assert.ok(on.every((label) => label && !label.includes('서비스 이용약관')));
  assert.equal(screen.canPress('본인인증하기'), false, '남은 약관을 고르기 전에는 못 간다');
});
