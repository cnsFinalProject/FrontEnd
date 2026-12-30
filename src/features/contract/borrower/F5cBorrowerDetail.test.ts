// F5c 갚을 약속 상세를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(11번)
// 한 번에 갚는 약속(F6b 피그마 12.20 2316:34 s1, 2316:1050 b1, 2316:1236 b2): 목업 1050(오늘 12/17), 1051(12/14), 1052(12/18).
// 「기억한 답 ›」(s3 로 들어가는 길, 12.27 정한 자리)은 약속 1050 에서 본다. 도우미 설정은 약속과 상관없는 내 설정이라 어느 약속이든 같다.
// 글 자체는 domain/contractDetail.test.ts 가 본다. 여기서는 화면이 그 글을 그리는지만 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../../store/devState.ts';
import type * as ToastStore from '../../../ui/toast.ts';
import { announced, closeScreens, fakePackage, openScreen, pressHardwareBack, query, real, setFocused } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const { mockAssistantMemories, mockDeleteAssistantMemory, mockRememberAnswer, mockAssistantSettings, mockUpdateAssistantSettings, resetAssistantMock } = real<{ mockAssistantMemories: (forceOff: boolean) => { memoryId: number; value: string }[]; mockDeleteAssistantMemory: (memoryId: number) => boolean; mockRememberAnswer: (lenderName: string | null, question: string, value: string, updatedAt: string) => void; mockAssistantSettings: (forceOff: boolean) => object; mockUpdateAssistantSettings: (body: object) => unknown; resetAssistantMock: () => void }>('api/mock/fixtures/assistant');

const ROUTE = { path: 'features/contract/shared/ContractDetailRoute', name: 'ContractDetailRoute' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type ButtonProps = { label: string; faded?: boolean; onPress: () => void };
type BubbleProps = { title: string };

test.afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
  resetAssistantMock();
});

test('F6b s1 갚는 날: 말풍선 「오늘은 5만원⏎한 번에 갚는 날이에요」, 「한 번에 갚는 약속이에요」, 원장 「한 번에 갚기」, 버튼 「5만원 갚기」 → 갚기 주소', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined));
  assert.equal((screen.parts('BubbleHeader')[0] as BubbleProps).title, '오늘은 5만원\n한 번에 갚는 날이에요');
  assert.ok(screen.has('한 번에 갚는 약속이에요'));
  assert.ok(screen.has('한 번에 갚기'));
  const repay = screen.button('5만원 갚기') as ButtonProps;
  assert.equal(repay.faded, false);
  await screen.run(() => repay.onPress());
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/repay', params: { id: '1050' } } });
});

test('F6b b1 상환일 전: 「5만원 갚기」 흐림과 이유 「12/17(목)부터 갚을 수 있어요」', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1051 }, newClient());
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined));
  assert.equal((screen.button('5만원 갚기') as ButtonProps).faded, true);
  assert.ok(screen.has('12/17(목)부터 갚을 수 있어요'));
  assert.equal(screen.has('지금 갚으면 연체가 풀려요'), false);
});

test('F6b b2 연체 중: 「5만원 갚기」 켜짐과 버튼 위 「지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.」', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1052 }, newClient());
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined));
  assert.equal((screen.button('5만원 갚기') as ButtonProps).faded, false);
  assert.ok(screen.has('지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.'));
});

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Press = { accessibilityLabel?: string; onPress: () => void };
const link = (screen: Screen, label: string) => (screen.parts('Pressable') as Press[]).find((part) => part.accessibilityLabel === label);
const tap = async (screen: Screen, label: string) => {
  const part = link(screen, label);
  assert.ok(part, `누를 곳 「${label}」`);
  await screen.run(() => part.onPress());
};
const MEMORY = '기억한 답 보기';
const onMemory = (screen: Screen) => screen.has('도우미가 기억한 답');
const TURN_ON = '도우미 켜기';

