// 7o 회차 직접 고치기를 7a, 7f 에서 열어 실제 화면과 목업으로 돌려 본다(가짜 시계). 주인 진성민(4.6.13)
// 고친 표가 그대로 한 번만 가는지, 나갈 때 묻는지, 회차가 바뀌면 버리는지를 본다. 셈은 domain/directEdit.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CreateChangeRequest } from '../../../types/index.ts';
import type { Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { openChange, rereadAll, resetChangeTests, spy, story, tap, tapTwice, title, until } from '../shared/testing/changeScreen.ts';

resetChangeTests();

const NEXT = '확인하러 가기';
const DIRECT = '날짜와 금액 직접 고치기';
const KEEP = '고치지 않고 돌아가기';
const editing = (screen: Screen) => screen.button(DIRECT) !== undefined;
const direct = (screen: Screen) => screen.button(KEEP) !== undefined;
type Input = { value: string; accessibilityLabel: string; onChangeText: (text: string) => void };
const amount = (screen: Screen, name: string) => (screen.parts('TextInput') as Input[]).find(({ accessibilityLabel }) => accessibilityLabel.startsWith(`${name} 금액`))!;
const write = (screen: Screen, name: string, won: string) => screen.run(() => amount(screen, name).onChangeText(won));
const names = (screen: Screen) => (screen.parts('TextInput') as Input[]).map(({ accessibilityLabel }) => accessibilityLabel.split(' 금액')[0]);
type Dates = { visible: boolean; min: string; max?: string; onPick: (date: string) => void };
const press = (screen: Screen, label: string) => screen.run(() => (screen.parts('Pressable') as { accessibilityLabel?: string; onPress: () => void }[]).find(({ accessibilityLabel }) => accessibilityLabel?.startsWith(label))!.onPress());
async function pick(screen: Screen, name: string, date: string): Promise<Dates> {
  await press(screen, `${name} 날짜`);
  const sheet = screen.parts('DateSheet')[0] as Dates;
  assert.equal(sheet.visible, true);
  await screen.run(() => sheet.onPick(date));
  return sheet;
}
/** 7a 나 7f 에서 날짜 미루기를 고른 채 직접 고치기로 */
async function openDirect(scenario: Parameters<typeof openChange>[0]): Promise<Screen> {
  const screen = await openChange(scenario, editing);
  await screen.press(DIRECT);
  assert.ok(direct(screen));
  return screen;
}

test('7a 에서 고치던 안을 이어받아 여러 회차를 고치고, 확인을 거쳐 한 번만 보낸다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openDirect('7a');
  assert.deepEqual(names(screen), ['2-1회차', '2-2회차', '3회차']);
  await write(screen, '2-1회차', '40000');
  assert.equal(screen.canPress(NEXT), false);
  assert.ok(screen.has('맞춰 주세요'));
  await write(screen, '3회차', '110000');
  await pick(screen, '3회차', '2027-04-10');
  await screen.press(NEXT);
  assert.equal(sends.length, 0);
  await screen.press('다시 고치기');
  assert.equal(amount(screen, '3회차').value, '11만 원');
  await screen.press(NEXT);
  const { onPress } = screen.button('도윤님께 보내기') as { onPress: () => void };
  await screen.run(() => {
    onPress();
    onPress();
  });
  await until(screen, () => screen.has('도윤님 답을 기다려요'));
  assert.equal(sends.length, 1);
  const body = sends[0][1] as CreateChangeRequest;
  assert.equal(body.type, 'SPLIT');
  assert.deepEqual(body.newSchedule, [
    { label: '2-1', dueDate: '2027-02-28', amount: 40_000 },
    { label: '2-2', dueDate: '2027-03-07', amount: 50_000 },
    { label: '3', dueDate: '2027-04-10', amount: 110_000 },
  ]);
});

test('회차를 더하면 채울 때까지 막고, 날짜를 고르면 제자리에서 이름이 붙는다. 빼면 원래 금액으로', async () => {
  const screen = await openDirect('7a');
  await press(screen, '2-2회차 빼기');
  assert.deepEqual([names(screen), amount(screen, '2회차').value], [['2회차', '3회차'], '10만 원']);
  assert.equal(screen.has('회차 빼기'), false);
  assert.ok(screen.has('날짜나 금액을 고치면 보낼 수 있어요'));
  assert.equal(screen.canPress(NEXT), false);
  await press(screen, '회차 더하기');
  assert.ok(screen.has('새 회차의 날짜와 금액을 채워 주세요'));
  const { min, max } = await pick(screen, '새 회차', '2027-04-15');
  assert.deepEqual([min, max], ['2027-02-28', undefined]);
  assert.deepEqual(names(screen), ['2회차', '3-1회차', '3-2회차']);
  await write(screen, '3-1회차', '50000');
  await write(screen, '3-2회차', '50000');
  assert.equal(screen.canPress(NEXT), true);
  await pick(screen, '3-2회차', '2027-03-31');
  assert.equal(screen.canPress(NEXT), false);
  assert.ok(screen.has('한 날에 한 회차만'));
});

