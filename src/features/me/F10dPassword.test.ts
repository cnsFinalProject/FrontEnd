// F10d: 서버가 새 비밀번호를 지금 것과 같다고 거절했을 때(API-USR-21 PASSWORD_SAME_AS_BEFORE) 실제 화면과 목업으로 본다. 주인 탁유진(38번)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as AuthMock from '../../api/mock/fixtures/auth.ts';
import type * as ToastStore from '../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from '../connect/shared/testing/renderScreen.ts';

const auth = real<typeof AuthMock>('api/mock/fixtures/auth') as { mockChangePassword: typeof AuthMock.mockChangePassword; MOCK_LOGIN: typeof AuthMock.MOCK_LOGIN; resetAuthMock: () => void };
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => Error }>('api/client');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const change = auth.mockChangePassword;

type FieldProps = { value: string; error?: string; onChangeText: (value: string) => void; inputProps: { accessibilityLabel: string } };

test.afterEach(async () => {
  auth.mockChangePassword = change;
  await closeScreens();
  auth.resetAuthMock();
  useToastStore.setState(useToastStore.getInitialState());
});

test('F10d: 서버가 지금 비밀번호와 같다고 거절하면 보내기 전에 막을 때와 같은 글을 새 비밀번호 칸 아래에 보이고, 고치면 지운다', async () => {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false } } });
  const screen = await openScreen({ path: 'features/me/F10dPassword', name: 'F10dPassword' }, {}, client);
  const field = (name: string) => (screen.parts('Field') as FieldProps[]).find((part) => part.inputProps.accessibilityLabel === name) as FieldProps;
  const type = (name: string, value: string) => screen.run(() => field(name).onChangeText(value));

  await type('지금 비밀번호', auth.MOCK_LOGIN.password);
  await screen.press('확인하기');
  assert.ok(await screen.until(() => screen.button('확인하기') === undefined), '지금 비밀번호 확인됨');

  // 앱이 보내기 전에 막는 글
  await type('새 비밀번호', auth.MOCK_LOGIN.password);
  const before = field('새 비밀번호').error;
  assert.equal(before, '지금 비밀번호와 같아요');
  assert.equal(screen.canPress('비밀번호 바꾸기'), false);

  // 앱은 통과했는데 서버가 거절
  await type('새 비밀번호', 'newpass1!');
  await type('한 번 더', 'newpass1!');
  auth.mockChangePassword = () => {
    throw apiError('PASSWORD_SAME_AS_BEFORE', '서버 글', 422);
  };
  assert.equal(field('새 비밀번호').error, undefined);
  await screen.press('비밀번호 바꾸기');
  assert.ok(await screen.until(() => field('새 비밀번호').error !== undefined || useToastStore.getState().current != null));
  assert.equal(field('새 비밀번호').error, before);
  assert.equal(field('한 번 더').error, undefined);
  assert.equal(useToastStore.getState().current, null, '토스트는 띄우지 않는다');
  assert.equal(screen.canPress('비밀번호 바꾸기'), true, '확인한 것은 남아 고쳐서 바로 다시 보낼 수 있다');

  await type('새 비밀번호', 'newpass2!');
  assert.equal(field('새 비밀번호').error, undefined);
});
