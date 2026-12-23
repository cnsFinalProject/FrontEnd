// F4h(빌리는 사람 안전 확인부터 서명까지)를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 화면 몸통은 F4a, F4c 와 같아 그쪽 시험(shared/safetyScreen, readSignScreen, signSubmitScreen)이 자세히 본다.
// 여기서는 빌리는 사람만 다른 것(질문과 셋째 질문, 알림창 글, 체결 뒤 돈 기다림)과, 실패 갈래가 이 역할에서도 같은지를 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../../api/mock/fixtures/negotiate.ts';
import type * as SignMock from '../../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../../api/mock/fixtures/signSeeds.ts';
import type * as SignApi from '../../../../api/sign.ts';
import type * as Questions from '../../../../domain/safetyQuestions.ts';
import type * as TestIdentity from '../../../../lib/testIdentity.ts';
import type * as DevState from '../../../../store/devState.ts';
import type { SafetyCheckRequest } from '../../../../types/index.ts';
import type * as ToastStore from '../../../../ui/toast.ts';
import { closeScreens, openScreen, query, real, setFocused } from '../../../connect/shared/testing/renderScreen.ts';
import { bubbleTitle, checkBoth, consents, draw, fillAll, identityHost, layout, replaceOriginal, type Screen, scrollTo, SIGN, toVerify, VERIFY, watchToasts } from '../../shared/testing/signing.ts';

const { changeStoredContract, ended, getNegotiateContract, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const signMock = real<typeof SignMock>('api/mock/fixtures/sign');
const { simulateSignPeer } = signMock;
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { signKeys } = real<typeof SignApi>('api/sign');
const { BORROWER_QUESTIONS } = real<typeof Questions>('domain/safetyQuestions');
const { registerTestIdentityHost, getTestIdentityOpenId } = real<typeof TestIdentity>('lib/testIdentity');
const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');

const ROUTE = { path: 'features/sign/shared/SignRoute', name: 'SignRoute' };
const { borrowerFirst, borrowerAgain, borrowerStopped, borrowerReady }: Record<string, number> = SIGN_SEED_IDS;
type Client = InstanceType<typeof query.QueryClient>;

let clients: Client[] = [];
const newClient = () => {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 3_000 } } });
  clients.push(client);
  return client;
};
const sent = (client: Client, id: number) => client.getMutationCache().findAll({ mutationKey: signKeys.request(id) }).length;
const stored = (id: number) => getNegotiateContract(id, getDevFlags())!;
const toastTexts = () => JSON.stringify(useToastStore.getState());
const primary = (screen: Screen) => screen.sheet()?.primary as { label: string; onPress: () => void };
const secondary = (screen: Screen) => screen.sheet()?.secondary as { label: string; onPress: () => void };
const moved = (id: number, pathname: string) => ({ how: 'replace', to: { pathname, params: { id: String(id) } } });

const [ASKED, FORWARD, REPAY] = BORROWER_QUESTIONS;
const radio = (screen: Screen, label: string) => screen.parts('Pressable').find((part) => part.accessibilityLabel === label);
const choose = (screen: Screen, label: string) => screen.run(radio(screen, label)!.onPress as () => void);

async function openSafety(id = borrowerFirst, client = newClient()) {
  const screen = await openScreen(ROUTE, { contractId: id }, client);
  assert.ok(await screen.until(() => screen.button('서명하기') !== undefined));
  return { screen, client };
}

async function openSigning(client = newClient()) {
  const screen = await openScreen(ROUTE, { contractId: borrowerReady }, client);
  assert.ok(await screen.until(() => screen.has('이자 없이 빌려요')));
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
  return { screen, client };
}

let hostStop: (() => void) | null = null;

