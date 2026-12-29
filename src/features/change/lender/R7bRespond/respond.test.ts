// 7b 받은 변경 제안에 답하기를 실제 화면과 목업으로 돌려 본다(가짜 시계). 주인 진성민(4.6.2)
// 읽기, 답, 서명 훅의 자세한 갈래는 7m 시험(change/shared/ReceivedChangeRoute.test.ts)이 보고, 여기는 7b 가 다른 곳을 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Screen } from '../../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { ANSWER_ID, ANSWER_REQUEST_ID, apiError, changeMock, failReads, failSigns, hidesWhenDenied, identity, leave, openChange, rereadAll, resetChangeTests, sheet, signPaper, spy, story, tap, tapTwice, title, toasts, until, untilRetry } from '../../shared/testing/changeScreen.ts';

resetChangeTests();

const asked = (screen: Screen) => screen.canPress('수락하기');
const signing = (screen: Screen) => screen.canPress('원문 보고 서명하기');

test('수락 → 먼저 서명 → 상대 서명 기다림. 수락과 서명은 두 번 눌러도 한 번만 보내고 수락 취소는 없다', async () => {
  const accepts = spy('mockStoryAccept');
  const signs = spy('mockStorySign');
  const host = identity();
  const screen = await openChange('7b', asked);
  await screen.press('수락하기');
  assert.equal(accepts.length, 0);
  assert.equal(title(screen), '수락할까요?');
  await tapTwice(screen);
  await until(screen, () => signing(screen));
  assert.equal(accepts.length, 1);
  await signPaper(screen);
  await until(screen, () => title(screen) === '서명했어요');
  assert.equal(signs.length, 1);
  assert.equal(host.opened, 1);
  assert.equal(screen.button('수락 취소하기'), undefined);
  await tap(screen);
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/home' });
});

test('거절: 고른 것만 한 번 보내고 토스트 뒤 약속 상세로. 쓰던 말은 돌아가도 남는다', async () => {
  const rejects = spy('mockStoryReject');
  const messages = toasts();
  const screen = await openChange('7b', asked);
  await screen.press('거절하기');
  const field = () => screen.parts('Field')[0] as { value: string; onChangeText: (text: string) => void };
  await screen.run(() => (screen.parts('Choice')[0] as { onChange: (next: string[]) => void }).onChange(['DATE']));
  await screen.run(() => field().onChangeText(' 시험 글 '));
  await screen.press('돌아가기');
  await screen.press('거절하기');
  assert.equal(field().value, ' 시험 글 ');
  await screen.press('거절 보내기');
  assert.equal(rejects.length, 0);
  await tapTwice(screen);
  await until(screen, () => screen.navigations.length > 0);
  assert.deepEqual(rejects.map((args) => args[1]), [{ reasonCode: 'DATE', message: '시험 글' }]);
  assert.deepEqual(messages, ['거절을 보냈어요']);
  assert.deepEqual(screen.navigations, [leave(ANSWER_ID)]);
});

test('거절 화면은 상대가 다시 보낼 수 있을 때만 그렇게 말한다', async () => {
  const again = async (patch: object) => {
    const screen = await openChange('7b', asked);
    changeMock.editMockChange(ANSWER_REQUEST_ID, patch);
    await rereadAll(screen);
    await screen.press('거절하기');
    assert.ok(screen.has('거절해도 지금 일정 그대로예요'));
    return screen.has('고쳐서 다시 보낼 수 있어요');
  };
  assert.equal(await again({}), true);
  assert.equal(await again({ requestNo: 3 }), false);
});

test('수락 응답을 잃음: 저장돼 있으면 서명으로, 아니면 모른다고 알리고 저절로 다시 보내지 않는다', async () => {
  const accepts = spy('mockStoryAccept');
  const saved = await openChange('7b-lost', asked);
  await saved.press('수락하기');
  await tap(saved);
  await until(saved, () => signing(saved));
  assert.equal(accepts.length, 1);
  const none = await openChange('7b-lost-none', asked);
  await none.press('수락하기');
  await tap(none);
  await until(none, () => sheet(none)?.primary.label === '확인');
  assert.equal(accepts.length, 2);
  await tap(none);
  assert.equal(asked(none), true);
});

test('답이 503 이면 모른다고 알리고, 볼 수 없음이 오면 감춘 채 통신 오류로 되살리지 않는다', async () => {
  const accepts = spy('mockStoryAccept');
  const messages = toasts();
  const screen = await openChange('7b-503', asked);
  await screen.press('수락하기');
  await tap(screen);
  await until(screen, () => title(screen) === '아직 확인하지 못했어요');
  assert.equal(accepts.length, 1);
  assert.deepEqual(messages, []);
  await tap(screen);
  await hidesWhenDenied(screen, () => asked(screen));
});

test('답한 뒤 약속을 못 읽으면 버튼을 막고, 읽히면 그 결과로', async () => {
  const screen = await openChange('7b', asked);
  await screen.press('수락하기');
  const recover = failReads();
  await tap(screen);
  await until(screen, () => title(screen) === '불러오지 못했어요');
  assert.equal(screen.canPress('수락하기'), false);
  recover();
  await tap(screen);
  await until(screen, () => signing(screen));
});

for (const [scenario, wanted] of [
  ['7b-expired', /기한/],
  ['7b-withdrawn', /요청을 거뒀어요/],
] as const)
  test(`${scenario}: 끝난 요청으로 들어오면 까닭을 알리고 약속 상세로`, async () => {
    const screen = await openChange(scenario, (one) => wanted.test(title(one) ?? ''), { requestId: ANSWER_REQUEST_ID });
    assert.equal(asked(screen), false);
    await tap(screen);
    assert.deepEqual(screen.navigations, [leave(ANSWER_ID)]);
  });

