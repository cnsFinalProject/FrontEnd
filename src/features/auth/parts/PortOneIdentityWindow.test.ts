// 휴대폰 앱 포트원 본인인증 창(PortOneIdentityWindow.tsx)을 실제 React 로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진
// 포트원 SDK(IdentityVerification)는 받은 값만 기록하는 가짜라, 웹뷰 대신 SDK 가 부를 onComplete, onError, onLoadStart, onLoadEnd 를 직접 부른다.
// 창은 openPortOneIdentity(src/lib/portone.ts)와 startIdentityVerification(src/lib/identity.ts)으로 연다(목업 모드, 포트원 키 있음).
// 대부분 안드로이드로 그린다(끝나면 바로 넘김). iOS 는 창이 다 닫힌 뒤(onDismiss) 넘기는 것을 따로 본다.
// 시간이 걸리는 것(가림판 4초, SDK 스크립트 15초, iOS 닫힘 1.5초)은 node 의 가짜 시계(mock.timers)로 돌린다.
// 상점 ID, 채널 키, 본인인증 ID, 포트원 글은 모두 가짜 값이다.

import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import { closeScreens, openScreen, pressHardwareBack, query, real, setPathname } from '../../connect/shared/testing/renderScreen.ts';

// 앱 번들처럼 공개 키가 있는 모습(가짜 값). portone.ts 를 읽기 전에 넣는다
process.env.EXPO_PUBLIC_PORTONE_STORE_ID = 'store-test';
process.env.EXPO_PUBLIC_PORTONE_CHANNEL_KEY = 'channel-key-test';

type Result = { identityVerificationId: string; failed: boolean } | null;
type Settled<T> = T | { error: string };
type ApiError = { code: string; message: string };
type Platform = 'ios' | 'android';
const { openPortOneIdentity, PORTONE_READY } = real<{ openPortOneIdentity: (id: string) => Promise<Result>; PORTONE_READY: boolean }>('lib/portone');
const { startIdentityVerification } = real<{
  startIdentityVerification: (presetId?: string) => Promise<{ kind: 'done'; identityVerificationId: string } | { kind: 'away' }>;
}>('lib/identity');
const { getTestIdentityOpenId } = real<{ getTestIdentityOpenId: () => number }>('lib/testIdentity');
const { getPortOneWindow, PORTONE_TEST_CHANNEL } = real<{ getPortOneWindow: () => unknown; PORTONE_TEST_CHANNEL: boolean }>('lib/portoneWindow');
const { PORTONE_LOG_PREFIX } = real<{ PORTONE_LOG_PREFIX: string }>('lib/quietPortOneLogs');
const { useToastStore } = real<{ useToastStore: { getState: () => { current: { message: string } | null; show: (item: unknown) => void } } }>('ui/toast');
const windowModule = real<{ CHECK_SDK: string; COVER_MS: number; SDK_SCRIPT_LIMIT_MS: number; DISMISS_WAIT_MS: number; COVER_LOG: string }>(
  'features/auth/parts/PortOneIdentityWindow',
);

const HOST = { path: 'features/auth/parts/PortOneIdentityWindow', name: 'PortOneIdentityWindow' };
const F1H = { path: 'features/auth/parts/testing/F1hWithPortOneProbe', name: 'F1hWithPortOneProbe' };
const SDK_PAGE = 'https://react-native-sdk-content.portone.io/';
const PG_PAGE = 'https://pg.example.test/identity';
const LOADING = '본인인증 창을 여는 중이에요';
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type LoadEvent = { nativeEvent: { url?: string; code?: number; description?: string }; preventDefault?: () => void };
type SdkProps = {
  request: { storeId: string; channelKey: string; identityVerificationId: string; redirectUrl?: string; forceRedirect?: boolean };
  onComplete: (response: unknown) => void;
  onError: (error: unknown) => void;
  onLoadStart: (event: LoadEvent) => void;
  onLoadEnd: (event: LoadEvent) => void;
  onHttpError: (event: { nativeEvent: { url?: string; statusCode?: number; description?: string } }) => void;
  onContentProcessDidTerminate: () => void;
  onRenderProcessGone: () => void;
  allowsBackForwardNavigationGestures?: boolean;
  userAgent?: string;
};
type ModalProps = { visible: boolean; onRequestClose: () => void; onDismiss: () => void };

const sdk = (screen: Screen) => screen.parts('IdentityVerification')[0] as SdkProps | undefined;
const modal = (screen: Screen) => screen.parts('Modal')[0] as ModalProps | undefined;
/** 창이 보이는지. 안드로이드는 Modal 이 아니라 앱 화면 위를 덮는 View 라 웹뷰가 있는지로 본다 */
const shown = (screen: Screen) => sdk(screen) !== undefined;
const done = (id: string) => ({ transactionType: 'IDENTITY_VERIFICATION', identityVerificationId: id, identityVerificationTxId: 'tx-test' });

/**
 * 기다리는 프로미스를 바로 받아 둔다(실패도). 창 안에서 실패가 먼저 나면 node 가 「받지 않은 실패」로 시험을 떨어뜨리기 때문.
 * 성공이면 그 값, 실패면 { error: 코드 }
 */