test('고친 것이 있으면 나가기 전에 묻고, 없으면 바로 7a 로', async () => {
  const screen = await openDirect('7a');
  await screen.press(KEEP);
  assert.ok(editing(screen));
  await screen.press(DIRECT);
  await write(screen, '3회차', '90000');
  await screen.press(KEEP);
  assert.equal(title(screen), '고친 일정을 버릴까요?');
  await tap(screen);
  assert.ok(direct(screen));
  assert.equal(amount(screen, '3회차').value, '90000');
  await screen.press(KEEP);
  await tap(screen, 'secondary');
  assert.ok(editing(screen));
  assert.equal(title(screen), undefined);
  // 버린 표는 다시 열어도 남지 않고, 7a 에서 고치던 안은 그대로다
  await screen.press(DIRECT);
  assert.equal(amount(screen, '3회차').value, '10만 원');
  assert.deepEqual(screen.navigations, []);
});

test('빌려준 사람(7f)도 같은 화면에서 고쳐 보낸다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openDirect('7f');
  assert.ok(screen.has('받을 일정'));
  await screen.press(NEXT);
  await screen.press('하린님께 보내기');
  await until(screen, () => screen.navigations.length > 0);
  assert.equal(sends.length, 1);
});

test('갚기 결과를 기다리는 동안 빌려준 사람은 다음으로 가지 못한다', async () => {
  const screen = await openDirect('7f-repaying');
  assert.equal(screen.canPress(NEXT), false);
});

test('지난 회차는 오늘부터 다시 고르게 한다', async () => {
  const screen = await openDirect('7a-late');
  await press(screen, '2-2회차 빼기');
  // 7a 가 첫 날짜를 오늘로 두었으므로 지금 일정에서 날짜만 바뀐 셈이다
  assert.equal(screen.canPress(NEXT), true);
  const { min, max } = await pick(screen, '2회차', '2027-03-20');
  assert.deepEqual([min, max], ['2027-03-05', '2027-03-30']);
  Object.assign(story, { changeStoryToday: () => '2027-03-21' });
  await screen.wait(61_000);
  assert.ok(screen.has('2회차 날짜가 지났어요'));
  assert.equal(screen.canPress(NEXT), false);
});

test('확인 화면에서 자정을 넘기면 화면의 시계가 가기 전에 눌러도 지난 날짜를 보내지 않는다', async () => {
  const sends = spy('mockStorySend');
  const nextDay = () => Object.assign(story, { changeStoryToday: () => '2027-03-06' });
  const direct7o = await openDirect('7a-late');
  await press(direct7o, '2-2회차 빼기');
  await direct7o.press(NEXT);
  nextDay();
  await direct7o.press('도윤님께 보내기');
  assert.ok(direct(direct7o));
  assert.ok(direct7o.has('2회차 날짜가 지났어요'));
  assert.equal(direct7o.canPress(NEXT), false);
  Object.assign(story, { changeStoryToday: () => '2027-03-05' });
  const screen = await openChange('7a-late', editing);
  await screen.press(NEXT);
  nextDay();
  await screen.press('도윤님께 보내기');
  assert.ok(editing(screen));
  assert.ok(screen.has('날짜를 다시 골라 주세요'));
  assert.equal(sends.length, 0);
});

test('확인으로 넘길 때도 누른 순간의 날짜로 본다', async () => {
  const screen = await openDirect('7a-late');
  await press(screen, '2-2회차 빼기');
  Object.assign(story, { changeStoryToday: () => '2027-03-06' });
  await screen.press(NEXT);
  assert.ok(direct(screen));
  assert.ok(screen.has('2회차 날짜가 지났어요'));
});

test('날짜를 고르기 전의 새 회차를 빼도 적은 금액이 원래 회차로 돌아간다', async () => {
  const screen = await openDirect('7a');
  await press(screen, '회차 더하기');
  await write(screen, '3회차', '60000');
  await write(screen, '새 회차', '40000');
  await press(screen, '새 회차 빼기');
  // 고치던 칸이라 원 단위 숫자로 보인다
  assert.equal(amount(screen, '3회차').value, '100000');
  assert.equal(screen.canPress(NEXT), true);
});