test('보는 사이 상대가 거두면 버튼을 막고 알린다', async () => {
  const screen = await openChange('7b-live-withdrawn', asked);
  await until(screen, () => /요청을 거뒀어요/.test(title(screen) ?? ''), 20_000);
  assert.equal(asked(screen), false);
});

test('수락하는 순간 답 기한이 지났으면 수락됐다고 하지 않는다', async () => {
  const screen = await openChange('7b-a5', asked);
  await screen.press('수락하기');
  await tap(screen);
  await until(screen, () => /기한/.test(title(screen) ?? ''));
  assert.equal(signing(screen), false);
});

for (const [scenario, after, button, name] of ([['7b', '2027-02-11T12:00:00Z'], ['7e', '2027-02-13T02:00:00Z'], ['7h', '2027-02-11T12:00:00Z']] as const).flatMap(([scenario, after]) => [
  [scenario, after, '수락하기', 'mockStoryAccept'] as const,
  [scenario, after, '거절하기', 'mockStoryReject'] as const,
]))
  test(`${scenario} ${button}: 확인창을 연 채 답 기한이 지나면 창을 닫고 보내지 않는다`, async () => {
    const calls = spy(name);
    const screen = await openChange(scenario, asked);
    await screen.press(button);
    if (button === '거절하기') await screen.press('거절 보내기');
    const { onPress } = sheet(screen)!.primary;
    assert.ok(onPress);
    // 앱의 시계로만 지났고 서버는 아직 답 기다림이다
    Object.assign(story, { changeStoryNow: () => Date.parse(after) });
    await until(screen, () => sheet(screen) === undefined, 20_000);
    assert.equal(screen.canPress('수락하기') || screen.canPress('거절 보내기'), false);
    assert.equal(calls.length, 0);
  });

test('서명이 저장되지 않음(503): 「다시 시도」가 풀리고, 두 번 눌러도 같은 인증으로 한 번만 보낸다', async () => {
  const bodies = failSigns(1);
  const host = identity();
  const screen = await openChange('7b-sign', signing);
  await signPaper(screen);
  await untilRetry(screen);
  assert.equal(bodies.length, 1);
  await tapTwice(screen);
  await until(screen, () => title(screen) === '서명했어요');
  assert.equal(bodies.length, 2);
  assert.equal(bodies[1].identityVerificationId, bodies[0].identityVerificationId);
  assert.equal(host.opened, 1);
});

test('「다시 시도」는 먼저 약속을 읽는다: 그사이 저장됐으면 다시 보내지 않는다', async () => {
  const bodies = failSigns(1);
  identity();
  const screen = await openChange('7b-sign', signing);
  await signPaper(screen);
  await untilRetry(screen);
  changeMock.setMockMySignature(ANSWER_ID, { role: 'LENDER', signedAt: '2027-02-11T00:15:00Z' });
  await tap(screen);
  await until(screen, () => screen.button('홈으로') !== undefined && sheet(screen) === undefined);
  assert.equal(bodies.length, 1);
});

test('서명했는데 상세의 문서가 아직 옛 판이어도 내 줄은 「내 차례」가 아니다', async () => {
  const { withMockChanges } = changeMock;
  Object.assign(changeMock, {
    withMockChanges: (detail: Parameters<typeof withMockChanges>[0]) => ({ ...withMockChanges(detail), document: detail.document }),
  });
  const screen = await openChange('7b-signed', (one) => one.button('홈으로') !== undefined);
  const mine = (screen.parts('Row') as { title: string; sub?: string; right?: unknown }[]).find((row) => row.title === '나 서명');
  assert.deepEqual([mine?.sub, mine?.right], ['서명했어요', 'check']);
});

test('끝난 까닭을 찾던 이력이 볼 수 없음이면 제안을 감추고, 통신 오류로 되살리지 않다가 새로 읽히면 풀린다', async () => {
  const { mockChangeHistory } = changeMock;
  const failing = (code: string, status: number) =>
    Object.assign(changeMock, {
      mockChangeHistory: () => {
        throw apiError(code, '', status);
      },
    });
  const hidden = (one: Screen) => title(one) === '이 약속을 볼 수 없어요' && one.button('수락하기') === undefined;
  const screen = await openChange('7b', asked);
  failing('NOT_PARTY', 403);
  changeMock.editMockChange(ANSWER_REQUEST_ID, { status: 'WITHDRAWN', answeredAt: '2027-02-11T00:12:00Z' });
  await until(screen, () => hidden(screen), 12_000);
  failing('NETWORK_ERROR', 0);
  await rereadAll(screen);
  assert.ok(hidden(screen), title(screen));
  Object.assign(changeMock, { mockChangeHistory });
  await rereadAll(screen);
  await until(screen, () => /요청을 거뒀어요/.test(title(screen) ?? ''));
});

test('두 사람이 다 서명했는데 아직 수락됨이면 상대 서명을 기다린다고 하지 않고, 바뀌었다고도 하지 않는다', async () => {
  const { withMockChanges } = changeMock;
  Object.assign(changeMock, {
    withMockChanges: (one: Parameters<typeof withMockChanges>[0]) => {
      const detail = withMockChanges(one);
      return { ...detail, document: { ...detail.document!, signatures: ['LENDER', 'BORROWER'].map((role) => ({ role, signedAt: '2027-02-10T12:00:00Z' })) } };
    },
  });
  const screen = await openChange('7b-signed', (one) => one.button('홈으로') !== undefined);
  await until(screen, () => (screen.parts('BubbleHeader')[0] as { title: string }).title === '두 사람 서명이\n끝났어요');
  assert.equal(screen.has('까지 서명하면'), false);
  assert.equal(screen.has('바뀌었어요'), false);
});