/**
 * 도우미가 꺼져 있을 때 도우미 줄을 눌러 켜기 동의(s2)로 간다.
 * 설정이 화면에 닿기 전의 누름은 앱이 무시한다(읽기가 끝나도 화면은 조금 늦을 수 있다). 그래서 동의가 보일 때까지 다시 누른다
 */
async function openConsent(screen: Screen): Promise<void> {
  const helper = () => (screen.parts('Badge') as Press[]).find((part) => part.accessibilityLabel === '상환 일정 도우미 열기');
  const asked = () => screen.button(TURN_ON) !== undefined;
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined && helper() !== undefined), '상세 구역');
  for (let tries = 0; tries < 100 && !asked(); tries += 1) {
    await screen.run(() => helper()?.onPress());
    await screen.until(asked, 50);
  }
  assert.ok(asked(), '켜기 동의(s2)가 보인다');
}

test('「기억한 답 ›」: 도우미가 켜져 있으면 도우미 줄 아래에 보이고 누르면 s3. 뒤로와 「약속 상세로」는 s1 로 돌아온다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => link(screen, MEMORY) !== undefined));
  assert.ok(screen.has('기억한 답 ›'));
  await tap(screen, MEMORY);
  assert.ok(await screen.until(() => onMemory(screen)));
  await screen.back();
  assert.ok(!onMemory(screen) && link(screen, MEMORY), '뒤로');
  await tap(screen, MEMORY);
  await screen.press('약속 상세로');
  assert.ok(!onMemory(screen) && link(screen, MEMORY), '「약속 상세로」');
  assert.deepEqual(screen.navigations, [], '약속 상세를 떠나지 않는다');
});

test('기억한 답: 나 자신에 대한 답(이름 null)은 어느 빌린 약속에서나 보이고 이름 없이 읽으며 지울 수 있다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => link(screen, MEMORY) !== undefined));
  await tap(screen, MEMORY);
  assert.ok(await screen.until(() => screen.has('매달 5일 월급')));
  assert.ok((screen.parts('View') as Partial<Press>[]).some((part) => part.accessibilityLabel === '매달 5일 월급, 돈이 들어오는 날'));
  const badge = (label: string) => (screen.parts('Badge') as Press[]).find((part) => part.accessibilityLabel === label);
  assert.ok(badge('매달 5일 월급 고치기'));
  await screen.run(() => badge('매달 5일 월급 지우기')?.onPress());
  assert.ok(!screen.has('매달 5일 월급') && screen.has('아직 기억한 답이 없어요'));
});

test('「기억한 답 ›」: s3 에서 도우미를 끄면 s1 로 돌아오고 링크가 사라진다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => link(screen, MEMORY) !== undefined));
  await tap(screen, MEMORY);
  await tap(screen, '도우미 끄기');
  assert.equal(screen.sheet()?.title, '도우미를 끌까요?');
  await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
  assert.ok(await screen.until(() => !onMemory(screen) && screen.button('5만원 갚기') !== undefined));
  assert.ok(await screen.until(() => link(screen, MEMORY) === undefined));
  assert.ok(!screen.has('기억한 답 ›'));
});

test('「기억한 답 ›」: 도우미가 꺼져 있으면 없다', async () => {
  useDevState.setState({ helperOff: true });
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  // 동의(s2)가 열리면 꺼진 설정이 화면에 닿은 것이다. 돌아와서 본다(읽는 중에도 링크는 없어 그냥 보면 거짓 통과)
  await openConsent(screen);
  await screen.back();
  assert.ok(screen.button(TURN_ON) === undefined && screen.button('5만원 갚기'), '상세 구역으로 돌아옴');
  assert.equal(link(screen, MEMORY), undefined);
});

/** 안드로이드 뒤로 키. 화면이 맡았으면 true, 기기 기본 동작(화면을 나감)이면 false */
async function hardwareBack(screen: Screen): Promise<boolean> {
  let handled = false;
  await screen.run(() => {
    handled = pressHardwareBack();
  });
  return handled;
}