test.beforeEach(() => {
  resetNegotiateMock();
  useToastStore.setState(useToastStore.getInitialState());
});
test.afterEach(async () => {
  // 끝난 요청이 저장소를 비운 뒤에 값을 남기면(타이머 5분) 시험이 끝나지 않는다. 보낸 요청이 다 끝난 뒤 닫는다
  for (let i = 0; i < 100 && clients.some((client) => client.isMutating() > 0); i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  clients = [];
  await closeScreens();
  hostStop?.();
  hostStop = null;
  useDevState.setState({
    networkError: false,
    safetyReplyLost: false,
    reopenReplyLost: false,
    counterUsedUp: false,
    signUnavailable: false,
    signHashMismatch: false,
    signIdentityMismatch: false,
    signReplyLost: false,
    signRequestLost: false,
  });
});

// ─── s1, s5 안전 확인 ───

test('s1, s5: 빌리는 사람 질문 3개, 갚는 일정, 형광 두 줄, 받는 사람의 알아둘 것', async () => {
  const { screen } = await openSafety();
  assert.equal(screen.parts('ContextBand')[0].line, '30만 원 빌리는 약속');
  for (const { title } of BORROWER_QUESTIONS) assert.ok(screen.has(title));
  assert.ok(screen.has('2월 15일부터 10만 원씩 3번'));
  assert.ok(screen.has('1, 2번에 「네」면 서명을 멈춰요'));
  assert.ok(screen.has('3번 「잘 모르겠어요」면 다시 협상해요'));
  const rows = screen.parts('Row').map((part) => [part.title, part.sub]);
  assert.deepEqual(rows.slice(-2), [
    ['24시간 안에 안 오면', '자동으로 취소돼요'],
    ['차용증은 받은 뒤에', '30만 원이 들어오면 내려받아요'],
  ]);
  assert.equal(screen.canPress('서명하기'), false);
});

test('셋째 질문은 「네」가 통과다. 다 고르면 한 번 보내고 원문 화면', async () => {
  const { screen, client } = await openSafety();
  await choose(screen, ASKED.no);
  await choose(screen, FORWARD.no);
  assert.equal(screen.canPress('서명하기'), false);
  await choose(screen, REPAY.yes);
  assert.equal(screen.sheet(), undefined);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => screen.button('원문 보고 서명하기') !== undefined));
  assert.equal(sent(client, borrowerFirst), 1);
  assert.equal(stored(borrowerFirst).mySafetyCheck, 'PASS');
});

test('1, 2번 「네」는 a1 → 「멈추기」로 끝내고 도움받을 곳(F4m 자리), 「답 다시 고르기」는 그 답만 비운다', async () => {
  const { screen, client } = await openSafety();
  await choose(screen, REPAY.yes);
  await choose(screen, FORWARD.yes);
  assert.equal(screen.sheet()?.title, '이 답이면 서명을 멈춰요');
  assert.equal(screen.sheet()?.body, '경찰 112, 금융감독원 1332를 알려 드려요.\n도윤님에게는 이유를 알리지 않아요.');
  await screen.run(secondary(screen).onPress);
  assert.equal(radio(screen, FORWARD.yes)?.['aria-checked'], false);
  assert.equal(radio(screen, REPAY.yes)?.['aria-checked'], true);
  assert.equal(sent(client, borrowerFirst), 0);
  await choose(screen, ASKED.yes);
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.has('112')));
  assert.deepEqual([stored(borrowerFirst).endReason, stored(borrowerFirst).endedByRole], ['SAFETY_STOP', 'BORROWER']);
});

