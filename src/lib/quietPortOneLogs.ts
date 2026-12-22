// 포트원 React Native SDK 와 웹뷰 로그 끄기(휴대폰 앱만), 주인 탁유진
// 본인인증 ID 와 포트원 글은 로그에 남기지 않는다(AGENTS.md). 그런데 다음 로그가 그 값을 담을 수 있다.
// - SDK 0.8.2: console.debug('[@portone/react-native-sdk]', ...)로 요청(본인인증 ID, 상점 ID, 채널 키)과 돌아온 주소(결과 쿼리)를,
//   인증 앱을 열지 못하면 console.warn 으로 그 주소를 남긴다. → quietPortOneLogs(창 자리가 있는 동안)
// - react-native-webview 14.0.1(src/WebViewShared.tsx): 페이지를 못 읽으면 console.warn('Encountered an error loading page', nativeEvent)
//   (nativeEvent.url 에 본인인증 ID 나 결과 값이 있을 수 있음). 허용 목록 밖 주소면 「Can't open url: 주소」,
//   「Error opening URL: 」 + 오류(주소가 들어 있음). onHttpError 는 로그를 남기지 않는다. → quietWebViewUrlLogs(창이 열린 동안)
// 그래서 첫 값이 위 글로 시작하는 debug, warn 만 버리고, 다른 로그는 그대로 둔다.
// 없애려면 PortOneIdentityWindow.tsx 의 해당 한 줄과 이 파일을 지우면 된다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/** SDK 가 모든 로그 앞에 붙이는 글 */
export const PORTONE_LOG_PREFIX = '[@portone/react-native-sdk]';

/** react-native-webview 14.0.1 이 주소를 담아 남기는 로그의 앞 글(src/WebViewShared.tsx) */
export const WEBVIEW_URL_LOG_PREFIXES = ['Encountered an error loading page', "Can't open url: ", 'Error opening URL: '] as const;

type LogFn = (...args: unknown[]) => void;
type ConsoleLike = { debug: LogFn; warn: LogFn };
type Predicate = (args: readonly unknown[]) => boolean;

const startsWithAny = (args: readonly unknown[], prefixes: readonly string[]) => {
  const head = args[0];
  return typeof head === 'string' && prefixes.some((prefix) => head.startsWith(prefix));
};

/** 포트원 SDK 가 남긴 로그인지 */
export function isPortOneLog(args: readonly unknown[]): boolean {
  return startsWithAny(args, [PORTONE_LOG_PREFIX]);
}

/** 웹뷰가 주소를 담아 남긴 로그인지 */
export function isWebViewUrlLog(args: readonly unknown[]): boolean {
  return startsWithAny(args, WEBVIEW_URL_LOG_PREFIXES);
}

/** console 하나에 걸어 둔 거름. 거름(entry)마다 따로 넣고 빼서, 같은 거름을 두 곳이 켜도 하나가 꺼질 때 남는다 */
type Installed = { filters: Set<{ predicate: Predicate }>; restore: () => void };
const installed = new WeakMap<ConsoleLike, Installed>();

/**
 * predicate 에 맞는 debug, warn 로그를 버린다. 돌려받은 함수를 부르면 그 거름을 뺀다.
 * console 은 한 번만 감싸고, 마지막 거름을 뺄 때 돌려놓는다. 그사이 다른 코드가 console 을 다시 감쌌으면
 * 그 감싼 것을 덮어쓰지 않고 우리 거름만 멈춘다
 */
export function quietLogs(predicate: Predicate, target: ConsoleLike = console as unknown as ConsoleLike): () => void {
  let entry = installed.get(target);
  if (!entry) {
    const filters = new Set<{ predicate: Predicate }>();
    const originalDebug = target.debug;
    const originalWarn = target.warn;
    let active = true;
    const drops = (args: unknown[]) => active && [...filters].some((filter) => filter.predicate(args));
    const debug: LogFn = (...args) => {
      if (drops(args)) return;
      originalDebug.apply(target, args);
    };
    const warn: LogFn = (...args) => {
      if (drops(args)) return;
      originalWarn.apply(target, args);
    };
    target.debug = debug;
    target.warn = warn;
    entry = {
      filters,
      restore: () => {
        active = false;
        if (target.debug === debug) target.debug = originalDebug;
        if (target.warn === warn) target.warn = originalWarn;
      },
    };
    installed.set(target, entry);
  }
  const mine = entry;
  const filter = { predicate };
  mine.filters.add(filter);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    mine.filters.delete(filter);
    if (mine.filters.size === 0) {
      mine.restore();
      installed.delete(target);
    }
  };
}

/** 포트원 SDK 로그를 버린다(창 자리가 있는 동안) */
export function quietPortOneLogs(target?: ConsoleLike): () => void {
  return quietLogs(isPortOneLog, target);
}

/** 웹뷰가 주소를 담아 남기는 로그를 버린다(포트원 창이 열린 동안. 앱의 다른 웹뷰 로그를 오래 막지 않게) */
export function quietWebViewUrlLogs(target?: ConsoleLike): () => void {
  return quietLogs(isWebViewUrlLog, target);
}