test('안드로이드 뒤로 키: 기억한 답(s3)에서는 상세 구역으로, 상세 구역과 가려진 동안에는 맡지 않는다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => link(screen, MEMORY) !== undefined));
  assert.equal(await hardwareBack(screen), false, '상세 구역은 기기 기본 동작');
  await tap(screen, MEMORY);
  await screen.run(() => setFocused(false));
  assert.equal(await hardwareBack(screen), false, '위에 다른 화면이 있으면 그 화면의 것');
  await screen.run(() => setFocused(true));
  assert.ok(onMemory(screen));
  assert.equal(await hardwareBack(screen), true);
  assert.ok(!onMemory(screen) && link(screen, MEMORY));
  assert.equal(await hardwareBack(screen), false);
  assert.deepEqual(screen.navigations, []);
});

test('도우미 켜기 동의(s2) → 「켜기」: 동의 버전 v1 로 켜지고 도우미로 간다', async () => {
  mockUpdateAssistantSettings({ enabled: false });
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  await openConsent(screen);
  await screen.run(() => (screen.parts('Pressable') as Press[]).find((part) => part.accessibilityLabel?.startsWith('거래내역 읽기에 동의해요'))?.onPress());
  await screen.press(TURN_ON);
  await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(mockAssistantSettings(false), { enabled: true, consentVersion: 'v1' });
});

test('안드로이드 뒤로 키: 도우미 켜기 동의(s2)에서도 상세 구역으로', async () => {
  useDevState.setState({ helperOff: true });
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  await openConsent(screen);
  assert.equal(await hardwareBack(screen), true);
  assert.ok(screen.button(TURN_ON) === undefined && screen.button('5만원 갚기'));
  assert.deepEqual(screen.navigations, []);
});

// ─── 기억한 답 고치기 창(MemoryEditSheet, API-AI-10) ─────────

type EditInput = { value: string; editable: boolean; placeholder: string; onChangeText: (text: string) => void };
const SAVE = '이 답으로 저장';
const PAY = '매달 5일 월급';
const input = (screen: Screen) => screen.parts('TextInput')[0] as EditInput | undefined;
const typeAnswer = (screen: Screen, text: string) => screen.run(() => input(screen)?.onChangeText(text));
/** 저장 버튼을 누를 수 있는지(흐리거나 처리 중이면 아님) */
const canSave = (screen: Screen) => screen.canPress(SAVE) && !(screen.button(SAVE) as ButtonProps).faded;
/** 창의 덮개, 안드로이드 뒤로, 웹 Esc 가 부르는 것 */
const requestClose = (screen: Screen) => screen.run(() => (screen.parts('Modal')[0] as { onRequestClose: () => void }).onRequestClose());
const toastText = () => {
  const { current } = useToastStore.getState();
  return current ? [current.message, current.sub] : null;
};

/** 기억한 답(s3)을 열고 그 답의 「고치기」를 누른다 */
async function openEdit(client = newClient(), spoken = PAY): Promise<Screen> {
  useToastStore.setState({ current: null });
  const screen = await openScreen(ROUTE, { contractId: 1050 }, client);
  assert.ok(await screen.until(() => link(screen, MEMORY) !== undefined));
  await tap(screen, MEMORY);
  const edit = () => (screen.parts('Badge') as Press[]).find((part) => part.accessibilityLabel === `${spoken} 고치기`);
  assert.ok(await screen.until(() => edit() !== undefined), '「고치기」');
  await screen.run(() => edit()?.onPress());
  assert.ok(input(screen), '고치기 창');
  return screen;
}

