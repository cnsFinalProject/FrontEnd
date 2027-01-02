// 7m 새 차용증 서명을 보내기 직전 확인(helper/shared/hooks/usePaperSign)을 실제 화면과 목업으로 돌려 본다. 주인 탁유진(27번)
// 저장된 것을 또 보내지 않는지, 결과를 모르면 먼저 읽는지, 계정이 바뀌면 보내지 않는지. 나머지 7m 은 change/shared/ReceivedChangeRoute.test.ts, 여러 장은 borrower/BatchSign/BatchSign.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as BundleReceivedMock from '../../../../api/mock/fixtures/bundleReceived.ts';
import { closeScreens, openScreen, query, real } from '../../../connect/shared/testing/renderScreen.ts';
import { identityHost, layout, type Screen, scrollTo, SIGN, VERIFY, watchToasts } from '../../../sign/shared/testing/signing.ts';

type Fn = (...args: unknown[]) => unknown;
const receivedMock = real<typeof BundleReceivedMock & Record<string, Fn>>('api/mock/fixtures/bundleReceived');
const changeMock = real<{ setMockMySignature: Fn; undoMockAccept: Fn; answerMockChange: Fn; lastMockChange: (id: number) => { changeId: number } | null }>('api/mock/fixtures/change');
const changeApi = real<Record<'getChangePaper', Fn>>('api/change');
const identityApi = real<Record<'startIdentityVerification', Fn>>('lib/identity');
const session = real<{ sessionGeneration: () => number }>('lib/session');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => Error }>('api/client');

const ROUTE = { path: 'features/change/shared/ReceivedChangeRoute', name: 'ReceivedChangeRoute' };
const { RECEIVED_CONTRACT_ID: ID, setReceivedScenario } = receivedMock;
const PAPER = '제1조 (차용일과 지급)';
const RETRY = '지금 서명을 마치지 못했어요';
const REREAD = '불러오지 못했어요';
/** 서명한 뒤의 안내(signedCopy) */
const SIGNED = '서명했어요';
const originals = [receivedMock, changeApi, identityApi, session].map((module) => [module, { ...module }] as const);
let stops: (() => void)[] = [];

type SheetProps = { title: string; primary: { onPress: () => void; busy?: boolean } };
const sheet = (screen: Screen) => screen.sheet() as SheetProps | undefined;
/** 「다시 시도」가 뜨고, 앞 요청이 다 끝나 눌리는 때 */
const canRetry = (screen: Screen) => screen.until(() => sheet(screen)?.title === RETRY && !sheet(screen)?.primary.busy, 10_000);
const isSigned = (screen: Screen) => (screen.parts('Row') as { title: string }[]).some((row) => row.title === '수락하고 서명했어요');
/** 보낸 횟수를 세고, 첫 번째는 저장하지 않고 오류를 준다 */
function failFirst(code: string, also?: () => void) {
  const { mockSignChangePaper } = receivedMock;
  const calls: unknown[][] = [];
  Object.assign(receivedMock, {
    mockSignChangePaper: (...args: unknown[]) => {
      calls.push(args);
      if (calls.length > 1) return (mockSignChangePaper as Fn)(...args);
      also?.();
      throw apiError(code, '', code === 'TIMEOUT' ? 0 : 409);
    },
  });
  return calls;
}
const signElsewhere = () => changeMock.setMockMySignature(ID, { role: 'LENDER', signedAt: '2027-02-11T00:20:00Z' });

/** s4 를 열고 끝까지 읽어 s4c 까지 */
async function openVerify() {
  const { host, stop } = identityHost();
  stops.push(stop);
  setReceivedScenario('7m-sign');
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  const screen = await openScreen(ROUTE, { contractId: ID, requestId: undefined }, client);
  assert.ok(await screen.until(() => Boolean(screen.button('원문 보고 서명하기'))));
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has(PAPER)));
  await layout(screen);
  await scrollTo(screen, 2_000);
  await screen.press(SIGN);
  assert.ok(await screen.until(() => screen.has('서명 저장 전에 본인 확인해요')));
  return { screen, host, client };
}

