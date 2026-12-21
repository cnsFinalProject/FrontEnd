// 안전 확인 화면(F4a, F4b)을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 되돌릴 수 없는 요청이라 몇 번 보내는지, 결과를 모를 때와 나갔다 왔을 때 무엇을 막는지를 본다. 규칙만 보는 것은 hooks/signStage.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as SignMock from '../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../api/mock/fixtures/signSeeds.ts';
import type * as SignApi from '../../../api/sign.ts';
import type * as Questions from '../../../domain/safetyQuestions.ts';
import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as ToastStore from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { getNegotiateContract, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { simulateSignPeer } = real<typeof SignMock>('api/mock/fixtures/sign');
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { signKeys } = real<typeof SignApi>('api/sign');
const { LENDER_QUESTIONS } = real<typeof Questions>('domain/safetyQuestions');
const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const { contractKeys } = real<{ contractKeys: { all: readonly unknown[]; detail: (id: number) => readonly unknown[] } }>('api/contract');
const session = real<typeof Session>('lib/session');

const ROUTE = { path: 'features/sign/shared/SignRoute', name: 'SignRoute' };
const { safetyFirst: id, safetyAgain, safetyUnchecked }: Record<string, number> = SIGN_SEED_IDS;
type Screen = Awaited<ReturnType<typeof openScreen>>;

/** 보낸 기록은 3초만 남긴다. 기본 5분이면 저장소를 비운 뒤 끝난 요청의 타이머가 테스트를 붙잡는다 */
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 3_000 } } });

/** 보낸 요청 수 */
const sent = (client: InstanceType<typeof query.QueryClient>, contractId = id) =>
  client.getMutationCache().findAll({ mutationKey: signKeys.request(contractId) }).length;

async function open(client = newClient(), contractId = id) {
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.button('서명하기') !== undefined || screen.button('홈으로') !== undefined));
  return { screen, client };
}

const answer = (screen: Screen, index: number, value: 'YES' | 'NO') => {
  const label = value === 'NO' ? LENDER_QUESTIONS[index].no : LENDER_QUESTIONS[index].yes;
  const row = screen.parts('Pressable').find((part) => part.accessibilityLabel === label) as { onPress: () => void };
  return screen.run(row.onPress);
};
const answerAllNo = async (screen: Screen) => {
  for (const index of [0, 1, 2]) await answer(screen, index, 'NO');
};
const primary = (screen: Screen) => screen.sheet()?.primary as { label: string; onPress: () => void; busy?: boolean };
const secondary = (screen: Screen) => screen.sheet()?.secondary as { label: string; onPress: () => void };
/** 안전 확인을 통과해 다음 화면(아직 자리 표시 F4c)이 떴는지 */
const passed = (screen: Screen) => screen.parts('SafeAreaView').length > 0;
const toastTexts = () => JSON.stringify(useToastStore.getState());
const stored = (contractId = id) => getNegotiateContract(contractId, getDevFlags())!;

test.beforeEach(() => {
  resetNegotiateMock();
  useToastStore.setState(useToastStore.getInitialState());
});
test.afterEach(async () => {
  await closeScreens();
  useDevState.setState({ networkError: false, safetyReplyLost: false, safetyAnswered: false });
});

test('처음에는 고른 답이 없고, 셋 다 「아니요」여야 「서명하기」가 켜진다. 두 번 눌러도 한 번만 보내고 통과하면 원문 화면', async () => {
  const { screen, client } = await open();
  assert.equal(screen.parts('Pressable').some((part) => (part.accessibilityState as { checked?: boolean })?.checked), false);
  assert.equal(screen.canPress('서명하기'), false);
  await answer(screen, 0, 'NO');
  await answer(screen, 1, 'NO');
  assert.equal(screen.canPress('서명하기'), false);
  await answer(screen, 2, 'NO');
  assert.equal(screen.canPress('서명하기'), true);
  const { onPress } = screen.button('서명하기') as { onPress: () => void };
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.equal(screen.canPress('서명하기'), false);
  assert.ok(await screen.until(() => passed(screen)));
  assert.equal(sent(client), 1);
  assert.equal(stored().mySafetyCheck, 'PASS');
});

