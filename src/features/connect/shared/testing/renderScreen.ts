// 연결 화면(.tsx)을 node --test 에서 실제 React 로 돌려 보는 도우미(테스트 전용, 앱이 불러오지 않음). 주인 진성민
// 화면, API 훅, 목업은 실제 파일을 그대로 쓰고, 그리기만 가짜로 바꾼다: react-native, src/ui, 아이콘, expo-router 는 받은 값만 기록한다.
// 그래서 버튼이 잠겼는지, 눌렀을 때 무엇을 보내고 어디로 가는지를 모양과 상관없이 본다. 새 패키지 없이 이미 있는 typescript 와 react-dom 만 쓴다.

import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type * as Query from '@tanstack/react-query';
import ts from 'typescript';

type Props = Record<string, unknown>;
type Navigation = { how: 'push' | 'replace' | 'dismissTo' | 'dismissAll' | 'back'; to?: unknown; options?: unknown };

const nodeRequire = createRequire(import.meta.url);
const SRC = fileURLToPath(new URL('../../../../', import.meta.url));

// 목업으로 돌린다(client.ts 가 불러올 때 읽음). act 는 개발용 React 에만 있다
process.env.EXPO_PUBLIC_USE_MOCK = '1';
const g = globalThis as Record<string, unknown>;
g.__DEV__ = false;
g.IS_REACT_ACT_ENVIRONMENT = true;

/** react-dom 이 뿌리로 받아 주는 가장 작은 DOM. 화면은 실제 태그를 하나도 그리지 않는다 */
function fakeRoot() {
  const listen = { addEventListener: () => undefined, removeEventListener: () => undefined };
  const document = { ...listen, nodeType: 9, nodeName: '#document', activeElement: null, defaultView: globalThis };
  g.window ??= globalThis;
  g.HTMLIFrameElement ??= class {};
  g.document ??= document;
  return { ...listen, nodeType: 1, nodeName: 'DIV', tagName: 'DIV', namespaceURI: 'http://www.w3.org/1999/xhtml', ownerDocument: document, textContent: '' };
}

const React = nodeRequire('react') as typeof import('react');
const { createRoot } = nodeRequire('react-dom/client') as {
  createRoot: (root: unknown) => { render: (element: unknown) => void; unmount: () => void };
};

/** 화면이 쓰는 것과 같은 TanStack Query. 테스트도 이것을 쓴다(import 하면 다른 사본이라 onlineManager 등이 따로 논다) */
export const query = nodeRequire('@tanstack/react-query') as typeof Query;
// node 에는 window 가 없어 서버로 보고 다시 읽기 간격을 끄므로, 앱처럼 돌게 한다
query.environmentManager.setIsServer(() => false);

/** 지금 화면에 있는 가짜 부품과 그 값 */
const live = new Map<object, { name: string; props: Props }>();
const navigations: Navigation[] = [];
const prevention = { on: false, onBack: () => undefined as void };
const screen = { platform: 'ios' };

/** 이름만 있는 가짜 부품. 값을 기록하고 안에 든 것(children, footer 등)만 이어 그린다 */
function fakeComponent(name: string) {
  return function Fake(props: Props) {
    const key = React.useRef({}).current;
    React.useLayoutEffect(() => {
      live.set(key, { name, props });
    });
    React.useLayoutEffect(
      () => () => {
        live.delete(key);
      },
      [key],
    );
    const { children, footer, progress, right, icon, devInput } = props;
    return React.createElement(React.Fragment, null, ...[children, footer, progress, right, icon, devInput].filter((part) => isNode(part)) as never[]);
  };
}

/** 글자는 기록만 하고 그리지 않는다(실제 글 노드를 만들지 않게) */
function isNode(part: unknown): boolean {
  if (Array.isArray(part)) return part.every((item) => !['string', 'number'].includes(typeof item));
  return typeof part === 'object' && part !== null;
}

function textOf(part: unknown): string {
  if (typeof part === 'string' || typeof part === 'number') return String(part);
  if (Array.isArray(part)) return part.map(textOf).join('');
  if (typeof part === 'object' && part !== null && 'props' in part) return textOf((part as { props: Props }).props.children);
  return '';
}

/** 무엇을 꺼내도 가짜 부품을 주는 모듈 */
function fakeModule(known: Record<string, unknown> = {}) {
  const made = new Map<string, unknown>();
  return new Proxy(known, {
    get: (target, key) => {
      if (typeof key !== 'string' || key in target) return Reflect.get(target, key);
      if (key === '__esModule') return true;
      if (!made.has(key)) made.set(key, fakeComponent(key));
      return made.get(key);
    },
  });
}