function settle<T>(promise: Promise<T>): Promise<Settled<T>> {
  return promise.catch((error: unknown) => ({ error: (error as ApiError).code }));
}

/** 아직 끝나지 않았으면 'pending' */
async function peek<T>(promise: Promise<T>): Promise<T | 'pending'> {
  return Promise.race([promise, new Promise<'pending'>((resolve) => setImmediate(() => resolve('pending')))]);
}

/** 창 자리를 그리고 창을 연다. 기다리는 프로미스(settle)와 화면을 준다 */
async function openWindow(id = 'iv-test-1', platform: Platform = 'android') {
  const screen = await openScreen(HOST, {}, newClient(), platform);
  let waiting!: Promise<Settled<Result>>;
  await screen.run(() => {
    waiting = settle(openPortOneIdentity(id));
  });
  return { screen, waiting };
}

afterEach(async () => {
  mock.timers.reset();
  await closeScreens();
});

test('키가 있으면 앱도 포트원 창을 열 수 있다(웹과 같은 규칙)', () => {
  assert.equal(PORTONE_READY, true);
});

test('창 자리가 없으면 IDENTITY_NOT_READY 로 바로 끝난다(버튼이 잠긴 채 남지 않게)', async () => {
  assert.deepEqual(await settle(openPortOneIdentity('iv-test-1')), { error: 'IDENTITY_NOT_READY' });
});

test('닫혀 있으면 아무것도 그리지 않고, 열면 SDK 웹뷰에 요청과 테스트 채널 글, 여는 중 표시가 보인다', async () => {
  const screen = await openScreen(HOST, {}, newClient(), 'android');
  assert.equal(shown(screen), false);
  assert.equal(sdk(screen), undefined);

  let waiting!: Promise<Settled<Result>>;
  await screen.run(() => {
    waiting = settle(openPortOneIdentity('iv-test-1'));
  });
  const props = sdk(screen);
  assert.ok(props);
  // forceRedirect 는 넣지 않는다. 브라우저 SDK 는 forceRedirect 와 portone://blank(RN SDK 가 넣는 돌아올 주소)를 함께 받으면 오류를 던진다(12.22 아이폰)
  assert.deepEqual(props.request, { storeId: 'store-test', channelKey: 'channel-key-test', identityVerificationId: 'iv-test-1' });
  // 돌아올 주소는 SDK 가 portone://blank 로 정한다(우리가 넣지 않음). 밀어서 뒤로는 끈다. 아이패드가 아니면 User-Agent 는 기본값
  assert.equal((props.request as { redirectUrl?: string }).redirectUrl, undefined);
  assert.equal(props.allowsBackForwardNavigationGestures, false);
  assert.equal(props.userAgent, undefined);
  assert.equal(shown(screen), true);
  assert.equal(screen.parts('Page')[0]?.title, '본인인증');
  assert.ok(screen.has('테스트 채널, 실제 서비스 본인인증이 아니에요'));
  assert.ok(screen.has(LOADING));

  // 빈 페이지나 SDK 페이지를 다 읽어도 인증 페이지가 뜰 때까지 가림판을 둔다
  await screen.run(() => props.onLoadEnd({ nativeEvent: { url: 'about:blank' } }));
  await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: { url: SDK_PAGE } }));
  assert.ok(screen.has(LOADING));
  // 인증 페이지가 뜨면 걷는다
  await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: { url: PG_PAGE } }));
  assert.equal(screen.has(LOADING), false);

  await screen.run(() => sdk(screen)?.onComplete(done('iv-test-1')));
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: false });
  assert.equal(shown(screen), false);
  assert.equal(getPortOneWindow(), null);
});

test('테스트 채널을 쓰는 동안에는 개발 모드가 아니어도(출시 빌드) 테스트 채널 글을 보이고, 다시 열어도 요청에 forceRedirect 가 없다', async () => {
  // 시험 도우미는 __DEV__ 를 false 로 둔다(출시 빌드와 같음)
  assert.equal((globalThis as { __DEV__?: boolean }).__DEV__, false);
  assert.equal(PORTONE_TEST_CHANNEL, true);
  const { screen } = await openWindow('iv-test-1', 'ios');
  assert.ok(screen.has('테스트 채널, 실제 서비스 본인인증이 아니에요'));
  await screen.run(() => {
    void settle(openPortOneIdentity('iv-test-2'));
  });
  assert.equal('forceRedirect' in (sdk(screen)?.request ?? {}), false);
  assert.equal(sdk(screen)?.request.identityVerificationId, 'iv-test-2');
});

test('포트원이 code 를 주면(취소, 실패) failed 로 끝난다', async () => {
  const { screen, waiting } = await openWindow();
  await screen.run(() =>
    sdk(screen)?.onComplete({
      code: 'IDENTITY_VERIFICATION_FAILED',
      identityVerificationId: 'iv-test-1',
      message: 'fake-message',
      pgMessage: 'cancel',
      transactionType: 'IDENTITY_VERIFICATION',
    }),
  );
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true });
  assert.equal(screen.has('fake-message'), false);
  assert.equal(shown(screen), false);
});