test('셋째 「잘 모르겠어요」는 a4 → 다시 협상(API-CTR-21) 하나만 보내고 협상 화면으로. 안전 확인은 보내지 않는다', async () => {
  const { safetyCheck } = signMock;
  let checks = 0;
  (signMock as { safetyCheck: unknown }).safetyCheck = (...args: Parameters<typeof safetyCheck>) => {
    checks += 1;
    return safetyCheck(...args);
  };
  try {
    const { screen, client } = await openSafety();
    await choose(screen, ASKED.no);
    await choose(screen, FORWARD.no);
    await choose(screen, REPAY.unsure);
    assert.equal(screen.sheet()?.title, '합의를 풀고 다시 협상해요');
    assert.equal(screen.sheet()?.body, '3차 합의안이 풀리고, 고친 조건을 도윤님께 다시 보내요. 서명은 새로 합의한 뒤에 해요.');
    // 「그대로 두기」는 보내지 않고 그 답만 비운다
    await screen.run(secondary(screen).onPress);
    assert.equal(sent(client, borrowerFirst), 0);
    assert.equal(radio(screen, REPAY.unsure)?.['aria-checked'], false);
    assert.equal(screen.canPress('서명하기'), false);
    await choose(screen, REPAY.unsure);
    const { onPress } = primary(screen);
    await screen.run(() => {
      onPress();
      onPress();
    });
    assert.ok(await screen.until(() => screen.navigations.length > 0));
    assert.deepEqual(screen.navigations, [moved(borrowerFirst, '/contract/[id]/negotiate')]);
    assert.equal(sent(client, borrowerFirst), 1);
    assert.equal(checks, 0);
    assert.deepEqual([stored(borrowerFirst).status, stored(borrowerFirst).turnRole], ['NEGOTIATING', 'BORROWER']);
    assert.equal(toastTexts().includes('합의를 풀었어요'), false);
  } finally {
    (signMock as { safetyCheck: unknown }).safetyCheck = safetyCheck;
  }
});

test('다시 협상이 닿지 않았으면 답이 남고, 「서명하기」는 안전 확인이 아니라 a4 를 다시 띄운다', async () => {
  const { reopen } = signMock;
  (signMock as { reopen: unknown }).reopen = () => {
    throw { code: 'NETWORK_ERROR', message: '인터넷 연결을 확인해 주세요.', status: 0 };
  };
  try {
    const { screen, client } = await openSafety();
    await choose(screen, ASKED.no);
    await choose(screen, FORWARD.no);
    await choose(screen, REPAY.unsure);
    await screen.run(primary(screen).onPress);
    assert.ok(await screen.until(() => toastTexts().includes('응답을 받지 못했어요')));
    assert.ok(await screen.until(() => screen.canPress('서명하기')));
    assert.equal(screen.sheet(), undefined);
    await screen.press('서명하기');
    assert.equal(screen.sheet()?.title, '합의를 풀고 다시 협상해요');
    assert.equal(sent(client, borrowerFirst), 1);
    assert.equal(stored(borrowerFirst).mySafetyCheck, 'NONE');
  } finally {
    (signMock as { reopen: unknown }).reopen = reopen;
  }
});

test('멈추기가 닿지 않아 「네」가 남은 채 셋째 「잘 모르겠어요」를 고르면 다시 협상이 아니라 멈춤이 먼저다', async () => {
  const { safetyCheck } = signMock;
  (signMock as { safetyCheck: unknown }).safetyCheck = () => {
    throw { code: 'NETWORK_ERROR', message: '인터넷 연결을 확인해 주세요.', status: 0 };
  };
  try {
    for (const { yes } of [ASKED, FORWARD]) {
      useToastStore.setState(useToastStore.getInitialState());
      const { screen } = await openSafety();
      await choose(screen, yes);
      await screen.run(primary(screen).onPress);
      assert.ok(await screen.until(() => toastTexts().includes('응답을 받지 못했어요')));
      assert.ok(await screen.until(() => screen.canPress('약속 취소')));
      assert.equal(radio(screen, yes)?.['aria-checked'], true);
      await choose(screen, REPAY.unsure);
      assert.equal(screen.sheet()?.title, '이 답이면 서명을 멈춰요');
      // 「답 다시 고르기」는 통과하지 않는 두 답을 모두 비운다. 그 뒤에 고른 「잘 모르겠어요」는 다시 협상
      await screen.run(secondary(screen).onPress);
      assert.equal(radio(screen, yes)?.['aria-checked'], false);
      await choose(screen, REPAY.unsure);
      assert.equal(screen.sheet()?.title, '합의를 풀고 다시 협상해요');
      await closeScreens();
    }
    assert.equal(stored(borrowerFirst).status, 'SIGNING');
  } finally {
    (signMock as { safetyCheck: unknown }).safetyCheck = safetyCheck;
  }
});

const UNSURE_BLOCKED = '역제안을 5번 다 써서 다시 협상할 수 없어요. 갚을 자신이 없으면 서명하지 말고 약속을 취소해 주세요';

