// 갚는 중 변경(7a~7f, 7h, 7p) 화면 시험 도우미(시험 전용): 상황을 두고 주소의 갈래를 연다. 시계는 F4f 도우미의 가짜 시계를 쓴다. 주인 진성민(4.6.1)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Client from '../../../../api/client.ts';
import type * as StoryMock from '../../../../api/mock/fixtures/changeStory.ts';
import type * as HelperMock from '../../../../api/mock/fixtures/helper.ts';
import type * as DevState from '../../../../store/devState.ts';
import type { ChangeRequest, ContractDetail } from '../../../../types/index.ts';
import { closeScreens, real } from '../../../connect/shared/testing/renderScreen.ts';
import { contractKeys, newClient, openScreen, resetEachTest, type Screen } from '../../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { identityHost, layout, scrollTo, SIGN, VERIFY, watchToasts } from '../../../sign/shared/testing/signing.ts';

type Fn = (...args: unknown[]) => unknown;
export const story = real<typeof StoryMock & Record<string, Fn>>('api/mock/fixtures/changeStory');
export const changeMock = real<{ withMockChanges: (detail: ContractDetail) => ContractDetail; mockChangeHistory: Fn; putMockChangeStory: (id: number, changes: ChangeRequest[], opts: { ended?: boolean }) => void; lastMockChange: (id: number) => ChangeRequest | null; editMockChange: (id: number, patch: Partial<ChangeRequest>) => void; signMockPeer: (id: number) => void; setMockMySignature: Fn }>('api/mock/fixtures/change');
export const { apiError } = real<typeof Client>('api/client');
const { useDevState } = real<typeof DevState>('store/devState');

export const SEND_ID = story.CHANGE_SEND_CONTRACT_ID;
export const ANSWER_ID = story.CHANGE_ANSWER_CONTRACT_ID;
/** 상황이 처음부터 둔 요청: 7a, 7c 와 7b */
export const REQUEST_ID = story.CHANGE_STORY_REQUEST_ID;
export const ANSWER_REQUEST_ID = story.CHANGE_ANSWER_REQUEST_ID;
const helper = real<typeof HelperMock>('api/mock/fixtures/helper');
const assistant = real<{ mockHelperSource: (flags: DevState.DevFlags) => HelperMock.HelperSource }>('api/assistant');
/** 목업의 약속 상세와 회차(요청 없이 바로) */
export const source = () => assistant.mockHelperSource(useDevState.getState());
export const HELPER_ID = helper.HELPER_DOYUN_CONTRACT_ID;
const SEND = { path: 'features/change/borrower/SendChangeRoute', name: 'SendChangeRoute' };
const ANSWER = { path: 'features/change/shared/ReceivedChangeRoute', name: 'ReceivedChangeRoute' };

let stops: (() => void)[] = [];
let client = newClient();
/** 시험 파일마다 처음에 한 번 부른다 */
export function resetChangeTests(): void {
  resetEachTest();
  const original = { ...story };
  const originalChange = { ...changeMock };
  test.afterEach(() => {
    for (const stop of stops) stop();
    stops = [];
    Object.assign(story, original);
    Object.assign(changeMock, originalChange);
    helper.resetHelperMock();
    useDevState.getState().reset();
  });
}

export async function openChange(scenario: StoryMock.ChangeScenario, ready: (screen: Screen) => boolean, props: object = {}, path?: 'send' | 'review'): Promise<Screen> {
  await closeScreens();
  story.setChangeScenario(scenario);
  // 받은 쪽 주소(7b, 7e, 7h, 받은 요청의 7d)인지, 빌려준 사람의 약속(1092)인지
  const received = path ? path === 'review' : /^7[beh]|^7d-(lender|offer)/.test(scenario);
  const contractId = /^7[befp]|^7d-lender/.test(scenario) ? ANSWER_ID : SEND_ID;
  const requestId = !scenario.startsWith('7d') ? undefined : contractId === ANSWER_ID ? ANSWER_REQUEST_ID : REQUEST_ID;
  const base = received ? { contractId, requestId } : { contractId, requestId, type: 'SPLIT' };
  client = newClient();
  const screen = await openScreen(received ? ANSWER : SEND, { ...base, ...props }, client);
  assert.ok(await screen.until(() => ready(screen)), scenario);
  return screen;
}

/** 상황을 되돌리지 않고 같은 약속을 보낸 쪽(false)이나 받은 쪽(true) 주소로 다시 연다 */
export async function reopen(received: boolean, contractId = ANSWER_ID, requestId?: number): Promise<Screen> {
  await closeScreens();
  client = newClient();
  return openScreen(received ? ANSWER : SEND, { contractId, requestId, type: 'SPLIT' }, client);
}

/** 도우미가 보낸 요청이 있는 약속(s5 답 기다림, b8 내 서명 차례)을 7a 로 연다 */
export async function openHelperChange(scenario: 's5' | 'b8', ready: (screen: Screen) => boolean): Promise<Screen> {
  await closeScreens();
  helper.setMockHelperScenario(scenario);
  // 상황은 도우미가 마지막 실행을 읽을 때 만들어진다
  helper.mockAssistantLatest(false, source());
  const screen = await openScreen(SEND, { contractId: HELPER_ID, requestId: undefined, type: 'SPLIT' }, newClient());
  assert.ok(await screen.until(() => ready(screen)), scenario);
  return screen;
}