test('돌아온 본인인증 ID 가 연 ID 와 다르면 실패로 끝난다', async () => {
  const { screen, waiting } = await openWindow();
  await screen.run(() => sdk(screen)?.onComplete(done('iv-someone-else')));
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true });
});

test('SDK 오류(onError)는 IDENTITY_WINDOW_FAILED, 포트원 글은 보이지 않는다', async () => {
  const { screen, waiting } = await openWindow();
  await screen.run(() => sdk(screen)?.onError(Object.assign(new Error('fake-portone-error'), { code: 'SDK_NOT_LOADED' })));
  assert.deepEqual(await waiting, { error: 'IDENTITY_WINDOW_FAILED' });
  assert.equal(screen.has('fake-portone-error'), false);
  assert.equal(shown(screen), false);
});

test('웹뷰가 페이지를 못 읽으면(인터넷 끊김) IDENTITY_WINDOW_FAILED 로 끝나고, 웹뷰 오류 화면은 막는다', async () => {
  const { screen, waiting } = await openWindow();
  let prevented = false;
  await screen.run(() =>
    sdk(screen)?.onLoadEnd({
      nativeEvent: { url: PG_PAGE, code: -1009, description: 'fake-offline' },
      preventDefault: () => {
        prevented = true;
      },
    }),
  );
  assert.deepEqual(await waiting, { error: 'IDENTITY_WINDOW_FAILED' });
  assert.equal(prevented, true);
  assert.equal(shown(screen), false);
});

test('인증 페이지가 HTTP 오류 문서(503)를 주면 읽기 끝이 정상으로 와도 IDENTITY_WINDOW_FAILED, 주소는 로그에 남지 않는다', async () => {
  const logged: unknown[][] = [];
  const saved = { log: console.log, warn: console.warn, error: console.error, debug: console.debug };
  for (const level of ['log', 'warn', 'error', 'debug'] as const) {
    console[level] = (...args: unknown[]) => {
      logged.push(args);
    };
  }
  try {
    const { screen, waiting } = await openWindow();
    // 인증 페이지로 넘어감(SDK 단계 제한은 꺼짐) → 본문서 503 → 읽기 끝은 정상으로 옴
    await screen.run(() => sdk(screen)?.onLoadStart({ nativeEvent: { url: PG_PAGE } }));
    await screen.run(() => sdk(screen)?.onHttpError({ nativeEvent: { url: `${PG_PAGE}?identityVerificationId=iv-test-1`, statusCode: 503, description: 'fake' } }));
    await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: { url: PG_PAGE } }));
    assert.deepEqual(await waiting, { error: 'IDENTITY_WINDOW_FAILED' });
    assert.equal(shown(screen), false);
    assert.equal(JSON.stringify(logged.map((args) => args.map(String))).includes('iv-test-1'), false);
  } finally {
    Object.assign(console, saved);
  }
});

test('400 아래 상태나 상태 없는 HTTP 알림으로는 끝내지 않고, 인증을 마치면 결과가 그대로 온다', async () => {
  const { screen, waiting } = await openWindow();
  await screen.run(() => sdk(screen)?.onHttpError({ nativeEvent: { url: PG_PAGE, statusCode: 304 } }));
  await screen.run(() => sdk(screen)?.onHttpError({ nativeEvent: { url: PG_PAGE } }));
  assert.equal(await peek(waiting), 'pending');
  await screen.run(() => sdk(screen)?.onComplete(done('iv-test-1')));
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: false });
});

test('웹뷰 프로세스가 죽으면(iOS, 안드로이드) IDENTITY_WINDOW_FAILED', async () => {
  const ios = await openWindow();
  await ios.screen.run(() => sdk(ios.screen)?.onContentProcessDidTerminate());
  assert.deepEqual(await ios.waiting, { error: 'IDENTITY_WINDOW_FAILED' });
  await closeScreens();

  const android = await openWindow();
  await android.screen.run(() => sdk(android.screen)?.onRenderProcessGone());
  assert.deepEqual(await android.waiting, { error: 'IDENTITY_WINDOW_FAILED' });
});

test('원형 뒤로는 취소(failed)로 닫는다', async () => {
  const { screen, waiting } = await openWindow();
  await screen.back();
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true });
  assert.equal(shown(screen), false);
});

test('안드로이드: Modal(따로 뜬 창)을 쓰지 않고, 뒤로 버튼은 창이 받아 취소로 닫는다. 닫힌 뒤에는 듣지 않는다', async () => {
  const { screen, waiting } = await openWindow();
  assert.equal(shown(screen), true);
  assert.equal(screen.parts('Modal').length, 0);
  await screen.run(() => assert.equal(pressHardwareBack(), true));
  // 닫히지 않았으면 결과를 기다리다 매달리지 않고 여기서 바로 실패한다
  assert.equal(shown(screen), false);
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true });
  await screen.run(() => assert.equal(pressHardwareBack(), false));
});