/** 시험 속 주소(usePathname). setPathname 으로 바꾸면 그 훅을 쓰는 부품이 다시 그려진다. closeScreens 가 되돌린다(탁유진 포트원 앱 창 더함) */
const route = { pathname: '/test', segments: [] as string[], listeners: new Set<() => void>() };
function subscribePathname(listener: () => void): () => void {
  route.listeners.add(listener);
  return () => {
    route.listeners.delete(listener);
  };
}

/** 주소가 바뀐 것처럼 한다(다른 화면으로 감). 화면의 run 안에서 부른다 */
export function setPathname(pathname: string): void {
  route.pathname = pathname;
  for (const listener of route.listeners) listener();
}

/** 보는 주소 조각(useSegments)이 바뀐 것처럼 한다. 화면을 그린 뒤면 run 안에서 부른다. closeScreens 가 되돌린다(탁유진 16번 더함) */
export function setSegments(...segments: string[]): void {
  route.segments = segments;
  for (const listener of route.listeners) listener();
}

/** 시험 속 주소 값(useLocalSearchParams)과 화면이 보이는지(useIsFocused). closeScreens 가 되돌린다(탁유진 13번 더함) */
const address = { params: {} as Record<string, string | undefined>, focused: true, listeners: new Set<() => void>() };
function subscribeAddress(listener: () => void): () => void {
  address.listeners.add(listener);
  return () => {
    address.listeners.delete(listener);
  };
}

/** 같은 화면에서 주소 값이 바뀐 것처럼 한다. 화면을 그린 뒤면 run 안에서 부른다 */
export function setSearchParams(params: Record<string, string | undefined>): void {
  address.params = params;
  for (const listener of address.listeners) listener();
}

/** 다른 화면에 가려지거나 다시 보인 것처럼 한다. 화면의 run 안에서 부른다. useNavigation 으로 듣는 blur, focus 도 부른다(탁유진 도우미 뒤로 키 더함) */
export function setFocused(focused: boolean): void {
  address.focused = focused;
  for (const listener of address.listeners) listener();
  for (const listener of [...navigationListeners[focused ? 'focus' : 'blur']]) listener();
}

/** 화면이 듣고 있는 안드로이드 뒤로 키. 나중에 들은 것부터 부른다(탁유진 13번 더함) */
const backHandlers: (() => boolean | null | undefined)[] = [];

/** 안드로이드 뒤로 키를 누른다. 화면이 맡아 처리했으면 true, 아니면(기기 기본 동작) false. 화면의 run 안에서 부른다 */
export function pressHardwareBack(): boolean {
  return [...backHandlers].reverse().some((handler) => handler() === true);
}

/**
 * 하단 탭 화면이 옮겨 갈 때 받는 blur 를 흉내 낼지(setTabBlur). 꺼져 있으면(기본) 옮겨도 화면은 그대로 보이는 것으로 친다.
 * expo-router 는 이어 부른 이동을 한 번에 처리하고, blur 는 처리한 뒤의 모습을 보고 보낸다(useFocusEvents). moves 는 아직 처리하지 않은 이동
 */
const tabBlur = { tab: null as string | null, moves: [] as Navigation[] };

/** 이어 부른 이동을 한 번에 처리한다. 탭도 바뀌고 그 위에 화면도 열렸으면 blur 는 새 탭으로 가고, 있던 탭 화면은 받지 못한다 */
function settleMoves(): void {
  const moves = tabBlur.moves.splice(0);
  if (tabBlur.tab === null) return;
  const isTab = ({ to }: Navigation) => typeof to === 'string' && to.startsWith('/(tabs)/');
  const changed = moves.some((item) => isTab(item) && item.to !== tabBlur.tab);
  const covered = moves.some((item) => item.how === 'push' && !isTab(item));
  if (changed !== covered) setFocused(false);
}

/** tab(예: '/(tabs)/helper')에 있는 하단 탭 화면으로 보고, 옮겨 가면 blur 를 보낸다. closeScreens 가 끈다(탁유진 도우미 뒤로 키 더함) */
export function setTabBlur(tab: string): void {
  tabBlur.tab = tab;
}