test('「네」를 고르면 a1, 「답 다시 고르기」는 보내지 않고 답을 비운다', async () => {
  const { screen, client } = await open();
  await answer(screen, 0, 'YES');
  assert.equal(screen.sheet()?.title, '이 답이면 서명을 멈춰요');
  assert.equal(screen.sheet()?.body, '경찰 112, 금융감독원 1332를 알려 드려요.');
  await screen.run(secondary(screen).onPress);
  assert.equal(screen.sheet(), undefined);
  assert.equal(screen.parts('Pressable').some((part) => (part.accessibilityState as { checked?: boolean })?.checked), false);
  assert.equal(sent(client), 0);
});

test('「멈추기」는 두 번 눌러도 한 번, 멈춤 화면에 112 와 1332, 다시 열어도 멈춤 화면', async () => {
  const { screen, client } = await open();
  await answer(screen, 1, 'YES');
  const { onPress } = primary(screen);
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => screen.has('서명을 멈추고')));
  assert.equal(sent(client), 1);
  assert.deepEqual([stored().endReason, stored().endedByRole], ['SAFETY_STOP', 'LENDER']);
  assert.ok(screen.has('하린님에게는 이유를 알리지 않아요'));
  assert.deepEqual(screen.parts('Row').map((row) => row.title), ['경찰', '금융감독원']);
  assert.equal(screen.navigations.length, 0);
  await screen.close();
  // 앱을 새로 연 것처럼 받은 응답이 없어도 같다
  const again = await open(newClient());
  assert.ok(again.screen.has('서명을 멈추고'));
  assert.equal(again.screen.parts('Row').length, 2);
});

test('응답을 못 받았는데 서버는 받았으면 다시 보내지 않고 다시 읽은 상태로 간다', async () => {
  useDevState.setState({ safetyReplyLost: true });
  const { screen, client } = await open();
  await answer(screen, 0, 'YES');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.has('서명을 멈추고')));
  assert.equal(sent(client), 1);
});

test('보내지도 읽지도 못했으면 「불러오지 못했어요」로 잠그고, 다시 읽은 뒤에 고른 답 그대로 다시 누를 수 있다', async () => {
  const { screen, client } = await open();
  await answerAllNo(screen);
  useDevState.setState({ networkError: true });
  await screen.press('서명하기');
  assert.ok(await screen.until(() => screen.sheet()?.title === '불러오지 못했어요'));
  assert.equal(screen.canPress('서명하기'), false);
  assert.equal(screen.canPress('약속 취소'), false);
  assert.equal(sent(client), 1);
  useDevState.setState({ networkError: false });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.canPress('서명하기')));
  await screen.press('서명하기');
  assert.ok(await screen.until(() => passed(screen)));
});

test('멈추기를 못 보냈으면 「네」가 남아, 「서명하기」로 지나가지 않고 a1 이 다시 뜬다', async () => {
  const { screen } = await open();
  await answerAllNo(screen);
  await answer(screen, 2, 'YES');
  useDevState.setState({ networkError: true });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.sheet()?.title === '불러오지 못했어요'));
  useDevState.setState({ networkError: false });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.canPress('서명하기')));
  await screen.press('서명하기');
  assert.equal(screen.sheet()?.title, '이 답이면 서명을 멈춰요');
  assert.equal(stored().mySafetyCheck, 'NONE');
});

test('보내는 중에 나갔다 돌아오면 결과를 읽을 때까지 잠겨 있고, 또 보내지 않는다', async () => {
  const { screen, client } = await open();
  await answerAllNo(screen);
  await screen.press('서명하기');
  await screen.close();
  const back = await openScreen(ROUTE, { contractId: id }, client);
  assert.equal(back.canPress('약속 취소'), false);
  for (const row of back.parts('Pressable')) if (row.accessibilityRole === 'radio') assert.equal(row.disabled, true);
  assert.ok(await back.until(() => passed(back)));
  assert.equal(sent(client), 1);
});

test('보낸 뒤 나갔다가 못 읽고 돌아오면 옛 버튼을 보이지 않고 「다시 불러오기」', async () => {
  const { screen, client } = await open();
  await answerAllNo(screen);
  await screen.press('서명하기');
  await screen.close();
  await screen.wait(500);
  useDevState.setState({ networkError: true });
  const back = await openScreen(ROUTE, { contractId: id }, client);
  assert.equal(back.button('서명하기'), undefined);
  assert.ok(await back.until(() => back.canPress('다시 불러오기')));
  useDevState.setState({ networkError: false });
  await back.press('다시 불러오기');
  assert.ok(await back.until(() => passed(back)));
});