test('iOS: 창은 Modal 그대로이고(아래에서 올라옴, 창 이름, 읽기 도구 범위) 닫기 요청도 창이 다 닫힌 뒤 취소로 넘긴다', async () => {
  const { screen, waiting } = await openWindow('iv-test-1', 'ios');
  const { visible, animationType, accessibilityLabel } = modal(screen) as ModalProps & { animationType?: string; accessibilityLabel?: string };
  assert.deepEqual({ visible, animationType, accessibilityLabel }, { visible: true, animationType: 'slide', accessibilityLabel: '포트원 본인인증' });
  assert.ok(screen.parts('View').some((part) => part.accessibilityViewIsModal === true));
  await screen.run(() => modal(screen)?.onRequestClose());
  assert.equal(modal(screen)?.visible, false);
  assert.equal(await peek(waiting), 'pending');
  await screen.run(() => modal(screen)?.onDismiss());
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true });
});

test('창 자리가 사라지면 열린 창은 취소로 끝난다', async () => {
  const { screen, waiting } = await openWindow();
  await screen.close();
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true });
  assert.equal(getPortOneWindow(), null);
});

test('주소가 바뀌면(창을 연 화면을 떠남) 열린 창은 취소로 끝난다', async () => {
  const { screen, waiting } = await openWindow();
  await screen.run(() => setPathname('/(auth)/login'));
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true });
  assert.equal(shown(screen), false);
});

test('열린 채 다시 열면 앞 기다림은 취소, 앞 웹뷰가 늦게 보낸 결과는 새 창을 닫지 않는다', async () => {
  const { screen, waiting: first } = await openWindow('iv-test-1');
  const oldProps = sdk(screen);
  let second!: Promise<Settled<Result>>;
  await screen.run(() => {
    second = settle(openPortOneIdentity('iv-test-2'));
  });
  assert.deepEqual(await first, { identityVerificationId: 'iv-test-1', failed: true });
  assert.equal(sdk(screen)?.request.identityVerificationId, 'iv-test-2');

  await screen.run(() => oldProps?.onComplete(done('iv-test-1')));
  assert.equal(shown(screen), true);
  await screen.run(() => sdk(screen)?.onComplete(done('iv-test-2')));
  assert.deepEqual(await second, { identityVerificationId: 'iv-test-2', failed: false });
});

test('먼저 온 끝만 쓴다: 마친 뒤 늦게 온 오류는 결과를 바꾸지 않는다', async () => {
  const { screen, waiting } = await openWindow();
  const props = sdk(screen);
  await screen.run(() => {
    props?.onComplete(done('iv-test-1'));
    props?.onError(new Error('late'));
    props?.onLoadEnd({ nativeEvent: { url: 'portone://blank', code: -10 } });
  });
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: false });
});

test('가림판은 창을 연 뒤 4초면 걷힌다(about:blank 만 오거나 페이지 안 창으로 떠도)', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { screen, waiting } = await openWindow();
  await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: { url: 'about:blank' } }));
  await screen.run(() => mock.timers.tick(windowModule.COVER_MS - 1));
  assert.ok(screen.has(LOADING));
  await screen.run(() => mock.timers.tick(1));
  assert.equal(screen.has(LOADING), false);
  // 창은 그대로 열려 있다
  assert.equal(await peek(waiting), 'pending');
});

test('읽기 끝 알림이 about:blank 로만 와도 SDK 확인 스크립트를 넣는다', async () => {
  const { screen } = await openWindow();
  const injected = fakeWebView(screen);
  await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: { url: 'about:blank' } }));
  await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: {} }));
  assert.deepEqual(injected, [windowModule.CHECK_SDK, windowModule.CHECK_SDK]);
  // 인증 페이지에서는 넣지 않는다
  await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: { url: PG_PAGE } }));
  assert.equal(injected.length, 2);
});

/** 가짜 SDK 는 ref 를 붙이지 않으므로, 웹뷰 손잡이를 흉내 낸 값을 ref 로 넣는다. 넣은 스크립트를 모은다 */
function fakeWebView(screen: Screen): string[] {
  const injected: string[] = [];
  const ref = screen.parts('IdentityVerification')[0]?.ref as { current: unknown } | undefined;
  assert.ok(ref);
  ref.current = { webview: { injectJavaScript: (code: string) => injected.push(code) } };
  return injected;
}

test('15초가 지나면 바로 끝내지 않고 CHECK_SDK 를 한 번 더 넣는다. 스크립트가 없다고 알리면 IDENTITY_WINDOW_FAILED', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { screen, waiting } = await openWindow();
  const injected = fakeWebView(screen);
  await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: { url: 'about:blank' } }));
  assert.equal(injected.length, 1);
  await screen.run(() => mock.timers.tick(windowModule.SDK_SCRIPT_LIMIT_MS - 1));
  assert.equal(injected.length, 1);
  await screen.run(() => mock.timers.tick(1));
  assert.deepEqual(injected, [windowModule.CHECK_SDK, windowModule.CHECK_SDK]);
  assert.equal(await peek(waiting), 'pending');
  // CHECK_SDK 가 스크립트가 없다고 알리면 SDK 가 onError 로 넘긴다
  await screen.run(() => sdk(screen)?.onError(Object.assign(new Error(''), { code: 'SDK_NOT_LOADED' })));
  assert.deepEqual(await waiting, { error: 'IDENTITY_WINDOW_FAILED' });
});

