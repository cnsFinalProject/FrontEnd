// 7p 빌려준 사람이 보낸 뒤를 실제 화면과 목업으로 돌려 본다(가짜 시계). 읽기와 서명의 갈래는 같은 훅을 쓰는 7a 시험(sendChange.test.ts)도 본다. 주인 진성민(4.6.14)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { ANSWER_ID, changeMock, failReads, hidesWhenDenied, identity, leave, openChange, reopen, ANSWER_REQUEST_ID, rereadAll, resetChangeTests, SEND_ID, sheet, signPaper, spy, stopsWhenLate, story, tap, tapTwice, title, toasts, until } from '../shared/testing/changeScreen.ts';

resetChangeTests();

const WITHDRAW = '요청 거두기';
const REVISE = '고쳐서 다시 보내기';
/** 말풍선의 큰 문장 */
const says = (screen: Screen, text: string) => (screen.parts('BubbleHeader') as { title: string }[]).some((head) => head.title === text);
const waiting = (screen: Screen) => says(screen, '답을 기다리고 있어요');
const reading = (screen: Screen) => screen.button('원문 보고 서명하기') !== undefined;
const changed = (screen: Screen) => screen.has('일정이\n바뀌었어요');
const lines = (screen: Screen) => (screen.parts('Sheet')[0] as { body: { props: { children: { props: { children: string } }[] } } }).body.props.children.map((line) => line.props.children.replaceAll(String.fromCharCode(160), ' '));

test('답 기다림: 보낸 사람 글, 남은 시간, 바꿔 줄 일정', async () => {
  const screen = await openChange('7p', waiting);
  const [head] = screen.parts('BubbleHeader') as { lead: { name: string; text: string }; foot: string }[];
  assert.deepEqual([head.lead.name, head.lead.text, head.foot], ['이하린', '님께 보냈어요', '2월 10일 20:14']);
  assert.equal((screen.parts('CountdownRow')[0] as { now: number }).now, Date.parse('2027-02-10T11:20:00Z'));
  const { items } = screen.parts('InstallmentList')[0] as { items: { paid?: string; badge?: { label: string } }[] };
  assert.equal(items[0].paid, '받았어요');
  assert.equal(items[1].badge?.label, '둘로 나눠요');
  const later = await openChange('7p-postpone', waiting);
  assert.equal((later.parts('InstallmentList')[0] as { items: { badge?: { label: string } }[] }).items[1].badge?.label, '미뤄 줘요');
});

test('거두기: 두 번 눌러도 한 번 보내고 토스트와 약속 상세로', async () => {
  const calls = spy('mockStoryWithdraw');
  const messages = toasts();
  const screen = await openChange('7p', waiting);
  await screen.press(WITHDRAW);
  assert.equal(title(screen), '요청을 거둘까요?');
  await tapTwice(screen);
  await until(screen, () => screen.navigations.length > 0);
  assert.equal(calls.length, 1);
  assert.deepEqual(messages, ['요청을 거뒀어요']);
  assert.deepEqual(screen.navigations, [leave(ANSWER_ID)]);
});

test('거두기의 응답을 잃으면 다시 보내지 않고 약속을 읽어 가린다', async () => {
  const calls = spy('mockStoryWithdraw');
  const saved = await openChange('7p-withdraw-lost', waiting);
  await saved.press(WITHDRAW);
  await tap(saved);
  await until(saved, () => saved.navigations.length > 0);
  assert.equal(calls.length, 1);
  const none = await openChange('7p-withdraw-lost-none', waiting);
  await none.press(WITHDRAW);
  await tap(none);
  await until(none, () => title(none) === '아직 확인하지 못했어요');
  assert.equal(calls.length, 2);
  assert.deepEqual(none.navigations, []);
  await tap(none);
  assert.equal(none.canPress(WITHDRAW), true);
});

test('거두는 사이 상대가 먼저 수락했으면 거두지 못했다고 알리고 서명으로 가는 띠를 둔다', async () => {
  const messages = toasts();
  const screen = await openChange('7p-withdraw-late', waiting);
  await screen.press(WITHDRAW);
  await tap(screen);
  await until(screen, () => screen.parts('NoticeBar').length > 0);
  assert.deepEqual(messages, ['하린님이 먼저 답했어요']);
  assert.equal(screen.button(WITHDRAW), undefined);
});