test.afterEach(async () => {
  await closeScreens();
  for (const stop of stops) stop();
  stops = [];
  for (const [module, original] of originals) Object.assign(module, original);
  setReceivedScenario('7m');
});

test('「다시 시도」를 띄운 사이 저장됨: 누르면 먼저 읽고 다시 보내지 않는다', async () => {
  const calls = failFirst('TIMEOUT');
  const { screen } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await canRetry(screen));
  signElsewhere();
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => isSigned(screen), 10_000));
  assert.equal(calls.length, 1);
  assert.notEqual(sheet(screen)?.title, RETRY);
});

test('「다시 시도」가 떴는데 앞 요청이 아직 끝나지 않음: 버튼이 도는 동안은 눌러도 보내지 않고, 끝나면 한 번에 눌린다', async () => {
  const calls = failFirst('TIMEOUT');
  const { screen, client } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await canRetry(screen));
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await screen.run(() => void client.getMutationCache().build(client, { mutationKey: ['sign', 'request', ID], mutationFn: () => gate }).execute(undefined));
  assert.ok(await screen.until(() => sheet(screen)?.primary.busy === true));
  await screen.run(() => sheet(screen)?.primary.onPress());
  await screen.wait(500);
  assert.equal(calls.length, 1);
  release();
  assert.ok(await canRetry(screen));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => isSigned(screen), 10_000));
  assert.equal(calls.length, 2);
});

test('저장됐는데 응답도 다시 읽기도 실패: 다시 읽히면 묻지 않고 서명함', async () => {
  const { receivedStoryContract } = receivedMock;
  const calls = failFirst('TIMEOUT', () => {
    signElsewhere();
    // 약속 상세(API-CTR-02)를 읽지 못함
    Object.assign(receivedMock, {
      receivedStoryContract: () => {
        throw apiError('NETWORK_ERROR', '', 0);
      },
    });
  });
  const { screen } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sheet(screen)?.title === REREAD, 10_000));
  Object.assign(receivedMock, { receivedStoryContract });
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => isSigned(screen), 10_000));
  assert.equal(calls.length, 1);
});

test('서버가 이미 서명했다고 하는데 상세는 계속 내 차례: 서명함으로 보고 또 보내지 않는다', async () => {
  const calls = failFirst('ALREADY_SIGNED');
  const { screen } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => isSigned(screen), 10_000));
  assert.equal(calls.length, 1);
  assert.equal(screen.button(VERIFY), undefined);
  assert.equal(sheet(screen)?.title, SIGNED);
});

test('INVALID_STATE 로 거절됐는데 실은 이미 서명돼 있고 상세만 늦음: 약속을 다시 읽어 알고, 또 보내지 않는다', async () => {
  const toasts = watchToasts();
  stops.push(toasts.stop);
  // 실패 직후 다시 읽기(0.3초)에는 아직 내 차례이고, 2초 뒤 다시 읽기에는 서명이 보인다
  const calls = failFirst('INVALID_STATE', () => void setTimeout(signElsewhere, 1_000));
  const { screen } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => isSigned(screen), 4_500));
  assert.equal(calls.length, 1);
  assert.deepEqual(toasts.messages, []);
  assert.equal(sheet(screen)?.title, SIGNED, '옛 이름(ALREADY_SIGNED)과 같은 안내');
});

test('INVALID_STATE 뒤 2초를 기다리는 사이 화면을 떠남: 다시 보내지도, 알리지도, 저장된 것으로 적지도 않는다', async () => {
  const toasts = watchToasts();
  stops.push(toasts.stop);
  const calls = failFirst('INVALID_STATE');
  const { screen, client } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => calls.length === 1 && client.isMutating() === 0));
  await screen.close();
  await new Promise((resolve) => setTimeout(resolve, 2_500));
  assert.equal(calls.length, 1);
  assert.deepEqual(toasts.messages, []);
  assert.deepEqual(screen.navigations, []);
  assert.equal(client.getQueryData(['sign', 'saved', ID]), undefined);
});