test('15초 뒤 확인에서 스크립트가 있으면(about:blank 만 오고 인증 창이 페이지 안 창으로 뜬 때) 창을 끊지 않는다', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { screen, waiting } = await openWindow();
  const injected = fakeWebView(screen);
  await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: { url: 'about:blank' } }));
  await screen.run(() => mock.timers.tick(windowModule.SDK_SCRIPT_LIMIT_MS));
  assert.equal(injected.length, 2);
  // 답이 없음(PortOne 있음). 오래 지나도 창은 열려 있고, 인증을 마치면 성공
  await screen.run(() => mock.timers.tick(10 * 60_000));
  assert.equal(await peek(waiting), 'pending');
  assert.equal(shown(screen), true);
  await screen.run(() => sdk(screen)?.onComplete(done('iv-test-1')));
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: false });
});

test('15초가 지났는데 웹뷰 손잡이가 없어 확인조차 못 하면 IDENTITY_WINDOW_FAILED 로 끝낸다', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { screen, waiting } = await openWindow();
  await screen.run(() => mock.timers.tick(windowModule.SDK_SCRIPT_LIMIT_MS));
  assert.deepEqual(await waiting, { error: 'IDENTITY_WINDOW_FAILED' });
});

test('인증 페이지로 넘어가면(읽기 시작) 15초 제한을 끈다: PASS 를 다녀오느라 오래 걸려도 창은 열려 있다', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { screen, waiting } = await openWindow();
  await screen.run(() => sdk(screen)?.onLoadStart({ nativeEvent: { url: 'about:blank' } }));
  await screen.run(() => sdk(screen)?.onLoadStart({ nativeEvent: { url: PG_PAGE } }));
  await screen.run(() => mock.timers.tick(10 * 60_000));
  assert.equal(await peek(waiting), 'pending');
  await screen.run(() => sdk(screen)?.onComplete(done('iv-test-1')));
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: false });
});

test('SDK 페이지 주소로 다 읽히면 스크립트 단계가 끝나 15초 제한을 끈다(그 뒤는 CHECK_SDK 가 알림)', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { screen, waiting } = await openWindow();
  await screen.run(() => sdk(screen)?.onLoadEnd({ nativeEvent: { url: SDK_PAGE } }));
  await screen.run(() => mock.timers.tick(windowModule.SDK_SCRIPT_LIMIT_MS * 2));
  assert.equal(await peek(waiting), 'pending');
});

test('iOS: 창이 다 닫힌 뒤(onDismiss) 넘긴다. 그 전에는 창을 숨기고 기다린다', async () => {
  const { screen, waiting } = await openWindow('iv-test-1', 'ios');
  await screen.run(() => sdk(screen)?.onComplete(done('iv-test-1')));
  assert.equal(modal(screen)?.visible, false);
  assert.equal(await peek(waiting), 'pending');
  // 숨기는 중에 온 다른 끝은 버린다
  await screen.run(() => sdk(screen)?.onError(new Error('late')));
  await screen.run(() => modal(screen)?.onDismiss());
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: false });
  assert.equal(modal(screen), undefined);
});

test('iOS: onDismiss 가 오지 않아도 1.5초 뒤에는 넘긴다(기다림이 끝나지 않는 일이 없게)', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { screen, waiting } = await openWindow('iv-test-1', 'ios');
  await screen.back();
  assert.equal(await peek(waiting), 'pending');
  await screen.run(() => mock.timers.tick(windowModule.DISMISS_WAIT_MS));
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true });
  // 늦게 온 onDismiss 는 아무 일 없다
  assert.equal(modal(screen), undefined);
});

test('iOS: 닫는 중에 창 자리가 사라져도 기다림은 끝난다', async () => {
  const { screen, waiting } = await openWindow('iv-test-1', 'ios');
  await screen.run(() => sdk(screen)?.onComplete(done('iv-test-1')));
  await screen.close();
  assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true });
});