test('보는 사이 수락, 하린님 서명, 내 서명을 지나 변경 완료까지', async () => {
  const signs = spy('mockStorySign');
  const host = identity();
  const screen = await openChange('7p-live', waiting);
  await until(screen, () => says(screen, '하린님 서명을 기다려요'), 20_000);
  assert.ok(screen.has('다음 차례'));
  assert.equal(screen.button(WITHDRAW), undefined);
  assert.equal(reading(screen), false);
  await until(screen, () => screen.parts('NoticeBar').length > 0, 20_000);
  // 저절로 서명으로 넘기지 않는다
  assert.equal(reading(screen), false);
  await screen.run(() => (screen.parts('NoticeBar')[0] as { onPress: () => void }).onPress());
  await until(screen, () => screen.canPress('원문 보고 서명하기'));
  assert.ok(says(screen, '하린님이 먼저\n서명했어요\n이제 도윤님 차례예요'));
  await signPaper(screen);
  await until(screen, () => changed(screen));
  assert.equal(host.opened, 1);
  assert.equal(signs.length, 1);
  await until(screen, () => (screen.parts('Row') as { title: string }[]).some((row) => row.title === '다음 받을 날 2월 28일'));
  await screen.press('약속 보기');
  assert.deepEqual(screen.navigations, [leave(ANSWER_ID)]);
});

test('7f 로 보낸 요청이 하린님의 7h 에 오고, 하린님이 서명하면 7p 에서 이어 서명한다', async () => {
  identity();
  const offer = await openChange('7f', (one) => one.canPress('확인하러 가기'));
  await offer.press('확인하러 가기');
  await offer.press('하린님께 보내기');
  await until(offer, () => offer.navigations.length > 0);
  const mine = changeMock.lastMockChange(ANSWER_ID)!;
  const received = await reopen(true, SEND_ID);
  await until(received, () => received.canPress('수락하기'));
  assert.deepEqual(changeMock.lastMockChange(SEND_ID)?.after, mine.after);
  await received.press('수락하기');
  await tap(received);
  await until(received, () => received.canPress('원문 보고 서명하기'));
  assert.equal(changeMock.lastMockChange(ANSWER_ID)?.status, 'ACCEPTED');
  const early = await reopen(false);
  await until(early, () => says(early, '하린님 서명을 기다려요'));
  const again = await reopen(true, SEND_ID);
  await until(again, () => again.canPress('원문 보고 서명하기'));
  await signPaper(again);
  await until(again, () => title(again) === '서명했어요');
  const screen = await reopen(false);
  await until(screen, () => screen.canPress('원문 보고 서명하기'));
  await signPaper(screen);
  await until(screen, () => changed(screen));
  assert.equal(changeMock.lastMockChange(SEND_ID)?.status, 'APPLIED');
});

test('하린님이 7h 에서 거절하면 7p 에 이유가 보이고, 고쳐서 같은 변경의 두 번째 요청으로 보낸다', async () => {
  const offer = await openChange('7f', (one) => one.canPress('확인하러 가기'));
  await offer.press('확인하러 가기');
  await offer.press('하린님께 보내기');
  await until(offer, () => offer.navigations.length > 0);
  const received = await reopen(true, SEND_ID);
  await until(received, () => received.canPress('거절하기'));
  await received.press('거절하기');
  await received.press('거절 보내기');
  await tap(received);
  await until(received, () => received.navigations.length > 0);
  const screen = await reopen(false);
  await until(screen, () => screen.canPress(REVISE));
  await screen.press(REVISE);
  await screen.run(() => (screen.parts('TextInput') as { onChangeText: (text: string) => void }[])[0].onChangeText('60000'));
  await screen.press('확인하러 가기');
  await screen.press('하린님께 보내기 (2/3)');
  await until(screen, () => screen.navigations.length > 0);
  const [sent, seen] = [ANSWER_ID, SEND_ID].map((id) => changeMock.lastMockChange(id)!);
  assert.deepEqual([sent.requestNo, sent.status, seen.requestNo, seen.after], [2, 'PENDING', 2, sent.after]);
});