/** 간 곳을 기록한다. 이동 옵션({ withAnchor: true } 등)은 줬을 때만 넣는다(탁유진 13번 더함) */
const move = (how: Navigation['how']) => (to: unknown, options?: unknown) => {
  const made: Navigation = options === undefined ? { how, to } : { how, to, options };
  navigations.push(made);
  if (tabBlur.tab !== null && tabBlur.moves.push(made) === 1) queueMicrotask(settleMoves);
};

/** useNavigation 으로 듣는 함수: 하단 탭 누름, 화면이 가려짐, 다시 보임. closeScreens 가 비운다 */
const navigationListeners = { tabPress: new Set<() => void>(), blur: new Set<() => void>(), focus: new Set<() => void>() };
const tabNavigation = {
  addListener: (type: keyof typeof navigationListeners, listener: () => void) => {
    navigationListeners[type]?.add(listener);
    return () => void navigationListeners[type]?.delete(listener);
  },
};

/** 화면이 useNavigation 으로 듣고 있는 blur, focus 의 수. 옮긴 뒤 남은 것이 없는지 본다(탁유진 도우미 뒤로 키 더함) */
export const focusListenerCount = (): number => navigationListeners.blur.size + navigationListeners.focus.size;

/** 지금 보이는 탭을 다시 누른 것처럼 한다. 화면의 run 안에서 부른다 */
export function pressTab(): void {
  for (const listener of navigationListeners.tabPress) listener();
}

const router = {
  push: move('push'),
  replace: move('replace'),
  dismissTo: move('dismissTo'),
  back: () => navigations.push({ how: 'back' }),
  canGoBack: () => true,
  canDismiss: () => true,
  dismissAll: () => navigations.push({ how: 'dismissAll' }),
  setParams: () => undefined,
};

/**
 * 손서명칸(src/ui/sign/SignaturePad.tsx)이 그림을 PNG 로 만들 때 받는 값(1x1 PNG). 시험이 바꿔 끼울 수 있다(빈 값이면 만들기 실패).
 * 가짜 Svg 는 react-native-svg 의 toDataURL(콜백으로 base64) 모양만 흉내 낸다(서명 화면 4.4.3(2/2) 더함)
 */
export const fakeSvg: { pngBase64: string; toDataURL: (callback: (base64: string) => void) => void } = {
  pngBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  /** 만드는 때를 늦춰 보려면 바꿔 끼운다 */
  toDataURL: (callback) => callback(fakeSvg.pngBase64),
};
const FakeSvg = React.forwardRef(function FakeSvg(props: Props, ref: React.Ref<unknown>) {
  React.useImperativeHandle(ref, () => ({ toDataURL: (callback: (base64: string) => void) => fakeSvg.toDataURL(callback) }));
  return fakeComponent('Svg')(props);
});

/** 모양 값(theme, styles)은 무엇을 꺼내도 빈 값 */
const anyValue: unknown = new Proxy(() => undefined, { get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : anyValue) });
const stylesModule = new Proxy({}, { get: (_target, key) => (key === '__esModule' ? true : anyValue) });

/**
 * 기기의 「동작 줄이기」. 화면을 그리기 전에는 바로, 그린 뒤면 run 안에서 부른다. closeScreens 가 끈다(탁유진 홈 돌아가는 단어 더함).
 * listeners 는 화면이 듣고 있는 함수(화면을 닫으면 비어야 한다)
 */
export const motion = { reduce: false, listeners: new Set<(reduce: boolean) => void>() };
export function setReduceMotion(reduce: boolean): void {
  motion.reduce = reduce;
  for (const listener of motion.listeners) listener(reduce);
}

/** iOS 읽기 도구에 읽어 준 글. closeScreens 가 비운다(탁유진 기억한 답 고치기 더함) */
export const announced: string[] = [];

/** 움직이는 값. 움직임은 바로 끝난 것으로 친다. interpolate 는 어느 값을 보는지만 남긴다 */
export class FakeAnimatedValue {
  value: number;
  constructor(value: number) {
    this.value = value;
  }
  setValue(value: number): void {
    this.value = value;
  }
  interpolate(): { from: FakeAnimatedValue } {
    return { from: this };
  }
}

type RootState = { type: string; index: number; routes: { name: string; state?: RootState }[] };
/** 실제 expo-router 는 뿌리 스택을 __root 한 겹에 싸서 준다 */
const wrapped = (state: RootState): RootState => ({ type: 'stack', index: 0, routes: [{ name: '__root', state }] });
const ROOT_STATE = wrapped({ type: 'stack', index: 1, routes: [{ name: '(tabs)' }, { name: 'contract' }] });
let rootState = ROOT_STATE;