test('창 자리가 있는 동안 SDK 로그는, 창이 열린 동안 웹뷰 주소 경고는 버리고 다른 로그는 남긴다', async () => {
  const originalDebug = console.debug;
  const originalWarn = console.warn;
  const seen: unknown[][] = [];
  console.debug = (...args: unknown[]) => {
    seen.push(args);
  };
  console.warn = (...args: unknown[]) => {
    seen.push(args);
  };
  try {
    const screen = await openScreen(HOST, {}, newClient(), 'android');
    console.debug(PORTONE_LOG_PREFIX, 'request', { identityVerificationId: 'iv-test-1' });
    console.debug('다른 로그');
    // 창이 닫혀 있으면 웹뷰 경고는 그대로(앱의 다른 웹뷰 로그를 막지 않음)
    console.warn('Encountered an error loading page', { url: 'https://example.test/' });
    assert.equal(seen.length, 2);

    let waiting!: Promise<Settled<Result>>;
    await screen.run(() => {
      waiting = settle(openPortOneIdentity('iv-test-1'));
    });
    // react-native-webview 14.0.1 이 주소를 담아 남기는 경고
    console.warn('Encountered an error loading page', { url: 'portone://blank?identityVerificationId=iv-test-1' });
    console.warn("Can't open url: portone://blank?identityVerificationId=iv-test-1");
    console.warn('Error opening URL: ', new Error('fake iv-test-1'));
    console.warn('다른 경고');
    assert.equal(JSON.stringify(seen.map((args) => args.map(String))).includes('iv-test-1'), false);
    assert.equal(seen.length, 3);

    await screen.back();
    await waiting;
    console.warn('Encountered an error loading page', { url: 'https://example.test/' });
    assert.equal(seen.length, 4);

    await screen.close();
    console.debug(PORTONE_LOG_PREFIX, 'after');
    assert.equal(seen.length, 5);
  } finally {
    console.debug = originalDebug;
    console.warn = originalWarn;
  }
});

test('목업 모드에 키가 있으면 「본인인증 하기」는 테스트 창이 아니라 포트원 창을 열고, 마치면 목업이 받는다', async () => {
  const screen = await openScreen(HOST, {}, newClient(), 'android');
  let outcome!: Promise<unknown>;
  await screen.run(() => {
    outcome = settle(startIdentityVerification('iv-signup-1'));
  });
  assert.equal(getTestIdentityOpenId(), 0);
  assert.equal(sdk(screen)?.request.identityVerificationId, 'iv-signup-1');
  await screen.run(() => sdk(screen)?.onComplete(done('iv-signup-1')));
  assert.deepEqual(await outcome, { kind: 'done', identityVerificationId: 'iv-signup-1' });
});

