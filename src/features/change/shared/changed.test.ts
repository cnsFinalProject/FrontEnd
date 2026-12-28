// 7d 변경 완료와 약속 문서를 실제 화면과 목업으로 돌려 본다(가짜 시계). 주인 진성민(4.6.4)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Client from '../../../api/client.ts';
import { real } from '../../connect/shared/testing/renderScreen.ts';
import type { Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { ANSWER_ID, changeMock, hidesWhenDenied, leave, openChange, REQUEST_ID, resetChangeTests, SEND_ID, title, toasts, until } from './testing/changeScreen.ts';

resetChangeTests();
const { apiError } = real<typeof Client>('api/client');

type Row = { title: string; sub?: string; onPress?: () => void };
const row = (screen: Screen, title: string) => (screen.parts('Row') as Row[]).find((one) => one.title.startsWith(title));
const changed = (screen: Screen) => screen.has('일정이\n바뀌었어요');
const toPapers = async (screen: Screen) => {
  await until(screen, () => row(screen, '새 차용증 보기') !== undefined);
  await screen.run(() => row(screen, '새 차용증 보기')?.onPress?.());
};
const pdfs = (screen: Screen) => (screen.parts('Pressable') as { accessibilityLabel?: string; disabled?: boolean; onPress: () => void }[]).filter(({ accessibilityLabel }) => accessibilityLabel === 'PDF 보기');

/** 일정 목록에 붙은 표시 */
const badges = (screen: Screen) => (screen.parts('InstallmentList')[0] as { items: { badge?: { label: string } }[] }).items.flatMap(({ badge }) => (badge ? [badge.label] : []));

test('빌린 사람: 새로 읽은 회차로 다음 갚을 날을 말하고, 약속 문서에서 지금 판과 대체된 판을 모두 연다', async () => {
  const screen = await openChange('7d', changed);
  await until(screen, () => row(screen, '다음 갚을 날 2월 28일') !== undefined);
  assert.equal(row(screen, '다음 갚을 날')?.sub, '2-1회차 7만 2천 원, 17일 남았어요');
  assert.ok(screen.has('2월 11일 09:20 두 분 모두 서명했어요'));
  assert.ok(screen.has('변경 횟수 1번을 썼어요. 2번 남음'));
  await toPapers(screen);
  for (const text of ['이하린, 2월 10일 20:14', '박도윤, 2월 11일 09:12', '박도윤 09:15, 이하린 09:20', '지금 약속', '대체됨']) assert.ok(screen.has(text), text);
  assert.equal(pdfs(screen).length, 2);
  await screen.run(() => pdfs(screen)[1].onPress());
  assert.deepEqual(screen.navigations, [{ how: 'push', to: { pathname: '/contract/[id]/sign/document', params: { id: String(SEND_ID), pdf: '1' } } }]);
  await screen.back();
  await until(screen, () => changed(screen));
});

test('빌려준 사람은 받을 날로 말하고, 「약속 보기」는 약속 상세로', async () => {
  const screen = await openChange('7d-lender', changed);
  await until(screen, () => row(screen, '다음 받을 날 2월 28일') !== undefined);
  assert.equal(screen.has('냈어요'), false);
  await screen.press('약속 보기');
  assert.deepEqual(screen.navigations, [leave(ANSWER_ID)]);
});

test('PDF 를 만드는 중이면 그 판만 못 열고 일정은 바뀌었다고 한다. 다 되면 토스트로 한 번 알린다', async () => {
  const messages = toasts();
  const screen = await openChange('7d-making', changed);
  await toPapers(screen);
  assert.ok(screen.has('PDF를 만드는 중이에요. 일정은 이미 바뀌었어요'));
  assert.deepEqual(pdfs(screen).map(({ disabled }) => disabled), [true, false]);
  assert.deepEqual(messages, []);
  await until(screen, () => pdfs(screen)[0].disabled === false, 20_000);
  await screen.wait(5_000);
  assert.deepEqual(messages, ['새 차용증 PDF가 준비됐어요']);
});

test('받은 미루기로 바뀌면 「미뤄 줬어요」, 내가 보낸 요청을 받은 쪽 주소로 열면 보낸 쪽 완료 화면으로 보낸다', async () => {
  const offered = await openChange('7d-offer', changed);
  assert.deepEqual(badges(offered), ['미뤄 줬어요']);
  const mine = await openChange('7d', (screen) => screen.navigations.length > 0, {}, 'review');
  assert.deepEqual(mine.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/change', params: { id: String(SEND_ID), requestId: String(REQUEST_ID) } } }]);
});

test('약속은 읽히는데 문서만 볼 수 없음이 와도 감춘다', async () => {
  const documents = changeMock as unknown as Record<string, (...args: unknown[]) => unknown>;
  const { withMockChangeDocuments } = documents;
  try {
    const screen = await openChange('7d-making', (one) => row(one, '새 차용증 보기') !== undefined);
    Object.assign(documents, {
      withMockChangeDocuments: () => {
        throw apiError('NOT_PARTY', '', 403);
      },
    });
    await until(screen, () => title(screen) === '이 약속을 볼 수 없어요');
    assert.equal(changed(screen), false);
  } finally {
    Object.assign(documents, { withMockChangeDocuments });
  }
});

test('볼 수 없음이 오면 완료 화면도 감추고, 그 뒤 통신 오류로 되살리지 않는다', async () => {
  const screen = await openChange('7d-lender', changed);
  await hidesWhenDenied(screen, () => changed(screen), true);
});