/** 쌓인 화면 모습(useRootNavigationState)을 바꾼다. 화면을 그리기 전에 부른다. closeScreens 가 되돌린다(탁유진 4.1.4 더함) */
export function setRootState(state: RootState): void {
  rootState = wrapped(state);
}

const FAKES: Record<string, unknown> = {
  'react-native': fakeModule({
    Platform: {
      get OS() {
        return screen.platform;
      },
    },
    // flatten 은 글자 줄이기(FitText, 약속 카드)가 쓴다. 모양 값은 기록하지 않으므로 빈 값(탁유진 10번 더함)
    StyleSheet: { create: (styles: unknown) => styles, flatten: () => ({}) },
    AppState: { currentState: 'active', addEventListener: () => ({ remove: () => undefined }) },
    Keyboard: { dismiss: () => undefined },
    Linking: { openSettings: () => undefined },
    // PIN 확인(F1i)을 그리는 화면(갚기 F6a)용. 뒤로 키는 pressHardwareBack 으로 누르고, 화면 크기는 390x844(탁유진 10번 더함)
    BackHandler: {
      addEventListener: (_event: string, handler: () => boolean | null | undefined) => {
        backHandlers.push(handler);
        return { remove: () => void backHandlers.splice(backHandlers.indexOf(handler), 1) };
      },
    },
    useWindowDimensions: () => ({ width: 390, height: 844, scale: 1, fontScale: 1 }),
    // 손서명칸. 받은 설정(onPanResponderGrant 등)을 panHandlers 에 그대로 실어, 시험이 그 View 를 찾아 손가락 움직임을 흉내 낸다(4.4.3(2/2) 더함)
    PanResponder: { create: (config: unknown) => ({ panHandlers: { panConfig: config } }) },
    // 홈의 이름 알약과 돌아가는 단어(탁유진 홈 돌아가는 단어 더함)
    AccessibilityInfo: {
      announceForAccessibility: (text: string) => void announced.push(text),
      isReduceMotionEnabled: () => Promise.resolve(motion.reduce),
      addEventListener: (_event: string, listener: (reduce: boolean) => void) => {
        motion.listeners.add(listener);
        return { remove: () => void motion.listeners.delete(listener) };
      },
    },
    Easing: { bezier: () => (t: number) => t },
    Animated: {
      View: fakeComponent('AnimatedView'),
      Value: FakeAnimatedValue,
      timing: (value: FakeAnimatedValue, { toValue }: { toValue: number }) => ({ start: () => value.setValue(toValue), stop: () => undefined }),
    },
  }),
  'react-native-svg': fakeModule({ default: FakeSvg }),
  'expo-router': fakeModule({
    // <Stack.Screen options> 는 받은 값만 기록한다(F1i, 갚기 F6a 가 밀어서 뒤로를 켜고 끈다. 탁유진 10번 더함)
    Stack: Object.assign(fakeComponent('Stack'), { Screen: fakeComponent('StackScreen') }),
    // 훅 밖에서 쓰는 router(약속 상세 링크, 갚기 F6a)도 useRouter 와 같은 기록(탁유진 10번 더함)
    router,
    useRouter: () => router,
    useIsFocused: () => React.useSyncExternalStore(subscribeAddress, () => address.focused),
    // 본인인증 창 자리(TestIdentityWindow, PortOneIdentityWindow)가 주소가 바뀌면 창을 닫는다. setPathname 으로 바꾼다(탁유진 포트원 앱 창 더함)
    usePathname: () => React.useSyncExternalStore(subscribePathname, () => route.pathname),
    // 지금 보는 주소 조각. 하단 탭과 알림함 주소가 본다. setSegments 로 바꾼다(탁유진 16번 더함)
    useSegments: () => React.useSyncExternalStore(subscribePathname, () => route.segments),
    // 뿌리 이동 상태(쌓인 화면 수). 로그인이 끝났을 때 보내는 부품(SessionEndWatcher)이 본다. 시험에서는 약속 화면 하나가 홈 위에 쌓인 모습(탁유진 4.1.4 더함)
    useRootNavigationState: () => rootState,
    // 주소 값을 읽는 화면. 시험에서는 setSearchParams 로 넣지 않으면 주소 값이 없다: 약속 상세 F5c 의 section 등(탁유진 11번 더함),
    // 모바일 웹 복귀 주소 값(F1b, F1h, F1j 의 useIdentityReturn, 탁유진 포트원 앱 창 더함)
    useLocalSearchParams: () => React.useSyncExternalStore(subscribeAddress, () => address.params),
    // 로그인 문(MemberGate)이 막은 화면의 주소 값. 시험에서는 위와 같은 값(탁유진 4.1.6 더함)
    useGlobalSearchParams: () => React.useSyncExternalStore(subscribeAddress, () => address.params),
    // 화면이 보이는 동안만 돈다. setFocused(false) 면 정리하고, 다시 true 면 새로 돈다(탁유진 16번 더함)
    useFocusEffect: (effect: () => void | (() => void)) => {
      const focused = React.useSyncExternalStore(subscribeAddress, () => address.focused);
      React.useEffect(() => (focused ? effect() : undefined), [effect, focused]);
    },
    // 하단 탭 누름과 blur, focus 를 듣는 화면(도우미 F5d). pressTab 과 setFocused 가 듣는 함수를 부른다(탁유진 15번 더함)
    useNavigation: () => tabNavigation,
    usePreventRemove: (on: boolean, onBack: (event: { repeat: () => void }) => void) => {
      React.useLayoutEffect(() => {
        prevention.on = on;
        prevention.onBack = () => onBack({ repeat: router.back });
      });
      return () => {
        prevention.on = false;
      };
    },
  }),
  'expo-camera': fakeModule({ useCameraPermissions: () => [{ granted: true, status: 'granted', canAskAgain: true }, () => undefined, () => undefined] }),
  'expo-secure-store': {},
  'react-native-safe-area-context': fakeModule({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }),
};