test('계정 찾기처럼 ID 없이 열면 앱이 UUID 를 만들고, 취소하면 IDENTITY_FAILED', async () => {
  const screen = await openScreen(HOST, {}, newClient(), 'android');
  let outcome!: Promise<unknown>;
  await screen.run(() => {
    outcome = settle(startIdentityVerification());
  });
  assert.match(sdk(screen)?.request.identityVerificationId ?? '', /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  await screen.back();
  assert.deepEqual(await outcome, { error: 'IDENTITY_FAILED' });
});

test('crypto.randomUUID 도 기기 난수(expo-crypto)도 없으면 창을 열지 않는다(추측 가능한 Math.random 으로 만들지 않음)', async () => {
  const screen = await openScreen(HOST, {}, newClient(), 'android');
  // 시험의 expo-crypto 는 가짜라 randomUUID 가 값을 주지 못한다. node 의 crypto.randomUUID 도 잠깐 가린다
  Object.defineProperty(globalThis.crypto, 'randomUUID', { value: undefined, configurable: true });
  try {
    let outcome!: Promise<unknown>;
    await screen.run(() => {
      outcome = settle(startIdentityVerification());
    });
    assert.deepEqual(await outcome, { error: 'IDENTITY_NOT_READY' });
    assert.equal(sdk(screen), undefined);
  } finally {
    delete (globalThis.crypto as { randomUUID?: unknown }).randomUUID;
  }
  assert.equal(typeof globalThis.crypto.randomUUID, 'function');
});

test('F1h 계정 찾기(안드로이드): 앱 창을 취소하면 토스트 뒤 「본인인증 하기」로 남는다', async () => {
  useToastStore.getState().show(null as unknown);
  const screen = await openScreen(F1H, {}, newClient(), 'android');
  await screen.press('본인인증 하기');
  assert.ok(sdk(screen));
  // 화면(F1h)의 Page 가 아니라 창의 Page(「본인인증」)의 원형 뒤로
  const windowPage = screen.parts('Page').find((page) => page.title === '본인인증') as { onBack: () => void } | undefined;
  assert.ok(windowPage);
  await screen.run(() => windowPage.onBack());
  assert.ok(await screen.until(() => useToastStore.getState().current?.message === '본인인증을 마치지 못했어요. 다시 해 주세요.'));
  assert.equal(shown(screen), false);
  assert.ok(screen.canPress('본인인증 하기'));
  assert.equal(screen.navigations.length, 0);
});

test('F1h 계정 찾기(안드로이드): 창이 떠 있을 때 뒤로 버튼은 창만 닫고 화면은 그대로다', async () => {
  useToastStore.getState().show(null as unknown);
  const screen = await openScreen(F1H, {}, newClient(), 'android');
  await screen.press('본인인증 하기');
  assert.equal(shown(screen), true);
  await screen.run(() => assert.equal(pressHardwareBack(), true));
  assert.equal(shown(screen), false);
  assert.ok(await screen.until(() => useToastStore.getState().current?.message === '본인인증을 마치지 못했어요. 다시 해 주세요.'));
  assert.ok(screen.canPress('본인인증 하기'));
  assert.deepEqual(screen.navigations, []);
});

test('F1h 계정 찾기(iOS): 앱 창을 마치면 창이 다 닫힌 뒤 아이디 찾기(API-USR-16, 17)로 이어져 아이디 확인이 보인다', async () => {
  const screen = await openScreen(F1H, {}, newClient(), 'ios');
  await screen.press('본인인증 하기');
  const id = sdk(screen)?.request.identityVerificationId ?? '';
  assert.ok(id);
  await screen.run(() => sdk(screen)?.onComplete(done(id)));
  // 창이 다 닫히기 전에는 다음으로 가지 않는다
  assert.equal(screen.button('이 아이디로 로그인'), undefined);
  await screen.run(() => modal(screen)?.onDismiss());
  assert.ok(await screen.until(() => screen.button('이 아이디로 로그인') !== undefined));
  assert.equal(modal(screen), undefined);
});

/** 개발 모드로 바꾸고 모든 console 출력을 글로 모은다. restore 로 되돌린다 */
function captureDevLogs() {
  const g = globalThis as { __DEV__?: unknown };
  const levels = ['log', 'info', 'warn', 'error', 'debug'] as const;
  const saved = { dev: g.__DEV__, ...Object.fromEntries(levels.map((level) => [level, console[level]])) } as Record<string, unknown>;
  const lines: string[] = [];
  const show = (value: unknown) => {
    if (typeof value === 'string') return value;
    try {
      return `${String(value)} ${JSON.stringify(value)}`;
    } catch {
      return String(value);
    }
  };
  for (const level of levels) {
    console[level] = (...args: unknown[]) => {
      lines.push(args.map(show).join(' '));
    };
  }
  g.__DEV__ = true;
  return {
    /** 창이 열릴 때마다 남는 고정된 한 줄(COVER_LOG)은 빼고 본다. 그 줄은 PortOneIdentityWindow.keyboard.test.ts 가 본다 */
    get lines() {
      return lines.filter((line) => line !== windowModule.COVER_LOG);
    },
    restore: () => {
      g.__DEV__ = saved.dev;
      for (const level of levels) console[level] = saved[level] as (...args: unknown[]) => void;
    },
  };
}

test('12.22 아이폰: 브라우저 SDK 가 준비 뒤 오류를 던지면(onError) 창이 잠깐 떴다 닫히고, 개발 모드 로그에는 까닭 코드만 남는다', async () => {
  const logs = captureDevLogs();
  try {
    const { screen, waiting } = await openWindow();
    assert.equal(shown(screen), true);
    // SDK 페이지가 postMessage 로 보내는 오류 모양: { ...e, message } (code 와 포트원 글)
    const thrown = Object.assign(new Error('본인인증 창 호출에 실패하였습니다. redirectUrl은 http:// 또는 https://로 시작해야 합니다.'), {
      code: 'UnknownError',
    });
    await screen.run(() => sdk(screen)?.onError(thrown));
    assert.deepEqual(await waiting, { error: 'IDENTITY_WINDOW_FAILED' });
    assert.equal(shown(screen), false);
    assert.deepEqual(logs.lines, ['[바로바로 포트원 창] 끝: sdk-error UnknownError']);
  } finally {
    logs.restore();
  }
});

test('개발 모드 로그는 창이 끝난 까닭마다 한 줄이고 본인인증 ID, 주소, 포트원 글, 상점 ID, 채널 키를 담지 않는다', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const logs = captureDevLogs();
  const ID_URL = `${PG_PAGE}?identityVerificationId=iv-test-1`;
  try {
    let run = await openWindow();
    await run.screen.run(() => sdk(run.screen)?.onError(Object.assign(new Error('fake 포트원 글 iv-test-1'), { code: 'iv-test-1' })));
    await run.waiting;
    await closeScreens();

    run = await openWindow();
    await run.screen.run(() => sdk(run.screen)?.onLoadEnd({ nativeEvent: { url: ID_URL, code: -1009, description: `fake ${ID_URL}` } }));
    await run.waiting;
    await closeScreens();

    run = await openWindow();
    await run.screen.run(() => sdk(run.screen)?.onHttpError({ nativeEvent: { url: ID_URL, statusCode: 503, description: 'fake' } }));
    await run.waiting;
    await closeScreens();

    run = await openWindow();
    await run.screen.run(() => sdk(run.screen)?.onRenderProcessGone());
    await run.waiting;
    await closeScreens();

    run = await openWindow();
    await run.screen.run(() => mock.timers.tick(windowModule.SDK_SCRIPT_LIMIT_MS));
    await run.waiting;
    await closeScreens();

    run = await openWindow();
    const cancelled = { ...done('iv-test-1'), code: 'FAILURE_TYPE_PG', message: 'fake 취소 iv-test-1', pgCode: 'fake', pgMessage: 'cancel' };
    await run.screen.run(() => sdk(run.screen)?.onComplete(cancelled));
    await run.waiting;
    await closeScreens();

    run = await openWindow();
    await run.screen.run(() => sdk(run.screen)?.onComplete(done('iv-test-1')));
    await run.waiting;
    await closeScreens();

    run = await openWindow();
    await run.screen.back();
    await run.waiting;
    await closeScreens();

    run = await openWindow();
    await run.screen.run(() => setPathname('/(auth)/login'));
    await run.waiting;
    await closeScreens();

    run = await openWindow();
    await run.screen.run(() => {
      void settle(openPortOneIdentity('iv-test-2'));
    });
    await run.waiting;
    // 새 창이 열린 채 창 자리가 사라짐
    await closeScreens();

    assert.deepEqual(await settle(openPortOneIdentity('iv-test-3')), { error: 'IDENTITY_NOT_READY' });

    assert.deepEqual(logs.lines, [
      '[바로바로 포트원 창] 끝: sdk-error ?',
      '[바로바로 포트원 창] 끝: load-error -1009',
      '[바로바로 포트원 창] 끝: http 503',
      '[바로바로 포트원 창] 끝: process-gone',
      '[바로바로 포트원 창] 끝: no-webview-timeout',
      '[바로바로 포트원 창] 끝: result failed FAILURE_TYPE_PG',
      '[바로바로 포트원 창] 끝: result ok',
      '[바로바로 포트원 창] 끝: cancel back',
      '[바로바로 포트원 창] 끝: cancel path',
      '[바로바로 포트원 창] 끝: cancel replaced',
      '[바로바로 포트원 창] 끝: cancel host-gone',
      '[바로바로 포트원 창] 끝: no-host',
    ]);
    const all = logs.lines.join('\n');
    for (const secret of ['iv-test', 'store-test', 'channel-key-test', '://', 'pg.example', '포트원 글', '취소']) {
      assert.equal(all.includes(secret), false, secret);
    }
  } finally {
    logs.restore();
  }
});