test('INVALID_STATE 뒤 2초를 기다리는 사이 새 차용증이 다시 생김: 옛 장의 서명으로 보지 않고, 새 장을 끝까지 읽어야 보낸다', async () => {
  const calls = failFirst('INVALID_STATE', () => {
    signElsewhere();
    setTimeout(acceptAgain, 100);
  });
  const { screen, client } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => calls.length === 1 && !screen.has('서명 저장 전에 본인 확인해요'), 10_000));
  await screen.wait(2_500);
  assert.equal(isSigned(screen), false);
  assert.notEqual(sheet(screen)?.title, SIGNED);
  assert.equal(client.getQueryData(['sign', 'saved', ID]), undefined);
  assert.equal(calls.length, 1, '저절로 다시 보내지 않는다');
  if (!screen.has(PAPER)) await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has(PAPER)));
  assert.equal(screen.canPress(SIGN), false);
});

test('INVALID_STATE 이고 다시 읽어도 내 서명이 없음: 저장된 것으로 보지 않는다. 새로 인증해도 보내기 전에 먼저 읽는다', async () => {
  const toasts = watchToasts();
  stops.push(toasts.stop);
  const calls = failFirst('INVALID_STATE');
  const { screen, host, client } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => toasts.messages.length === 1 && screen.canPress(VERIFY), 10_000));
  assert.equal(isSigned(screen), false);
  assert.equal(client.getQueryData(['sign', 'saved', ID]), undefined);
  signElsewhere();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => isSigned(screen), 10_000));
  assert.equal(host.opened, 2);
  assert.equal(calls.length, 1, '이미 저장된 장은 또 보내지 않는다');
});

test('인증 창이 떠 있는 사이 계정이 바뀌면 보내지 않는다', async () => {
  const { sessionGeneration } = session;
  const calls = failFirst('TIMEOUT');
  const { screen, host } = await openVerify();
  const { startIdentityVerification } = identityApi;
  let changed = false;
  identityApi.startIdentityVerification = async (...args) => {
    const outcome = await startIdentityVerification(...args);
    session.sessionGeneration = () => sessionGeneration() + 1;
    changed = true;
    return outcome;
  };
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => changed));
  await screen.wait(1_500);
  assert.equal(host.opened, 1);
  assert.equal(calls.length, 0);
});

/** 다른 기기에서 수락을 취소했다가 다시 수락함: 옛 장의 서명은 없어지고 수락한 때가 바뀐다 */
function acceptAgain() {
  const changeId = changeMock.lastMockChange(ID)?.changeId;
  changeMock.undoMockAccept(changeId);
  changeMock.answerMockChange(changeId, 'ACCEPTED', '2027-02-11T00:40:00Z');
}
const readAgain = async (screen: Screen) => {
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has(PAPER)));
  assert.equal(screen.canPress(SIGN), false, '끝까지 다시 읽어야 한다');
  await layout(screen);
  await scrollTo(screen, 2_000);
  await screen.press(SIGN);
  assert.ok(await screen.until(() => screen.has('서명 저장 전에 본인 확인해요')));
};

test('보낸 뒤 수락이 취소됐다가 다시 수락됨: 서명함으로 남지 않고, 다시 읽고 새로 서명할 수 있다', async () => {
  const { mockSignChangePaper } = receivedMock;
  let calls = 0;
  Object.assign(receivedMock, {
    mockSignChangePaper: (...args: unknown[]) => {
      calls += 1;
      const result = (mockSignChangePaper as Fn)(...args);
      if (calls === 1) acceptAgain();
      return result;
    },
  });
  const { screen } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => calls === 1 && screen.canPress('원문 보고 서명하기'), 10_000));
  assert.equal(isSigned(screen), false);
  assert.equal(sheet(screen), undefined);
  await readAgain(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => isSigned(screen), 10_000));
  assert.equal(calls, 2);
});