test('기억한 답 고치기: 지금 답이 채워져 열리고, 저장하면 목록과 토스트가 바뀐다. 도우미로 옮겨 가지 않는다', async () => {
  const screen = await openEdit();
  assert.equal(input(screen)?.value, PAY);
  assert.equal(input(screen)?.placeholder, '답을 적어 주세요');
  assert.ok(screen.has('도우미가 물은 것') && screen.has('다음에 도우미가 일정을 짤 때부터 이 답을 써요'));
  await typeAnswer(screen, ' 매달 10일 ');
  await screen.press(SAVE);
  assert.ok(await screen.until(() => input(screen) === undefined), '창이 닫힌다');
  assert.ok(screen.has('매달 10일') && !screen.has(PAY));
  assert.deepEqual(toastText(), ['기억한 답을 고쳤어요', undefined]);
  assert.equal(mockAssistantMemories(false)[0].value, '매달 10일');
  assert.deepEqual(screen.navigations, []);
});

test('기억한 답 고치기: 처음과 같거나 빈칸뿐이거나 200자가 넘으면 저장할 수 없다. 넘은 글은 자르지 않는다. 답의 모양은 검사하지 않는다', async () => {
  const screen = await openEdit();
  assert.equal(canSave(screen), false, '처음 그대로');
  for (const [text, able] of [[` ${PAY} `, false], ['  \n ', false], ['가'.repeat(201), false], ['가'.repeat(200), true], ['😀'.repeat(201), false], ['😀'.repeat(200), true], ['그때그때 달라요', true]] as const) {
    await typeAnswer(screen, text);
    assert.equal(canSave(screen), able, text.slice(0, 10));
    assert.equal(input(screen)?.value, text);
    assert.equal(screen.has('200자까지 쓸 수 있어요'), Array.from(text).length > 200);
  }
});

test('기억한 답 고치기: 저장을 두 번 눌러도 한 번만 보내고, 저장하는 동안 칸이 잠기고 창이 닫히지 않는다', async () => {
  const client = newClient();
  const screen = await openEdit(client);
  await typeAnswer(screen, '매달 10일');
  const save = screen.button(SAVE) as ButtonProps;
  await screen.run(() => {
    save.onPress();
    save.onPress();
  });
  assert.equal(client.getMutationCache().getAll().length, 1);
  assert.ok(await screen.until(() => (screen.button(SAVE) as { busy?: boolean }).busy === true));
  assert.equal(input(screen)?.editable, false);
  await requestClose(screen);
  await tap(screen, '닫기');
  await tap(screen, '창 닫기');
  assert.ok(input(screen) && !screen.sheet(), '닫히지도, 묻지도 않는다');
  assert.ok(await screen.until(() => input(screen) === undefined));
});

const NOTE = '다음에 도우미가 일정을 짤 때부터 이 답을 써요';
const FAILED_NOTE = '기억한 답을 고치지 못했어요\n잠시 뒤 다시 저장해 주세요';
const onlyNote = (screen: Screen, note: string) => screen.has(note) && !screen.has(note === NOTE ? '고치지 못했어요' : NOTE);

test('기억한 답 고치기: 실패하면 창과 적은 글이 남고, 토스트 대신 창 안 안내 자리에서 알린다. 글을 고치거나 다시 저장하면 원래 안내로', async () => {
  const screen = await openEdit();
  assert.ok(onlyNote(screen, NOTE));
  await typeAnswer(screen, '매달 10일');
  useDevState.setState({ networkError: true });
  const fail = async () => {
    await screen.press(SAVE);
    assert.ok(await screen.until(() => (screen.button(SAVE) as { busy?: boolean }).busy === true));
    assert.ok(onlyNote(screen, NOTE), '저장하는 동안');
    assert.ok(await screen.until(() => onlyNote(screen, FAILED_NOTE) && canSave(screen)), '실패한 뒤');
  };
  await fail();
  assert.equal(toastText(), null);
  assert.deepEqual(announced, ['기억한 답을 고치지 못했어요, 잠시 뒤 다시 저장해 주세요']);
  assert.equal((screen.parts('Text').find((part) => part.children === FAILED_NOTE))?.accessibilityLiveRegion, 'polite');
  assert.equal(input(screen)?.value, '매달 10일');
  await fail();
  await typeAnswer(screen, '매달 11일');
  assert.ok(onlyNote(screen, NOTE), '글을 고침');
  useDevState.getState().reset();
  await screen.press(SAVE);
  assert.ok(await screen.until(() => input(screen) === undefined && screen.has('매달 11일')));
  assert.deepEqual(toastText(), ['기억한 답을 고쳤어요', undefined]);
});