test('출시 빌드(__DEV__ 가 false)에서는 창이 끝나도 까닭 로그를 남기지 않는다', async () => {
  const logs = captureDevLogs();
  (globalThis as { __DEV__?: unknown }).__DEV__ = false;
  try {
    const { screen, waiting } = await openWindow();
    await screen.run(() => sdk(screen)?.onError(Object.assign(new Error('fake'), { code: 'UnknownError' })));
    await waiting;
    assert.deepEqual(logs.lines, []);
  } finally {
    logs.restore();
  }
});

test('iOS: 인증을 마친 뒤 창이 닫히길 기다리는 사이 새 창, 창 자리 사라짐, 화면 떠남으로 취소되면 끝 로그는 돌려준 취소 한 줄뿐이다(PR #77 코드래빗)', async () => {
  const cases = [
    {
      by: 'replaced',
      act: async (screen: Screen) => {
        await screen.run(() => {
          void settle(openPortOneIdentity('iv-test-2'));
        });
      },
    },
    { by: 'host-gone', act: (screen: Screen) => screen.close() },
    { by: 'path', act: (screen: Screen) => screen.run(() => setPathname('/(auth)/login')) },
  ] as const;
  for (const { by, act } of cases) {
    const logs = captureDevLogs();
    try {
      const { screen, waiting } = await openWindow('iv-test-1', 'ios');
      await screen.run(() => sdk(screen)?.onComplete(done('iv-test-1')));
      // 창은 숨겼지만 아직 닫히는 중(onDismiss 전): 결과도 로그도 넘기지 않았다
      assert.equal(modal(screen)?.visible, false, by);
      assert.equal(await peek(waiting), 'pending', by);
      assert.deepEqual(logs.lines, [], by);

      await act(screen);
      // 기다리던 쪽은 취소를 받았고, 로그도 그 취소 한 줄이다
      assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: true }, by);
      assert.deepEqual(logs.lines, [`[바로바로 포트원 창] 끝: cancel ${by}`], by);

      // 늦게 온 닫힘 알림(onDismiss)으로 앞 결과가 다시 로그에 남지 않는다
      await screen.run(() => modal(screen)?.onDismiss());
      assert.deepEqual(logs.lines, [`[바로바로 포트원 창] 끝: cancel ${by}`], by);
    } finally {
      logs.restore();
      mock.timers.reset();
      await closeScreens();
    }
  }
});

test('iOS: 닫힘 알림(onDismiss)을 받아 결과를 넘길 때 끝 로그를 한 줄 쓴다(그 전에는 쓰지 않음)', async () => {
  const logs = captureDevLogs();
  try {
    const { screen, waiting } = await openWindow('iv-test-1', 'ios');
    await screen.run(() => sdk(screen)?.onComplete(done('iv-test-1')));
    assert.deepEqual(logs.lines, []);
    await screen.run(() => modal(screen)?.onDismiss());
    assert.deepEqual(await waiting, { identityVerificationId: 'iv-test-1', failed: false });
    assert.deepEqual(logs.lines, ['[바로바로 포트원 창] 끝: result ok']);
  } finally {
    logs.restore();
  }
});