test('역제안을 다 썼으면 「다시 협상해요」 줄이 없고, 「잘 모르겠어요」는 알림창 없이 까닭과 약속 취소를 알리고 「서명하기」를 끈다', async () => {
  useDevState.setState({ counterUsedUp: true });
  const { screen, client } = await openSafety();
  assert.ok(screen.has('1, 2번에 「네」면 서명을 멈춰요'));
  assert.equal(screen.has('다시 협상해요'), false);
  await choose(screen, ASKED.no);
  await choose(screen, FORWARD.no);
  await choose(screen, REPAY.unsure);
  assert.equal(screen.sheet(), undefined);
  assert.ok(screen.has(UNSURE_BLOCKED));
  assert.equal(screen.button('서명하기')?.accessibilityHint, UNSURE_BLOCKED);
  assert.equal(screen.canPress('서명하기'), false);
  assert.equal(screen.canPress('약속 취소'), true);
  await choose(screen, REPAY.yes);
  assert.equal(screen.has('역제안을 5번 다 써서'), false);
  assert.equal(screen.canPress('서명하기'), true);
  assert.equal(sent(client, borrowerFirst), 0);
  // 안내한 대로 약속을 취소할 수 있다
  await choose(screen, REPAY.unsure);
  await screen.press('약속 취소');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual([stored(borrowerFirst).endReason, stored(borrowerFirst).endedByRole], ['QUIT', 'BORROWER']);
});

test('안전 확인 응답을 못 받아도 다시 보내지 않고 다시 읽은 상세로 원문 화면', async () => {
  useDevState.setState({ safetyReplyLost: true });
  const { screen, client } = await openSafety(borrowerAgain);
  assert.equal(screen.has(ASKED.title), false);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => screen.button('원문 보고 서명하기') !== undefined));
  assert.equal(sent(client, borrowerAgain), 1);
});

test('서명 전 「약속 취소」 a2 글과 취소 뒤 협상 종료', async () => {
  const { screen } = await openSafety();
  await screen.press('약속 취소');
  assert.equal(screen.sheet()?.body, '취소하면 협상이 끝나요.\n차용증은 만들어지지 않아요.');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual([stored(borrowerFirst).endReason, stored(borrowerFirst).endedByRole], ['QUIT', 'BORROWER']);
});

test('멈춘 협상을 다시 열면 도움받을 곳', async () => {
  const screen = await openScreen(ROUTE, { contractId: borrowerStopped }, newClient());
  assert.ok(await screen.until(() => screen.has('112') && screen.has('1332')));
  assert.equal(screen.navigations.length, 0);
});

// ─── s2~s4 원문과 서명 ───

test('s2 요약은 박도윤님이 이하린님에게, s3 원문의 채무자와 손서명칸은 이하린', async () => {
  const { screen } = await openSigning();
  const summary = screen.parts('View').map((part) => part.accessibilityLabel).filter((label) => typeof label === 'string' && label.includes('이자 없이'));
  assert.deepEqual(summary, ['박도윤님이 이하린님에게 30만 원, 이자 없이 빌려요']);
  assert.ok(screen.has('채무자 이하린'));
  assert.ok(screen.has('채권자 박도윤'));
  assert.ok(screen.has('내 서명 차례'));
});