test('기억한 답 고치기: 이미 지워진 답(MEMORY_NOT_FOUND)이면 창을 닫고 목록을 다시 읽는다', async () => {
  const screen = await openEdit();
  await typeAnswer(screen, '매달 10일');
  mockDeleteAssistantMemory(mockAssistantMemories(false)[0].memoryId);
  await screen.press(SAVE);
  assert.ok(await screen.until(() => input(screen) === undefined));
  assert.deepEqual(toastText(), ['이미 지워진 답이에요', undefined]);
  assert.ok(await screen.until(() => screen.has('아직 기억한 답이 없어요')));
});

test('기억한 답 고치기: 고친 것이 있으면 닫기 전에 묻고, 없으면 바로 닫는다', async () => {
  const screen = await openEdit();
  await typeAnswer(screen, '매달 10일');
  const closers = [() => tap(screen, '닫기'), () => tap(screen, '창 닫기'), () => requestClose(screen)];
  for (const close of closers) {
    await close();
    const asking = screen.sheet() as { title: string; body: string; primary: Press & { label: string } };
    assert.deepEqual([asking.title, asking.body, asking.primary.label], ['고친 답을 지울까요?', '지금 닫으면 고친 답이 사라져요.', '계속 쓰기']);
    await screen.run(() => asking.primary.onPress());
    assert.ok(!screen.sheet() && input(screen)?.value === '매달 10일');
  }
  await tap(screen, '닫기');
  const discard = screen.sheet()?.secondary as Press & { label: string };
  assert.equal(discard.label, '지우고 닫기');
  await screen.run(() => discard.onPress());
  assert.ok(input(screen) === undefined && screen.has(PAY));
  await screen.run(() => (screen.parts('Badge') as Press[]).find((part) => part.accessibilityLabel === `${PAY} 고치기`)?.onPress());
  assert.equal(input(screen)?.value, PAY, '다시 열면 지금 답에서 시작');
  await tap(screen, '닫기');
  assert.ok(input(screen) === undefined && !screen.sheet());
});

test('기억한 답 고치기: 여러 답 가운데 누른 답만 바뀐다. 상대가 있는 답은 누구와의 약속인지 보인다', async () => {
  mockRememberAnswer('정유나', '다른 약속도 같이 바꿀까요?', '네', '2027-02-02T00:00:00Z');
  const screen = await openEdit(newClient(), '유나님 네');
  assert.ok(screen.has('유나님과의 약속에서 물은 것'));
  await typeAnswer(screen, '아니요');
  await screen.press(SAVE);
  assert.ok(await screen.until(() => input(screen) === undefined));
  assert.deepEqual(mockAssistantMemories(false).map((memory) => memory.value), [PAY, '아니요']);
  assert.ok(screen.has(PAY) && screen.has('아니요'));
});

test('기억한 답 고치기: 고치는 중에 도우미가 꺼지거나 구역을 떠나면 창도 닫히고 다시 열리지 않는다', async () => {
  const client = newClient();
  const screen = await openEdit(client);
  await typeAnswer(screen, '매달 10일');
  const setSettings = (value: object) => screen.run(() => client.setQueryData(['assistant', 'settings'], value));
  await setSettings({ enabled: false, consentVersion: null });
  assert.ok(await screen.until(() => input(screen) === undefined && !screen.sheet()), '도우미가 꺼짐');
  await setSettings({ enabled: true, consentVersion: 'v1' });
  assert.equal(input(screen), undefined);
  await screen.run(() => (screen.parts('Badge') as Press[]).find((part) => part.accessibilityLabel === `${PAY} 고치기`)?.onPress());
  assert.ok(input(screen));
  await screen.back();
  assert.ok(input(screen) === undefined && !onMemory(screen), '구역을 떠남');
  await tap(screen, MEMORY);
  assert.equal(input(screen), undefined);
});