test('거절됨: 이유, 다시 보낼 날과 횟수를 서버 값으로 보이고 알림창은 없다', async () => {
  const screen = await openChange('7p-reject', (one) => one.canPress(REVISE));
  assert.equal(title(screen), undefined);
  for (const text of ['하린님이 거절했어요', '날짜', '2월 27일까지']) assert.ok(screen.has(text), text);
  assert.deepEqual((screen.parts('InfoPill') as { text: string }[]).map(({ text }) => text), ['다시 보내기 2번 남음']);
  await screen.press('약속 보기');
  assert.deepEqual(screen.navigations, [leave(ANSWER_ID)]);
  const quiet = await openChange('7p-reject-noreason', (one) => one.canPress(REVISE));
  assert.equal(quiet.has('하린님이 남긴 말'), false);
  const live = await openChange('7p-live-reject', waiting);
  await until(live, () => live.canPress(REVISE), 20_000);
  assert.equal(title(live), undefined);
});

test('다시 보낼 수 없으면 까닭만 두고 버튼이 없다', async () => {
  for (const [scenario, why] of [['7p-reject-late', '다시 보낼 수 있는 기한이 지났어요'], ['7p-reject-full', '이번 변경에서 요청 3번을 다 썼어요']] as const) {
    const screen = await openChange(scenario, (one) => one.has(why), { requestId: ANSWER_REQUEST_ID });
    assert.equal(screen.button(REVISE), undefined);
    assert.equal(screen.parts('InfoPill').length, 0);
  }
});

test('답 기한과 서명 기한이 지나면 까닭을 알리고 약속 상세로', async () => {
  const expired = await openChange('7p-live-expired', waiting);
  await until(expired, () => title(expired) === '답 기한이 지났어요', 20_000);
  assert.equal(lines(expired)[0], '지금 일정대로 받아요.');
  await tap(expired);
  assert.deepEqual(expired.navigations, [leave(ANSWER_ID)]);
  const late = await openChange('7p-live-sign-expired', reading);
  await until(late, () => title(late) === '서명 기한이 지났어요', 20_000);
  assert.equal(lines(late)[0], '2월 12일 09:12까지 두 분 서명이 끝나지 않았어요.');
  assert.equal(late.canPress('원문 보고 서명하기'), false);
});

test('서명이 막힘: 갚기 결과를 기다리면 그 자리에, 남은 돈이 바뀌었으면 약속 상세로', async () => {
  identity();
  const repaying = await openChange('7p-repaying', (one) => one.canPress('원문 보고 서명하기'));
  await signPaper(repaying);
  await until(repaying, () => title(repaying) === '결과를 기다리는 갚기가 있어요');
  assert.equal(lines(repaying)[0], '하린님이 보낸 돈을 확인하는 중이에요.');
  await tap(repaying);
  assert.deepEqual(repaying.navigations, []);
  const balance = await openChange('7p-balance', (one) => one.canPress('원문 보고 서명하기'));
  await signPaper(balance);
  await until(balance, () => title(balance) === '그사이 남은 돈이 바뀌었어요');
  await tap(balance);
  assert.deepEqual(balance.navigations, [leave(ANSWER_ID)]);
});

test('약속을 못 읽으면 거두기를 잠그고, 볼 수 없으면 내용을 감춘다', async () => {
  const screen = await openChange('7p', waiting);
  await screen.press(WITHDRAW);
  const recover = failReads();
  await tap(screen);
  await until(screen, () => title(screen) === '불러오지 못했어요');
  assert.equal(sheet(screen)?.primary.label, '다시 불러오기');
  recover();
  const other = await openChange('7p', waiting);
  await hidesWhenDenied(other, () => waiting(other));
});

test('거두기 확인창을 연 채 답 기한이 지나면 창을 닫고 보내지 않는다', async () => {
  const calls = spy('mockStoryWithdraw');
  const screen = await openChange('7p', waiting);
  await screen.press(WITHDRAW);
  assert.equal(title(screen), '요청을 거둘까요?');
  // 앱의 시계로만 지났고 서버는 아직 답 기다림이다
  Object.assign(story, { changeStoryNow: () => Date.parse('2027-02-11T12:00:00Z') });
  await until(screen, () => sheet(screen) === undefined, 20_000);
  assert.equal(calls.length, 0);
});

test('답 기한을 막 넘긴 순간에 거두기를 눌러도 보내지 않는다', async () => {
  const calls = spy('mockStoryWithdraw');
  const screen = await openChange('7p', waiting);
  await screen.press(WITHDRAW);
  await stopsWhenLate(screen, calls);
});