test('서명하면 s6, 도윤님이 서명하면 문서번호를 알리고 돈 기다림(F4i)으로. 두 번 눌러도 한 번만 저장', async () => {
  const identity = identityHost();
  hostStop = identity.stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  const { onPress } = screen.button(VERIFY) as { onPress: () => void };
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  assert.equal(sent(client, borrowerReady), 1);
  assert.equal(identity.host.opened, 1);
  assert.deepEqual(stored(borrowerReady).document?.signatures.map((item) => item.role), ['BORROWER']);
  assert.deepEqual(
    screen.parts('Row').map((part) => [part.title, part.right]),
    [['이하린 서명', 'check'], ['박도윤 서명', 'wait']],
  );
  // 기다리는 중 상대가 서명하면 띠를 3초 보이고 넘어간다. 그동안 약속 취소는 잠긴다
  simulateSignPeer(borrowerReady, 'sign', getDevFlags());
  assert.ok(await screen.until(() => screen.parts('NoticeBar').length > 0, 8_000));
  assert.equal(screen.parts('NoticeBar')[0].text, '도윤님이 서명했어요');
  assert.equal(screen.canPress('약속 취소'), false);
  assert.deepEqual(screen.parts('Row').map((part) => part.right), ['check', 'check']);
  assert.equal(screen.navigations.length, 0);
  assert.ok(await screen.until(() => screen.navigations.length > 0, 5_000));
  assert.deepEqual(screen.navigations, [moved(borrowerReady, '/contract/[id]/fund')]);
  assert.ok(toastTexts().includes('차용증을 만들었어요'));
  assert.ok(toastTexts().includes('문서번호 L-20261119-0042'));
});

test('띠의 「바로 보기」는 기다리지 않고 돈 기다림으로. 열려 있던 약속 취소 알림창은 거둔다', async () => {
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  await screen.press('약속 취소');
  simulateSignPeer(borrowerReady, 'sign', getDevFlags());
  assert.ok(await screen.until(() => screen.parts('NoticeBar').length > 0, 8_000));
  assert.equal(screen.sheet(), undefined);
  await screen.run(screen.parts('NoticeBar')[0].onPress as () => void);
  assert.ok(await screen.until(() => screen.navigations.length > 0, 500));
  assert.deepEqual(screen.navigations, [moved(borrowerReady, '/contract/[id]/fund')]);
});

test('띠를 보는 동안 다른 화면에 가려지면 넘기지 않고, 돌아오면 한 번만 넘기고 한 번만 알린다', async () => {
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  const toasts = watchToasts();
  simulateSignPeer(borrowerReady, 'sign', getDevFlags());
  assert.ok(await screen.until(() => screen.parts('NoticeBar').length > 0, 8_000));
  await screen.run(() => setFocused(false));
  await screen.wait(3_600);
  assert.equal(screen.navigations.length, 0);
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(1_000);
  toasts.stop();
  assert.deepEqual(screen.navigations, [moved(borrowerReady, '/contract/[id]/fund')]);
  assert.deepEqual(toasts.messages, ['차용증을 만들었어요']);
});

test('띠를 보는 동안 휴대폰 시계가 뒤로 가도 제때 넘어간다', async () => {
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  simulateSignPeer(borrowerReady, 'sign', getDevFlags());
  assert.ok(await screen.until(() => screen.parts('NoticeBar').length > 0, 8_000));
  const clock = Date.now;
  Date.now = () => clock() - 60_000;
  try {
    assert.ok(await screen.until(() => screen.navigations.length > 0, 4_500));
  } finally {
    Date.now = clock;
  }
});

test('비대면 계약도, 도윤님이 먼저 서명한 때도 체결되면 돈 기다림으로', async () => {
  hostStop = identityHost().stop;
  changeStoredContract(borrowerReady, getDevFlags(), Date.now(), (detail) => ({ ...detail, method: 'INVITE' }) as typeof detail);
  simulateSignPeer(borrowerReady, 'sign', getDevFlags());
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(stored(borrowerReady).status, 'CONCLUDED');
  assert.deepEqual(screen.navigations, [moved(borrowerReady, '/contract/[id]/fund')]);
});

test('체결 뒤에 서명 주소를 새로 열면 토스트 없이 약속 상세로', async () => {
  simulateSignPeer(borrowerReady, 'sign', getDevFlags());
  changeStoredContract(borrowerReady, getDevFlags(), Date.now(), (detail) => ({ ...detail, status: 'CONCLUDED', myAction: 'WAIT_MONEY' }) as typeof detail);
  const screen = await openScreen(ROUTE, { contractId: borrowerReady }, newClient());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [moved(borrowerReady, '/contract/[id]')]);
  assert.equal(toastTexts().includes('차용증을 만들었어요'), false);
});