test('기억한 답 고치기: 저장할 때 키보드를 내린다(결과가 가리지 않게)', async () => {
  let dismissed = 0;
  fakePackage('react-native', { Keyboard: { dismiss: () => (dismissed += 1) } });
  try {
    const screen = await openEdit();
    await typeAnswer(screen, '매달 10일');
    assert.equal(dismissed, 0);
    await screen.press(SAVE);
    assert.equal(dismissed, 1);
    assert.ok(await screen.until(() => input(screen) === undefined));
  } finally {
    fakePackage('react-native', { Keyboard: { dismiss: () => undefined } });
  }
});

test('기억한 답 고치기: 저장을 누르자마자 닫기를 누른 뒤 실패해도 「고친 답을 지울까요?」가 뜨지 않는다', async () => {
  const screen = await openEdit();
  await typeAnswer(screen, '매달 10일');
  useDevState.setState({ networkError: true });
  await screen.run(() => {
    (screen.button(SAVE) as ButtonProps).onPress();
    link(screen, '닫기')?.onPress();
  });
  assert.equal(screen.sheet(), undefined, '저장하는 동안');
  assert.ok(await screen.until(() => screen.has(FAILED_NOTE) && canSave(screen)));
  assert.equal(screen.sheet(), undefined, '실패한 뒤');
  assert.equal(input(screen)?.value, '매달 10일');
});

test('기억한 답 고치기: 저장이 실패한 뒤에는 처음 답으로 되돌려 적어도 저장할 수 있고, 그대로 닫으면 묻지 않는다', async () => {
  const screen = await openEdit();
  /** 저장에 실패한 뒤 처음 답으로 되돌려 적는다 */
  const failThenRevert = async () => {
    await typeAnswer(screen, '매달 10일');
    useDevState.setState({ networkError: true });
    await screen.press(SAVE);
    assert.ok(await screen.until(() => screen.has(FAILED_NOTE) && canSave(screen)));
    useDevState.getState().reset();
    await typeAnswer(screen, '  ');
    assert.equal(canSave(screen), false, '빈칸은 그대로 막는다');
    await typeAnswer(screen, PAY);
    assert.equal(canSave(screen), true);
  };
  await failThenRevert();
  await tap(screen, '닫기');
  assert.ok(input(screen) === undefined && !screen.sheet(), '묻지 않고 닫힌다');
  await screen.run(() => (screen.parts('Badge') as Press[]).find((part) => part.accessibilityLabel === `${PAY} 고치기`)?.onPress());
  await failThenRevert();
  await screen.press(SAVE);
  assert.ok(await screen.until(() => input(screen) === undefined));
  assert.deepEqual(toastText(), ['기억한 답을 고쳤어요', undefined]);
});

test('기억한 답 고치기: 고치는 중에 약속을 볼 수 없게 되면 창이 닫히고, 다시 볼 수 있게 되어도 열리지 않는다', async () => {
  const client = newClient();
  const screen = await openEdit(client);
  const { contractKeys } = real<{ contractKeys: { installments: (id: number) => readonly unknown[] } }>('api/contract');
  const read = client.getQueryCache().find({ queryKey: contractKeys.installments(1050) });
  assert.ok(read);
  const before = read.state;
  await screen.run(() => read.setState({ ...before, status: 'error', error: { code: 'NOT_PARTY', message: '', status: 403 } as never }));
  assert.ok(await screen.until(() => input(screen) === undefined && !onMemory(screen)), '볼 수 없음');
  await screen.run(() => read.setState(before));
  assert.ok(await screen.until(() => onMemory(screen)));
  assert.equal(input(screen), undefined);
});
