// 7d 변경 완료와 약속 문서를 실제 화면과 목업으로 돌려 본다(가짜 시계). 주인 진성민(4.6.4)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Client from '../../../api/client.ts';
import { real, setFocused } from '../../connect/shared/testing/renderScreen.ts';
import type { Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { ANSWER_ID, changeMock, failHistory, hidesWhenDenied, leave, openChange, reopen, REQUEST_ID, rereadAll, resetChangeTests, SEND_ID, story, title, toasts, until } from './testing/changeScreen.ts';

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

const openNew = (screen: Screen) => (screen.parts('Pressable') as { accessibilityLabel?: string; disabled?: boolean; onPress: () => void }[]).find(({ accessibilityLabel }) => accessibilityLabel === '새 차용증 보기');

/** 일정 목록에 붙은 표시 */
const badges = (screen: Screen) => (screen.parts('InstallmentList')[0] as { items: { badge?: { label: string } }[] }).items.flatMap(({ badge }) => (badge ? [badge.label] : []));

test('빌린 사람: 새로 읽은 회차로 다음 갚을 날을 말하고, 약속 문서에서 지금 판과 대체된 판을 모두 연다', async () => {
  const screen = await openChange('7d', changed);
  await until(screen, () => row(screen, '다음 갚을 날 2월 28일') !== undefined);
  assert.equal(row(screen, '다음 갚을 날')?.sub, '2-1회차 7만 2천 원, 17일 남았어요');
  assert.ok(screen.has('2월 11일 09:20 두 분 모두 서명했어요'));
  assert.ok(screen.has('변경 횟수 1번을 썼어요. 2번 남음'));
  assert.equal(screen.parts('SumRow').length, 1);
  await toPapers(screen);
  for (const text of ['이하린, 2월 10일 20:14', '박도윤, 2월 11일 09:12', '박도윤 09:15, 이하린 09:20', '지금 약속', '대체됨']) assert.ok(screen.has(text), text);
  // 이전 차용증은 PDF 뷰어로, 지금 판은 새 차용증 보기(7n)로
  assert.equal(pdfs(screen).length, 1);
  await screen.run(() => pdfs(screen)[0].onPress());
  // 다녀오면 다시 열 수 있다
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  await screen.run(() => openNew(screen)?.onPress());
  const to = (params: object) => ({ how: 'push', to: { pathname: '/contract/[id]/sign/document', params: { id: String(SEND_ID), ...params } } });
  assert.deepEqual(screen.navigations, [to({ pdf: '1' }), to({})]);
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

test('PDF 를 만드는 중이어도 새 차용증 보기는 열리고 일정은 바뀌었다고 한다. 다 되면 토스트로 한 번 알린다', async () => {
  const messages = toasts();
  const screen = await openChange('7d-making', changed);
  await toPapers(screen);
  assert.ok(screen.has('PDF를 만드는 중이에요. 일정은 이미 바뀌었어요'));
  assert.ok(openNew(screen) && !openNew(screen)?.disabled);
  assert.deepEqual(pdfs(screen).map(({ disabled }) => disabled), [false]);
  assert.deepEqual(messages, []);
  await until(screen, () => messages.length > 0, 20_000);
  assert.equal(screen.has('PDF를 만드는 중이에요'), false);
  await screen.wait(5_000);
  assert.deepEqual(messages, ['새 차용증 PDF가 준비됐어요']);
});

test('받은 미루기로 바뀌면 「미뤄 줬어요」, 내가 보낸 요청을 받은 쪽 주소로 열면 보낸 쪽 완료 화면으로 보낸다', async () => {
  const offered = await openChange('7d-offer', changed);
  assert.deepEqual(badges(offered), ['미뤄 줬어요']);
  const mine = await openChange('7d', (screen) => screen.navigations.length > 0, {}, 'review');
  assert.deepEqual(mine.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/change', params: { id: String(SEND_ID), requestId: String(REQUEST_ID) } } }]);
});

type List = { installments: { label: string; status: string }[] };
/** 목업의 회차 답을 바꾼다. 상황은 시험마다 되돌아간다 */
const eachList = (change: (list: List, nth: number) => List) => {
  const before = story.changeStoryList as unknown as (id: number) => List | null;
  let nth = 0;
  Object.assign(story, {
    changeStoryList: (id: number) => {
      const list = before(id);
      return list && change(list, (nth += 1));
    },
  });
};

test('이 화면이 회차를 새로 읽지 못하면 앞 화면이 읽어 둔 회차로 다음 날을 말하지 않는다', async () => {
  eachList((list, nth) => {
    if (nth > 1) throw apiError('NETWORK_ERROR', '', 0);
    return list;
  });
  const screen = await openChange('7d', changed);
  await screen.wait(3_000);
  assert.equal(row(screen, '다음 갚을 날'), undefined);
  assert.ok(changed(screen));
});

test('상대가 보낸 요청의 번호로 보낸 쪽 주소를 열면 완료 화면이 아니다', async () => {
  const screen = await openChange('7d-offer', (one) => one.canPress('확인하러 가기'), {}, 'send');
  assert.equal(changed(screen), false);
});

test('2-1회차를 낸 뒤 다시 열면 2회차 아래에서만 냈다고 하고, 지난 남은 돈은 그리지 않는다', async () => {
  eachList((list) => ({ ...list, installments: list.installments.map((item) => (item.label === '2-1' ? { ...item, status: 'PAID' } : item)) }));
  const screen = await openChange('7d', (one) => row(one, '다음 갚을 날 3월 5일') !== undefined);
  const { items } = screen.parts('InstallmentList')[0] as { items: { name: string; paid?: string; children?: { name: string; paid?: string }[] }[] };
  assert.deepEqual(items.map(({ name, paid }) => [name, paid]), [['1회차', '냈어요'], ['2회차', undefined], ['3회차', undefined]]);
  assert.deepEqual(items[1].children?.map(({ name, paid }) => [name, paid]), [['2-1회차', '냈어요'], ['2-2회차', undefined]]);
  assert.equal(screen.parts('SumRow').length, 0);
});

test('일부를 낸 뒤 회차를 새로 읽지 못하면 바꿀 때의 합계를 남은 돈으로 말하지 않는다', async () => {
  eachList((list, nth) => {
    if (nth > 1) throw apiError('NETWORK_ERROR', '', 0);
    return { ...list, installments: list.installments.map((item) => (item.label === '2-1' ? { ...item, status: 'PAID' } : item)) };
  });
  const screen = await openChange('7d', changed);
  await screen.wait(3_000);
  assert.equal(screen.parts('SumRow').length, 0);
});

test('새 일정이 된 요청의 번호면 그 뒤에 보낸 요청이 열려 있어도 완료 화면이고, 번호가 없으면 답 기다림이다', async () => {
  await openChange('7d', changed);
  const { installments } = story.changeStoryList(SEND_ID)!;
  const newSchedule = installments.slice(1).map(({ label, dueDate, amount }) => ({ label, dueDate: label === '2-2' ? '2027-03-08' : dueDate, amount }));
  story.mockStorySend(SEND_ID as 1091, { type: 'POSTPONE', newSchedule });
  const waiting = (screen: Screen) => screen.has('도윤님 답을 기다려요');
  const done = await reopen(false, SEND_ID, REQUEST_ID);
  await until(done, () => changed(done) || waiting(done));
  assert.equal(waiting(done), false);
  const latest = await reopen(false, SEND_ID);
  await until(latest, () => waiting(latest));
});

test('다 갚은 약속에서 이력이 늦게 읽혀도 약속 상세로 보내지 않고 완료 화면을 연다', async () => {
  await openChange('7d', changed);
  const { changeStoryContract } = story;
  Object.assign(story, { changeStoryContract: (id: number) => ({ ...changeStoryContract(id)!, status: 'COMPLETED' }) });
  const recover = failHistory();
  const screen = await reopen(false, SEND_ID, REQUEST_ID);
  await screen.wait(5_000);
  assert.deepEqual(screen.navigations, []);
  recover();
  await rereadAll(screen);
  await until(screen, () => changed(screen));
  assert.deepEqual(screen.navigations, []);
});

test('마지막 서명 뒤 문서 목록을 새로 읽지 못하면 이전 차용증을 지금 약속이라고 하지 않는다', async () => {
  const documents = changeMock as unknown as Record<string, (...args: unknown[]) => unknown>;
  const { withMockChangeDocuments } = documents;
  const screen = await openChange('7h-live-applied', (one) => one.has('L-20261119-0042-2'));
  Object.assign(documents, {
    withMockChangeDocuments: () => {
      throw apiError('NETWORK_ERROR', '', 0);
    },
  });
  await until(screen, () => changed(screen), 20_000);
  await until(screen, () => row(screen, '새 차용증을 불러오지 못했어요') !== undefined);
  assert.equal(row(screen, '새 차용증 보기'), undefined);
  Object.assign(documents, { withMockChangeDocuments });
  await screen.run(() => row(screen, '새 차용증을 불러오지 못했어요')?.onPress?.());
  await toPapers(screen);
  for (const text of ['지금 약속', '대체됨']) assert.ok(screen.has(text), text);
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