test('s6 「약속 취소」는 a2(s6) 글', async () => {
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  await screen.press('약속 취소');
  assert.equal(screen.sheet()?.body, '도윤님이 서명하기 전이라 취소할 수 있어요.\n협상이 끝나고 먼저 한 서명은 효력이 없어요.\n차용증은 만들어지지 않아요.');
  assert.deepEqual([primary(screen).label, secondary(screen).label], ['약속 취소하기', '계속 기다리기']);
});

test('저장 실패: 503 은 알림창 뒤 같은 인증으로 한 번 더, 응답 유실은 다시 보내지 않고 s6', async () => {
  useDevState.setState({ signUnavailable: true });
  const identity = identityHost();
  hostStop = identity.stop;
  const first = await openSigning();
  await toVerify(first.screen);
  await first.screen.press(VERIFY);
  assert.ok(await first.screen.until(() => first.screen.sheet()?.title === '지금 서명을 마치지 못했어요'));
  useDevState.setState({ signUnavailable: false, signReplyLost: true });
  await first.screen.run(primary(first.screen).onPress);
  assert.ok(await first.screen.until(() => bubbleTitle(first.screen).includes('서명을 기다려요')));
  assert.equal(identity.host.opened, 1);
  assert.equal(sent(first.client, borrowerReady), 2);
  assert.equal(first.screen.sheet(), undefined);
});

test('504 는 결과 모름: 바로 알림창을 띄우지 않고 다시 읽은 뒤 내 서명이 없을 때만 띄운다', async () => {
  const { sign } = signMock;
  (signMock as { sign: unknown }).sign = () => {
    throw { code: 'UPSTREAM_UNAVAILABLE', message: '', status: 504 };
  };
  hostStop = identityHost().stop;
  try {
    const { screen, client } = await openSigning();
    await toVerify(screen);
    await screen.press(VERIFY);
    await screen.wait(800);
    assert.equal(screen.sheet(), undefined);
    assert.equal(screen.canPress(VERIFY), false);
    assert.ok(await screen.until(() => screen.sheet()?.title === '지금 서명을 마치지 못했어요', 6_000));
    assert.equal(sent(client, borrowerReady), 1);
  } finally {
    (signMock as { sign: unknown }).sign = sign;
  }
});

test('원문이 바뀌었으면 처음부터 다시 읽고, 전 스크롤 자리로 끝까지 읽음을 판단하지 않는다', async () => {
  useDevState.setState({ signHashMismatch: true });
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => toastTexts().includes('원문이 바뀌었어요')));
  assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
  assert.equal(consents(screen).every((part) => (part.accessibilityState as { checked: boolean }).checked === false), true);
  useDevState.setState({ signHashMismatch: false });
  await layout(screen);
  await draw(screen);
  await checkBoth(screen);
  assert.equal(screen.canPress(SIGN), false);
  await scrollTo(screen, 2_000);
  assert.equal(screen.canPress(SIGN), true);
});

test('앱으로 돌아와 다시 읽은 원문의 지문이 바뀌어 있으면 끝까지 읽음, 서명, 체크를 비운다', async () => {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 }, mutations: { gcTime: 3_000 } } });
  clients.push(client);
  const { screen } = await openSigning(client);
  await fillAll(screen);
  assert.equal(screen.canPress(SIGN), true);
  const { restore } = replaceOriginal();
  try {
    await screen.run(() => query.focusManager.setFocused(false));
    await screen.run(() => query.focusManager.setFocused(true));
    assert.ok(await screen.until(() => toastTexts().includes('원문이 바뀌었어요')));
    assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
    assert.equal(screen.canPress(SIGN), false);
    assert.equal(screen.parts('Path').length, 0);
    assert.equal(consents(screen).some((part) => (part.accessibilityState as { checked: boolean }).checked), false);
  } finally {
    query.focusManager.setFocused(undefined);
    restore();
  }
});

test('본인 아님(IDENTITY_MISMATCH)이면 a3', async () => {
  useDevState.setState({ signIdentityMismatch: true });
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.sheet()?.title === '본인 확인이 안 됐어요'));
  assert.equal(stored(borrowerReady).myAction, 'SIGN');
});