/** 네이티브 패키지의 가짜에 값을 끼운다(안드로이드 PDF 보기 시험의 expo-file-system 등, 4.4.10 더함). 그 패키지를 쓰는 파일을 읽기 전에 부른다 */
export function fakePackage(name: string, known: Record<string, unknown>): void {
  Object.assign((FAKES[name] ??= fakeModule()) as object, known);
}

/** 그대로 쓰는 패키지. 나머지(그림, 네이티브)는 가짜 */
const REAL_PACKAGES = /^(react|react\/jsx-runtime|@tanstack\/react-query|zustand)$/;

const modules = new Map<string, { exports: unknown }>();

function resolveFile(request: string, from: string): string {
  const base = request.startsWith('@/') ? join(SRC, request.slice(2)) : join(dirname(from), request);
  const found = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find((path) => existsSync(path) && extname(path) !== '');
  if (!found) throw new Error(`${from} 에서 ${request} 를 찾지 못함`);
  return found;
}

/** src 아래 파일을 CommonJS 로 바꿔 돌린다. 그리는 부품만 가짜로 바꾼다 */
function load(file: string): unknown {
  const cached = modules.get(file);
  if (cached) return cached.exports;
  const module = { exports: {} as unknown };
  modules.set(file, module);
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const require = (request: string): unknown => {
    if (request in FAKES) return FAKES[request];
    if (/\.(svg|png|jpg)$/.test(request)) return { __esModule: true, default: fakeComponent(request) };
    if (/\.styles$/.test(request) || request.endsWith('ui/theme')) return stylesModule;
    // useTabBarSpace 는 하단 탭이 있는 화면(내 정보 F10a)이 아래를 비우는 높이(탁유진 13번 더함)
    // RoleRoute 는 그리지 않고 역할로 화면을 고르기만 해서 실제 파일을 쓴다(갚기 F6a 화면 테스트, 탁유진 10번 더함)
    if ((/^@\/ui\/[A-Z]/.test(request) && request !== '@/ui/RoleRoute') || request.endsWith('parts/ConnectIcons')) return fakeModule({ initialOf: (name: string) => name.slice(0, 1), useTabBarSpace: () => 0 });
    if (request.startsWith('@/') || request.startsWith('.')) return load(resolveFile(request, file));
    if (REAL_PACKAGES.test(request)) return nodeRequire(request);
    return (FAKES[request] = fakeModule());
  };
  new Function('require', 'module', 'exports', code)(require, module, module.exports);
  return module.exports;
}

/** src 아래 실제 파일의 내보내기(목업, 스위치, 쿼리 키). 화면과 같은 것을 쓴다 */
export function real<T>(path: string): T {
  return load(resolveFile(`@/${path}`, SRC)) as T;
}