test('거절 결과를 보는 사이 변경이 끝나면 다시 보내기를 거두고 까닭을 보인다', async () => {
  const screen = await openChange('7p-reject', (one) => one.canPress(REVISE));
  changeMock.putMockChangeStory(ANSWER_ID, [changeMock.lastMockChange(ANSWER_ID)!], { ended: true });
  await rereadAll(screen);
  await until(screen, () => screen.has('다시 보낼 수 있는 기한이 지났어요'));
  assert.equal(screen.button(REVISE), undefined);
  assert.equal(screen.has('2월 27일까지'), false);
});

for (const step of ['고치기', '확인'] as const)
  test(`거절된 안을 고치던 ${step} 화면에서 다시 보낼 날이 지나면 보내지 않고 알린다`, async () => {
    const sends = spy('mockStorySend');
    const screen = await openChange('7p-reject', (one) => one.canPress(REVISE));
    await screen.press(REVISE);
    await screen.run(() => (screen.parts('TextInput') as { onChangeText: (text: string) => void }[])[0].onChangeText('60000'));
    if (step === '확인') await screen.press('확인하러 가기');
    Object.assign(story, { changeStoryToday: () => '2027-02-28' });
    // 화면은 날짜를 1분마다 본다
    await screen.wait(61_000);
    await screen.press(step === '확인' ? '하린님께 보내기 (2/3)' : '확인하러 가기');
    await until(screen, () => title(screen) === '다시 제안 기한이 지났어요');
    assert.equal(sends.length, 0);
  });

test('고치기에서 뒤로 가면 거절 결과로 돌아간다', async () => {
  const screen = await openChange('7p-reject', (one) => one.canPress(REVISE));
  await screen.press(REVISE);
  assert.ok(screen.canPress('확인하러 가기'));
  await screen.back();
  assert.ok(screen.canPress(REVISE));
  assert.deepEqual(screen.navigations, []);
});

test('이력을 읽는 동안에는 다시 보내기를 잠그고 남은 횟수를 말하지 않는다', async () => {
  const screen = await openChange('7p-live-reject', () => true);
  // 거절을 안 뒤 이력을 다시 읽는 짧은 사이를 본다
  for (let turn = 0; turn < 400 && !screen.button(REVISE); turn += 1) await screen.wait(50);
  assert.equal(screen.canPress(REVISE), false);
  assert.equal(screen.parts('InfoPill').length, 0);
  await until(screen, () => screen.canPress(REVISE));
  assert.equal(screen.parts('InfoPill').length, 1);
});

test('요청 뒤 일정이 달라졌으면 지금 일정과 요청을 보낼 때의 일정을 나눈다', async () => {
  const same = await openChange('7p-reject', (one) => one.canPress(REVISE));
  assert.equal(same.has('요청을 보낼 때의 일정'), false);
  const { changeStoryList } = story;
  Object.assign(story, {
    changeStoryList: (id: number) => {
      const list = changeStoryList(id)!;
      return { ...list, installments: list.installments.map((one) => (one.label === '3' ? { ...one, dueDate: '2027-04-10' } : one)) };
    },
  });
  const screen = await openChange('7p-reject', (one) => one.canPress(REVISE));
  assert.ok(screen.has('요청을 보낼 때의 일정'));
  assert.equal(screen.parts('InstallmentList').length, 2);
});

test('상세의 문서가 아직 옛 판이어도 기다리다 띠로 알리고, 서명 줄은 하린님이 서명했다고 한다', async () => {
  const { withMockChanges } = changeMock;
  const old = { version: 1, signOrder: ['LENDER', 'BORROWER'], signatures: ['LENDER', 'BORROWER'].map((role) => ({ role, signedAt: '2026-11-19T09:40:00Z' })) };
  Object.assign(changeMock, { withMockChanges: (detail: Parameters<typeof withMockChanges>[0]) => ({ ...withMockChanges(detail), document: old }) });
  const screen = await openChange('7p-accepted', (one) => says(one, '하린님 서명을 기다려요'));
  changeMock.signMockPeer(ANSWER_ID);
  await until(screen, () => screen.parts('NoticeBar').length > 0, 12_000);
  assert.equal(reading(screen), false);
  await screen.run(() => (screen.parts('NoticeBar')[0] as { onPress: () => void }).onPress());
  await until(screen, () => reading(screen));
  const peer = (screen.parts('Row') as { title: string; sub?: string; right?: unknown }[]).find((row) => row.title === '이하린 서명');
  assert.deepEqual([peer?.sub, peer?.right], ['서명했어요', 'check']);
});