test('서버가 새 일정을 거절하면 7o 로 돌아와 고치게 하고 표는 그대로다', async () => {
  const screen = await openDirect('7a');
  const real = story.mockStorySend;
  Object.assign(story, {
    mockStorySend: () => {
      throw Object.assign(new Error('x'), { name: 'ApiError', code: 'SCHEDULE_INVALID', status: 422 });
    },
  });
  await write(screen, '2-1회차', '60000');
  await write(screen, '2-2회차', '40000');
  await screen.press(NEXT);
  await screen.press('도윤님께 보내기');
  await until(screen, () => title(screen) === '이 일정으로는 보낼 수 없어요');
  await tap(screen);
  assert.ok(direct(screen));
  assert.equal(amount(screen, '2-1회차').value, '6만 원');
  Object.assign(story, { mockStorySend: real });
});

test('고치는 사이 남은 돈이 바뀌면 고치던 표를 버리고 알린다', async () => {
  const screen = await openDirect('7a');
  await write(screen, '3회차', '90000');
  const { changeStoryList } = story;
  Object.assign(story, {
    changeStoryList: (id: number) => {
      const list = changeStoryList(id)!;
      return { ...list, remaining: 100_000, paid: 200_000, installments: list.installments.map((one) => (one.label === '3' ? { ...one, status: 'PAID' as const } : one)) };
    },
  });
  await rereadAll(screen);
  await until(screen, () => title(screen) === '그사이 일정이 바뀌었어요');
  await tapTwice(screen);
  assert.ok(editing(screen));
  await screen.press(DIRECT);
  assert.deepEqual(names(screen), ['2-1회차', '2-2회차']);
});

test('안 끝난 회차가 36회면 7a 에서 더 나누지 못하고, 7o 로는 지금 일정을 가져간다', async () => {
  const { changeStoryList } = story;
  Object.assign(story, {
    changeStoryList: (id: number) => {
      const list = changeStoryList(id)!;
      const last = list.installments.at(-1)!;
      // 안 끝난 회차 둘(2, 3회차) 뒤에 34회를 더해 36회로 둔다
      const more = Array.from({ length: 34 }, (_, index) => ({ ...last, installmentId: 90_000 + index, label: String(index + 4), dueDate: `${2027 + Math.floor((index + 3) / 12)}-${String(((index + 3) % 12) + 1).padStart(2, '0')}-10` }));
      return { ...list, remaining: list.remaining + 34 * last.amount, installments: [...list.installments, ...more] };
    },
  });
  const screen = await openChange('7a', editing);
  assert.equal(screen.canPress(NEXT), false);
  assert.ok(screen.has('회차는 36회까지라 더 나눌 수 없어요'));
  await screen.press(DIRECT);
  assert.equal(names(screen).length, 36);
  assert.equal(names(screen).includes('2-1회차'), false);
  assert.equal(screen.has('회차 더하기'), false);
});

test('셋으로 나눈 안이 거절됐으면 다시 제안할 때 7o 로 열고, 같은 안은 막는다', async () => {
  const AGAIN = '고쳐서 다시 제안하기 (1/3)';
  const screen = await openChange('7c-direct', (one) => one.button(AGAIN) !== undefined);
  await screen.press(AGAIN);
  assert.deepEqual(names(screen), ['2-1회차', '2-2회차', '2-3회차', '3회차']);
  assert.ok(screen.has('거절된 안과 같아요'));
  assert.equal(screen.canPress(NEXT), false);
  await pick(screen, '2-3회차', '2027-03-10');
  assert.equal(screen.canPress(NEXT), true);
  // 거절 결과에서 바로 열었으므로 그 화면으로 돌아간다
  await screen.press(KEEP);
  await tap(screen, 'secondary');
  assert.ok(screen.button(AGAIN));
});

test('7c 에서 7o 를 연 채 다시 제안 기한이 지나면 확인으로 가지 않고 알린다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7c-direct', (one) => one.button('고쳐서 다시 제안하기 (1/3)') !== undefined);
  await screen.press('고쳐서 다시 제안하기 (1/3)');
  await pick(screen, '2-3회차', '2027-03-10');
  Object.assign(story, { changeStoryToday: () => '2027-02-28' });
  await screen.wait(61_000);
  await screen.press(NEXT);
  await until(screen, () => title(screen) === '다시 제안 기한이 지났어요');
  assert.equal(sends.length, 0);
});