test('서명하려는 사이 도윤님이 먼저 취소했거나 기한이 지났으면 저장되지 않고 끝난 것을 알린다', async () => {
  hostStop = identityHost().stop;
  for (const reason of ['QUIT', 'EXPIRED'] as const) {
    resetNegotiateMock();
    const { screen } = await openSigning();
    await toVerify(screen);
    changeStoredContract(borrowerReady, getDevFlags(), Date.now(), (detail) => ended(detail, reason, reason === 'QUIT' ? 'LENDER' : null, new Date().toISOString()));
    await screen.press(VERIFY);
    assert.ok(await screen.until(() => screen.sheet()?.title === '협상이 끝났어요'), reason);
    assert.equal(screen.sheets().filter((sheet) => sheet.visible).length, 1);
    await screen.run(primary(screen).onPress);
    assert.deepEqual(screen.navigations, [moved(borrowerReady, '/contract/[id]/negotiate')]);
    await closeScreens();
  }
});

test('인증 창이 열린 채 화면을 떠나면 이 화면이 연 창을 닫고 서명을 보내지 않는다', async () => {
  hostStop = registerTestIdentityHost();
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.notEqual(getTestIdentityOpenId(), 0);
  await closeScreens();
  assert.equal(getTestIdentityOpenId(), 0);
  assert.equal(sent(client, borrowerReady), 0);
});

test('도윤님이 합의를 풀면 알리고 협상 화면으로', async () => {
  const { screen } = await openSigning();
  simulateSignPeer(borrowerReady, 'reopen', getDevFlags());
  assert.ok(await screen.until(() => screen.navigations.length > 0, 7_000));
  assert.ok(toastTexts().includes('도윤님이 합의를 풀었어요'));
  assert.deepEqual(screen.navigations, [moved(borrowerReady, '/contract/[id]/negotiate')]);
});

test('「네」와 「잘 모르겠어요」가 함께 있어도 「잘 모르겠어요」는 보내지 않고 멈춘다(멈추기 실패 뒤 바꿈, 역제안을 다 써 a4 가 없을 때)', async () => {
  const { safetyCheck } = signMock;
  const bodies: SafetyCheckRequest[] = [];
  (signMock as { safetyCheck: unknown }).safetyCheck = (...args: Parameters<typeof safetyCheck>) => {
    bodies.push(args[1]);
    return safetyCheck(...args);
  };
  const { offerId } = stored(borrowerFirst).latestOffer!;
  const onlyStop = { offerId, answers: [{ questionCode: ASKED.code, answer: 'YES' as const }] };
  try {
    // 멈추기를 보내지 못해 「네」가 남은 뒤 셋째 질문을 「잘 모르겠어요」로
    const { screen } = await openSafety();
    await choose(screen, ASKED.yes);
    useDevState.setState({ networkError: true });
    await screen.run(primary(screen).onPress);
    assert.ok(await screen.until(() => screen.sheet()?.title === '불러오지 못했어요'));
    useDevState.setState({ networkError: false });
    await screen.run(primary(screen).onPress);
    assert.ok(await screen.until(() => screen.canPress('약속 취소')));
    await choose(screen, REPAY.unsure);
    assert.equal(screen.sheet()?.title, '이 답이면 서명을 멈춰요');
    await screen.run(primary(screen).onPress);
    assert.ok(await screen.until(() => screen.has('112')));
    assert.deepEqual(bodies, [onlyStop]);
    await screen.close();

    resetNegotiateMock();
    useDevState.setState({ counterUsedUp: true });
    const blocked = await openSafety();
    await choose(blocked.screen, REPAY.unsure);
    await choose(blocked.screen, ASKED.yes);
    await blocked.screen.run(primary(blocked.screen).onPress);
    assert.ok(await blocked.screen.until(() => blocked.screen.has('112')));
    assert.deepEqual(bodies, [onlyStop, onlyStop]);
  } finally {
    (signMock as { safetyCheck: unknown }).safetyCheck = safetyCheck;
  }
});