/** 주소로 바로 연 것처럼 돌아갈 화면이 없게 한다. closeScreens 가 되돌린다 */
export function setCanGoBack(on: boolean): void {
  router.canGoBack = () => on;
}

/** 아래에 쌓인 화면이 없어 dismissTo 로 돌아갈 곳이 없게 한다(카카오톡에서 바로 열림). closeScreens 가 되돌린다(탁유진 도우미 뒤로 키 더함) */
export function setCanDismiss(on: boolean): void {
  router.canDismiss = () => on;
}

/** 아직 닫지 않은 화면과 그 쿼리 저장소 */
const opened = new Map<() => void, Query.QueryClient>();

/**
 * 열린 화면을 모두 닫고 쿼리 타이머를 지운다. 테스트마다 afterEach 로 부른다.
 * 중간에 실패해도 화면의 시계(setInterval)가 남아 테스트가 끝나지 않는 일이 없게 한다
 */
export async function closeScreens(): Promise<void> {
  for (const [unmount, client] of opened) {
    await React.act(async () => unmount());
    client.clear();
  }
  opened.clear();
  setCanGoBack(true);
  setCanDismiss(true);
  route.pathname = '/test';
  route.segments = [];
  rootState = ROOT_STATE;
  address.params = {};
  address.focused = true;
  motion.reduce = false;
  tabBlur.tab = null;
  tabBlur.moves.length = 0;
  for (const listeners of Object.values(navigationListeners)) listeners.clear();
  announced.length = 0;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 그릴 화면: src 아래 파일(확장자 없이)과 내보낸 이름 */
export type ScreenFile = { path: string; name: string };

/** 화면을 그린다. 같은 client 로 다시 부르면 나갔다 돌아온 것과 같다 */
export async function openScreen({ path, name }: ScreenFile, props: Props, client: Query.QueryClient, platform: 'ios' | 'web' | 'android' = 'ios') {
  screen.platform = platform;
  live.clear();
  navigations.length = 0;
  prevention.on = false;
  const Screen = real<Record<string, React.ComponentType>>(path)[name];
  const root = createRoot(fakeRoot());
  opened.set(() => root.unmount(), client);
  await React.act(async () => {
    root.render(React.createElement(query.QueryClientProvider, { client }, React.createElement(Screen, props)));
  });

  const all = (type: string) => [...live.values()].filter((part) => part.name === type).map((part) => part.props);
  const run = (action: () => unknown) =>
    React.act(async () => {
      action();
    });
  const button = (label: string) => all('Button').find((part) => part.label === label);
  return {
    navigations,
    /** 화면에 그 글이 있는지 */
    has: (text: string) => all('Text').some((part) => textOf(part.children).includes(text)) || all('StepCard').some((part) => textOf(part.title).includes(text)),
    button,
    /** 버튼이 있고 누를 수 있는지 */
    canPress: (label: string) => {
      const found = button(label);
      return Boolean(found) && !found?.disabled && !found?.busy;
    },
    press: (label: string) => run(() => (button(label) as { onPress: () => void }).onPress()),
    /** 떠 있는 알림창 */
    sheet: () => all('Sheet').find((part) => part.visible),
    sheets: () => all('Sheet'),
    parts: all,
    run,
    /** 앱 뒤로 버튼(앱바) */
    back: () => run(() => (all('Page')[0] as { onBack: () => void }).onBack()),
    /** 안드로이드 뒤로, iOS 밀기를 화면이 가로채는지 */
    holdsBack: () => prevention.on,
    /** 안드로이드 뒤로, iOS 밀기. 화면이 가로채면 그 화면이 할 일을, 아니면 앞 화면으로(탁유진 4.1.3 더함) */
    deviceBack: () => run(() => (prevention.on ? prevention.onBack() : router.back())),
    /** 목업 응답(300ms)과 다시 읽기를 기다린다 */
    wait: (ms: number) =>
      React.act(async () => {
        await wait(ms);
      }),
    /** 참이 될 때까지 기다린다. 끝내 아니면 false */
    until: async (done: () => boolean, ms = 5_000) => {
      for (let passed = 0; passed < ms && !done(); passed += 50) {
        await React.act(async () => {
          await wait(50);
        });
      }
      return done();
    },
    close: () =>
      React.act(async () => {
        root.unmount();
      }),
  };
}