export async function rereadAll(screen: Screen): Promise<void> {
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  await screen.wait(1_000);
}
/** 보는 사이 볼 수 없음이 오면 감추고, 그 뒤 통신 오류에도 그대로 둔다. 새로 읽히면 다시 보인다. shown 은 약속 내용이 보이는지 */
export async function hidesWhenDenied(screen: Screen, shown: () => boolean, reread = false): Promise<void> {
  const hidden = () => title(screen) === '이 약속을 볼 수 없어요' && !shown();
  const recover = failReads('NOT_PARTY', 403);
  // 저절로 다시 읽지 않는 화면(7d)
  if (reread) await rereadAll(screen);
  await until(screen, hidden, 12_000);
  recover();
  const reconnect = failReads();
  await rereadAll(screen);
  assert.ok(hidden(), title(screen));
  reconnect();
  await rereadAll(screen);
  await until(screen, shown);
}
/** 목업 함수를 무엇으로 몇 번 불렀는지 */
export function spy(name: string): unknown[][] {
  const calls: unknown[][] = [];
  const before = story[name] as Fn;
  Object.assign(story, {
    [name]: (...args: unknown[]) => {
      calls.push(args);
      return before(...args);
    },
  });
  return calls;
}
/** 서명(API-CTR-22)이 처음 times 번 저장되지 않고 503 으로 끝난다. 보낸 본문들을 돌려준다 */
export function failSigns(times: number): { identityVerificationId: string }[] {
  const { mockStorySign } = story;
  const bodies: { identityVerificationId: string }[] = [];
  Object.assign(story, {
    mockStorySign: (...args: Parameters<typeof mockStorySign>) => {
      bodies.push(args[1]);
      if (bodies.length <= times) throw apiError('UPSTREAM_UNAVAILABLE', '', 503);
      return mockStorySign(...args);
    },
  });
  return bodies;
}
/** 「지금 서명을 마치지 못했어요」가 뜨고 「다시 시도」가 눌리는 때까지 */
export const untilRetry = (screen: Screen) => until(screen, () => title(screen) === '지금 서명을 마치지 못했어요' && sheet(screen)?.primary.busy !== true, 10_000);
/** 약속 다시 읽기가 실패한다(기본은 연결 끊김). 돌려준 함수를 부르면 다시 된다 */
export function failReads(code = 'NETWORK_ERROR', status = 0): () => void {
  const { changeStoryContract } = story;
  Object.assign(story, {
    changeStoryContract: () => {
      throw apiError(code, '', status);
    },
  });
  return () => void Object.assign(story, { changeStoryContract });
}
/** 변경 이력 읽기만 실패한다. 돌려준 함수를 부르면 다시 된다 */
export function failHistory(code = 'NETWORK_ERROR', status = 0): () => void {
  const { mockChangeHistory } = changeMock;
  Object.assign(changeMock, {
    mockChangeHistory: () => {
      throw apiError(code, '', status);
    },
  });
  return () => void Object.assign(changeMock, { mockChangeHistory });
}
/** 비교할 이력만 볼 수 없음이어도 제안과 버튼을 감추고, 그 뒤 통신 오류에도 그대로 둔다. 새로 읽히면 다시 보인다 */
export async function hidesWhenHistoryDenied(scenario: '7e' | '7h-again', code = 'NOT_PARTY', status = 403): Promise<void> {
  const hidden = (screen: Screen) => title(screen) === '이 약속을 볼 수 없어요' && screen.button('수락하기') === undefined;
  const recover = failHistory(code, status);
  const screen = await openChange(scenario, hidden);
  recover();
  const reconnect = failHistory();
  await rereadAll(screen);
  assert.ok(hidden(screen), title(screen));
  reconnect();
  await rereadAll(screen);
  await until(screen, () => screen.canPress('수락하기') && screen.has('지난 안에서 바뀐 곳'), 12_000);
}
/** 확인창을 연 채 답 기한을 넘긴 바로 그 순간(화면의 시계가 가기 전)에 누르면 보내지 않고 창을 닫는다 */
export async function stopsWhenLate(screen: Screen, calls: unknown[][]): Promise<void> {
  const asking = title(screen);
  assert.ok(asking);
  Object.assign(story, { changeStoryNow: () => Date.parse('2027-02-14T00:00:00Z') });
  await tap(screen);
  await until(screen, () => title(screen) !== asking);
  await screen.wait(1_000);
  assert.equal(calls.length, 0);
}
export const identity = () => {
  const { host, stop } = identityHost();
  stops.push(stop);
  return host;
};
export const toasts = () => {
  const { messages, stop } = watchToasts();
  stops.push(stop);
  return messages;
};

type Action = { label: string; onPress: () => void; busy?: boolean };
export const sheet = (screen: Screen) => screen.sheet() as { title: string; tag: string | null; primary: Action; secondary?: Action; onClose: () => void } | undefined;
export const title = (screen: Screen) => sheet(screen)?.title;
export const tap = (screen: Screen, which: 'primary' | 'secondary' = 'primary') => screen.run(() => sheet(screen)?.[which]?.onPress());
/** 같은 순간 두 번 */
export const tapTwice = (screen: Screen) => {
  const { onPress } = sheet(screen)!.primary;
  return screen.run(() => {
    onPress();
    onPress();
  });
};
export const until = async (screen: Screen, done: () => boolean, ms = 8_000) => assert.ok(await screen.until(done, ms), `${title(screen)}`);
export const leave = (id: number) => ({ how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: String(id) } } });

/** 원문을 끝까지 읽고 본인 확인까지 마친다 */
export async function signPaper(screen: Screen): Promise<void> {
  await screen.press('원문 보고 서명하기');
  await until(screen, () => screen.has('제1조 (차용일과 지급)'));
  assert.equal(screen.canPress(SIGN), false);
  await layout(screen);
  await scrollTo(screen, 2_000);
  await screen.press(SIGN);
  await until(screen, () => screen.canPress(VERIFY));
  const { onPress } = screen.button(VERIFY) as Action;
  await screen.run(() => {
    onPress();
    onPress();
  });
}