for (const at of ['원문을 다 읽음', '본인 확인'])
  test(`${at}에서 다시 수락됨(판 번호는 같음): 끝까지 읽음을 비우고 원문부터`, async () => {
    const calls = failFirst('TIMEOUT');
    const { screen, client } = await openVerify();
    if (at !== '본인 확인') await screen.run(() => (screen.button('원문으로 돌아가기') as { onPress: () => void }).onPress());
    assert.ok(await screen.until(() => at === '본인 확인' || screen.canPress(SIGN)));
    acceptAgain();
    let papers = 0;
    const { getChangePaper } = changeApi;
    changeApi.getChangePaper = (...args) => {
      papers += 1;
      return getChangePaper(...args);
    };
    // 상세만 새로 읽힘. 원문은 이 화면이 다시 받는다
    await screen.run(() => client.refetchQueries({ queryKey: ['contracts', 'detail', ID] }));
    assert.ok(await screen.until(() => !screen.has('서명 저장 전에 본인 확인해요') && papers > 0 && screen.has(PAPER) && !screen.canPress(SIGN)));
    assert.equal(papers, 1);
    assert.equal(calls.length, 0);
    await layout(screen);
    await scrollTo(screen, 2_000);
    assert.equal(screen.canPress(SIGN), true);
  });

test('보낸 뒤 응답을 받기 전에 계정이 바뀌면 「서명했어요」 안내를 띄우지 않는다', async () => {
  const { sessionGeneration } = session;
  const { mockSignChangePaper } = receivedMock;
  let calls = 0;
  Object.assign(receivedMock, {
    mockSignChangePaper: (...args: unknown[]) => {
      calls += 1;
      session.sessionGeneration = () => sessionGeneration() + 1;
      return (mockSignChangePaper as Fn)(...args);
    },
  });
  const { screen } = await openVerify();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => calls === 1));
  await screen.wait(1_000);
  assert.equal(sheet(screen), undefined);
});

test('새 차용증을 만드는 중에 볼 수 없게 되면(403, 404) 「다시 받기」를 보이고 저절로 다시 읽지 않는다. 잠깐 끊긴 것은 만드는 중 그대로', async () => {
  const { getChangePaper } = changeApi;
  for (const [code, status, stops] of [['NOT_PARTY', 403, true], ['DOCUMENT_NOT_FOUND', 404, true], ['NETWORK_ERROR', 0, false]] as const) {
    setReceivedScenario('7m-sign');
    changeApi.getChangePaper = () => Promise.reject(apiError('DOCUMENT_GENERATING', '', 409));
    const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
    const screen = await openScreen(ROUTE, { contractId: ID, requestId: undefined }, client);
    assert.ok(await screen.until(() => Boolean(screen.button('원문 보고 서명하기'))));
    await screen.press('원문 보고 서명하기');
    assert.ok(await screen.until(() => screen.has('원문을 만들고 있어요')), code);
    let reads = 0;
    changeApi.getChangePaper = () => {
      reads += 1;
      return Promise.reject(apiError(code, '', status));
    };
    assert.ok(await screen.until(() => reads > 0, 6_000));
    await screen.wait(50);
    assert.deepEqual([screen.has('원문을 받지 못했어요'), screen.has('원문을 만들고 있어요')], [stops, !stops], code);
    if (stops) {
      await screen.wait(3_600);
      assert.equal(reads, 1, code);
      changeApi.getChangePaper = getChangePaper;
      await screen.press('다시 받기');
    } else changeApi.getChangePaper = getChangePaper;
    assert.ok(await screen.until(() => screen.has(PAPER), 6_000), code);
    await screen.close();
  }
});