test('다른 기기에서 이미 통과한 뒤 「멈추기」를 누르면 말없이 넘기지 않고 알린다', async () => {
  useDevState.setState({ safetyAnswered: true });
  const { screen } = await open();
  await answer(screen, 0, 'YES');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => toastTexts().includes('이미 안전 확인을 마쳤어요') && passed(screen)));
});

test('답하는 도중 상대가 그만두면 이유 없이 알리고, 요청은 막고, 협상 종료로 간다', async () => {
  const { screen, client } = await open();
  await answerAllNo(screen);
  await answer(screen, 0, 'YES');
  simulateSignPeer(id, 'quit', getDevFlags());
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  assert.ok(await screen.until(() => screen.sheet()?.title === '협상이 끝났어요'));
  assert.equal(screen.sheets().filter((sheet) => sheet.visible).length, 1);
  assert.equal(screen.canPress('서명하기'), false);
  assert.equal(screen.navigations.length, 0);
  await screen.run(primary(screen).onPress);
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/negotiate', params: { id: String(id) } } }]);
});

test('상대가 먼저 그만둔 줄 모르고 보내도 저장되지 않고 끝난 것을 알린다', async () => {
  const { screen } = await open();
  await answerAllNo(screen);
  simulateSignPeer(id, 'quit', getDevFlags());
  await screen.press('서명하기');
  assert.ok(await screen.until(() => screen.sheet()?.title === '협상이 끝났어요'));
  assert.equal(stored().endReason, 'QUIT');
});

test('상대가 합의를 풀면 알리고 협상으로, 처음 열 때 이미 끝나 있으면 알림창 없이 협상 종료로', async () => {
  const { screen, client } = await open();
  simulateSignPeer(id, 'reopen', getDevFlags());
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.ok(toastTexts().includes('하린님이 합의를 풀었어요'));
  await screen.close();
  simulateSignPeer(safetyAgain, 'quit', getDevFlags());
  const ended = await openScreen(ROUTE, { contractId: safetyAgain }, newClient());
  assert.ok(await ended.until(() => ended.navigations.length > 0));
  assert.equal(ended.sheet(), undefined);
});

test('「약속 취소」는 확인한 뒤 한 번만 보내고 협상 종료로 간다', async () => {
  const { screen, client } = await open();
  await screen.press('약속 취소');
  assert.equal(screen.sheet()?.title, '약속을 취소할까요?');
  await screen.run(secondary(screen).onPress);
  assert.equal(sent(client), 0);
  await screen.press('약속 취소');
  const { onPress } = primary(screen);
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent(client), 1);
  assert.deepEqual([stored().endReason, stored().endedByRole], ['QUIT', 'LENDER']);
  assert.equal(screen.sheet(), undefined);
});

test('처음 맺는 약속이 아니면 질문 없이 바로 「서명하기」', async () => {
  const contractId = safetyAgain;
  const { screen, client } = await open(newClient(), contractId);
  assert.equal(screen.has(LENDER_QUESTIONS[0].title), false);
  assert.equal(screen.parts('ContextBand')[0].tag, undefined);
  assert.equal(screen.canPress('서명하기'), true);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => passed(screen)));
  assert.equal(sent(client, contractId), 1);
});

test('앱이 확인하지 못한 줄에는 체크를 붙이지 않는다', async () => {
  const { screen } = await open(newClient(), safetyUnchecked);
  const row = screen.parts('Row').find((part) => part.title === '주계좌');
  assert.deepEqual([row?.sub, row?.right], ['아직 확인하지 못했어요', undefined]);
  assert.equal(screen.parts('StepCard').find((part) => part.title === '앱이 확인한 것')?.checked, false);
});

test('멈춘 뒤 계정이 바뀌면 늦게 온 응답을 남기지 않는다', async () => {
  const { screen, client } = await open();
  await answer(screen, 0, 'YES');
  await screen.run(primary(screen).onPress);
  await screen.close();
  // 로그아웃: 토큰과 쿼리 저장소를 비운다
  await screen.run(() => session.clearTokens());
  client.clear();
  await screen.wait(600);
  assert.equal(client.getQueryData(signKeys.stopped(id)), undefined);
  assert.equal(client.getQueryData(signKeys.unread(id)), undefined);
});
