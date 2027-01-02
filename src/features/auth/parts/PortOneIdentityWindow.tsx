// 포트원 본인인증 창(휴대폰 앱 iOS, Android), 주인 탁유진
// 「본인인증 하기」(F1b s4, F1h s1, F1j s1)가 openPortOneIdentity(src/lib/portone.ts)로 열고, 이 창이 포트원 React Native SDK 의
// IdentityVerification 웹뷰를 화면 전체 창(IdentityWindowFrame: iOS 는 Modal, 안드로이드는 앱 화면 위를 덮는 View)에 그린다. 열고 닫기는 src/lib/portoneWindow.ts, 창 자리는 app/_layout.tsx 에 하나.
// 웹은 PortOneIdentityWindow.web.tsx(빈 자리)가 쓰여 웹뷰 패키지가 웹 번들에 들어가지 않는다(웹은 portone.web.ts 가 브라우저 창을 엶).
// - 마침: SDK 가 portone://blank?결과 로 가는 것을 가로채 onComplete 로 준다. code 가 있으면 실패나 취소, 연 ID 와 다른 ID 도 실패(toPortOneResult).
// - 오류: SDK 스크립트가 던진 오류(onError), 웹뷰가 페이지를 못 읽음(인터넷 끊김 등), 인증 페이지가 HTTP 오류 문서(503 등)를 줌(onHttpError),
//   웹뷰 프로세스가 죽음 → 「본인인증 창을 열지 못했어요」. onHttpError 는 react-native-webview 14.0.1 에서 본문서에만 온다
//   (안드로이드 request.isForMainFrame(), iOS navigationResponse.forMainFrame 이고 400 이상). 그림, 스크립트 같은 하위 자원 오류로는 끝내지 않는다(PR #73 코드래빗).
//   SDK 스크립트(cdn.portone.io)를 못 읽으면 SDK 는 아무것도 알려 주지 않아 흰 화면에 머문다. 그래서 SDK 페이지(안드로이드는 about:blank 로
//   알려 올 수 있음)를 다 읽을 때마다 window.PortOne 이 없으면 오류로 알린다(CHECK_SDK, 주소는 스크립트가 스스로 본다).
//   스크립트 읽기가 끝없이 늦으면(읽기 끝 알림이 안 옴) 창을 연 뒤 15초에 CHECK_SDK 를 한 번 더 넣어, 그때도 window.PortOne 이
//   없을 때만 오류로 끝낸다(스크립트가 아직 매달려 있으면 문서에 PortOne 이 없으므로 오류). 바로 끝내지 않는 까닭: 안드로이드가 읽기 끝을
//   about:blank 로만 알리고, 인증 창이 이동 없이 페이지 안 창으로 뜨면(PC 로 보인 안드로이드 태블릿 등) 정상 인증을 중간에 끊을 수 있어서다.
//   웹뷰 손잡이가 없어 확인 스크립트를 넣을 수조차 없으면 바로 오류로 끝낸다. 넣었는데 답이 없으면 PortOne 이 있는 것이라 창을 둔다
//   (스크립트가 돌지 못하는 드문 경우에도 원형 뒤로, 안드로이드 뒤로 버튼으로 언제든 닫을 수 있어 기다림이 끝나지 않는 일은 없다).
//   이 시간은 SDK 단계에만 걸고, 인증 페이지로 넘어가면(읽기 시작이나 끝) 끈다. 그래서 인증 페이지에서 입력하거나 PASS 를 다녀오는 동안에는 걸리지 않는다.
// - 취소: 원형 뒤로, 안드로이드 뒤로 버튼, 창을 연 화면을 떠나 주소가 바뀜, 창 자리가 사라짐. identity.ts 가 IDENTITY_FAILED 로 바꾼다.
// - iOS 는 이 창(Modal)이 다 닫힌 뒤(onDismiss) 결과를 넘긴다. 닫히는 중에 화면이 알림창(F1b a2, Sheet 도 Modal)을 열면 iOS 가 보이지 않기 때문.
//   onDismiss 가 오지 않아도 1.5초 뒤에는 넘긴다(기다림이 끝나지 않는 일이 없게). 안드로이드는 바로 넘긴다.
// - 안드로이드 뒤로 버튼은 웹뷰 안에서 뒤로 가지 않고 창을 닫는다(취소). 인증 페이지는 단계마다 양식을 보내는 페이지라 뒤로 가면
//   「만료된 페이지」가 뜨거나 첫 페이지(SDK)로 돌아가 창을 처음부터 다시 연다. 페이지 안에 이전, 취소 버튼이 있다. iOS 밀어서 뒤로도 같은 이유로 끈다.
// - 안드로이드는 자판이 떠도 우리 쪽 배치를 바꾸지 않는다(Page 의 avoidKeyboard 를 끔, 12.30). 안드로이드 WebView 는 139 부터 자판과 겹친 만큼
//   페이지가 보이는 높이를 스스로 줄이는 것으로 안다. 여기에 Page 가 웹뷰까지 줄이면 두 번 줄어 하얗게 된 것으로 추정한다. 끈 뒤 갤럭시 S24+(Expo Go)에서 페이지가 남는 것을 확인했다(12.30).
//   개발 모드에서는 이 배치로 열렸다는 한 줄(COVER_LOG)을 남겨, 새 코드로 켰는지 개발 서버 터미널에서 알아본다. iOS 는 Page 가 그대로 자판을 피한다.
// - PASS, 카카오 같은 인증 앱은 SDK 가 Linking.openURL 로 연다. 인증 앱에서 돌아오면 웹뷰가 그대로 남아 이어서 portone://blank 로 끝난다.
//   본인인증 요청에는 앱으로 돌아올 주소(appScheme)가 없어(브라우저 SDK 0.2.3 타입), 인증 앱이 baroborrow:// 로 앱을 여는 일은 없다.
//   안드로이드 웹뷰는 이동을 JS 에 묻고 0.25초 안에 답이 없으면 스스로 읽는데(react-native-webview 14.0.1 네이티브 상수, 바꿀 수 없음),
//   intent: 주소를 스스로 읽으면 「주소를 못 읽음」이 되어 창 오류로 끝난다. JS 가 바쁠 때만 생기며 실기기에서 확인한다(docs/frontend.md).
// - 요청에 forceRedirect 를 넣지 않는다(12.22 아이폰 Expo Go 에서 창이 잠깐 떴다 닫힘). 브라우저 SDK(cdn browser-sdk.js)는
//   forceRedirect 가 true 이면 redirectUrl 이 http:// 나 https:// 로 시작하는지 보고 아니면 오류를 던지는데, RN SDK 는
//   redirectUrl 을 늘 portone://blank 로 넣어 창이 준비 요청 뒤 바로 오류(onError)로 끝났다.
//   휴대폰과 태블릿은 포트원이 휴대폰으로 보아(UAParser 기기 종류 mobile, tablet) 리디렉션 방식이라 forceRedirect 없이도 portone://blank 로 돌아온다.
// - 아이패드는 웹뷰가 데스크톱(맥)으로 보여 포트원이 PC 처럼 팝업으로 열고 결과를 프로미스로 주는데, SDK 페이지는 그 결과를 버린다.
//   그래서 아이패드만 아이폰 사파리 User-Agent 를 주어 리디렉션 방식으로 열게 한다(webViewUserAgent).
// - 포트원 테스트 채널 창에는 KG이니시스가 「테스트용입니다」 띠를 보인다. 우리 창도 테스트 채널을 쓰는 동안(PORTONE_TEST_CHANNEL)
//   출시 빌드까지 늘 「테스트 채널」 글을 보인다(기능명세 F-USR-05, AGENTS.md, PR #73 리뷰).
// - 로그: SDK 로그(본인인증 ID, 상점 ID, 결과 주소)는 창 자리가 있는 동안, 웹뷰가 주소를 담아 남기는 경고는 창이 열린 동안 버린다
//   (src/lib/quietPortOneLogs.ts). 포트원 오류 글은 화면과 로그에 쓰지 않는다.
//   개발 모드(__DEV__)에서만 창이 끝난 까닭을 console.info 한 줄로 남긴다(logPortOneEnd, 예: 「[바로바로 포트원 창] 끝: sdk-error UnknownError」).
//   이 창은 까닭을 끝(ending)과 함께 들고 있다가 저장소에 넘길 때(settle) 같이 준다. 로그는 저장소가 기다리던 쪽에 실제로 넘길 때 한 번만 쓴다
//   (iOS 가 닫히길 기다리는 사이 다른 취소가 먼저 넘어가면 그 취소 한 줄만 남음).
//   코드, HTTP 상태 번호, 일의 종류만 담고 본인인증 ID, 주소, 포트원 글, 상점 ID, 채널 키는 담지 않는다.

import { IdentityVerification, type PortOneController } from '@portone/react-native-sdk';
import { usePathname } from 'expo-router';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';

import {
  finishPortOneWindow,
  getPortOneWindow,
  type PortOneEndReason,
  type PortOneWindowOutcome,
  type PortOneWindowRequest,
  registerPortOneWindowHost,
  subscribePortOneWindow,
  toPortOneResult,
  PORTONE_TEST_CHANNEL,
  webViewUserAgent,
} from '@/lib/portoneWindow';
import { quietPortOneLogs, quietWebViewUrlLogs } from '@/lib/quietPortOneLogs';
import { Page } from '@/ui/Page';
import { colors } from '@/ui/theme';

import { IdentityWindowFrame } from './IdentityWindowFrame';
import { styles } from './PortOneIdentityWindow.styles';

/** SDK 가 웹뷰에 읽히는 페이지 주소(SDK 0.8.2 의 baseUrl). 여기서 브라우저 SDK 를 불러 인증 페이지로 넘어간다 */
const SDK_PAGE = 'https://react-native-sdk-content.portone.io/';

/** 창을 연 뒤 이만큼 지나면 가림판을 걷는다(인증 창이 늦거나 페이지 안 창으로 떠도 가리지 않게) */
export const COVER_MS = 4_000;

/** SDK 스크립트 읽기 단계가 이만큼 지나도 끝나지 않으면 CHECK_SDK 로 다시 보고, 스크립트가 없을 때만 창 오류로 끝낸다 */
export const SDK_SCRIPT_LIMIT_MS = 15_000;

/** 안드로이드 개발 모드에서 창이 열릴 때 남기는 한 줄. 새 코드로 켰는지 알아보는 용도라 고정된 글만 쓴다 */
export const COVER_LOG = '[바로바로 포트원 창] 안드로이드 덮개로 열림, 자판 피하기 끔';

/** iOS 에서 창이 닫힌 알림(onDismiss)을 이만큼까지 기다린다. 넘으면 그냥 결과를 넘긴다 */
export const DISMISS_WAIT_MS = 1_500;

/**
 * SDK 페이지에서 브라우저 SDK 스크립트를 못 읽었으면 SDK 의 오류 길(postMessage)로 알린다.
 * 주소는 스크립트가 스스로 본다(안드로이드는 읽기 끝 알림 주소가 about:blank 여도 문서 주소는 SDK 페이지). 인증 페이지에서는 아무것도 하지 않는다
 */
export const CHECK_SDK = `(function () {
  try {
    if (String(window.location.href).indexOf(${JSON.stringify(SDK_PAGE)}) === 0 && typeof window.PortOne === 'undefined') {
      window.ReactNativeWebView.postMessage(JSON.stringify({ error: { code: 'SDK_NOT_LOADED' } }));
    }
  } catch (e) {}
})();
true;`;

/** 웹뷰 읽기 끝 알림. 읽기에 실패하면 code(숫자)와 description 이 붙는다 */
type LoadEndEvent = { nativeEvent: { url?: string; code?: unknown }; preventDefault?: () => void };
type LoadStartEvent = { nativeEvent: { url?: string } };
/** 본문서 HTTP 오류 알림(주소, 상태 번호). 주소는 로그에 남기지 않는다 */
type HttpErrorEvent = { nativeEvent: { statusCode?: unknown } };

/** SDK 페이지(또는 그 전 빈 페이지)인지. 아니면 인증 페이지로 넘어간 것 */
const isSdkStage = (url: string | undefined) => !url || url.startsWith('about:') || url.startsWith(SDK_PAGE);

/** 창 자리: 열린 창이 있으면 그린다. 창 번호가 바뀌면(새로 열림) 웹뷰가 새로 시작한다 */
export function PortOneIdentityWindow() {
  const request = useSyncExternalStore(subscribePortOneWindow, getPortOneWindow, getPortOneWindow);
  const pathname = usePathname();
  useEffect(() => registerPortOneWindowHost(), []);
  // SDK 로그 끄기. 이 한 줄을 지우면 SDK 로그가 다시 나온다(quietPortOneLogs.ts)
  useEffect(() => quietPortOneLogs(), []);
  // 주소가 바뀌면(창을 연 화면을 떠남) 열린 창을 취소로 닫는다. 창을 여는 것만으로는 주소가 바뀌지 않는다
  useEffect(() => () => finishPortOneWindow({ kind: 'cancel' }, undefined, { kind: 'cancel', by: 'path' }), [pathname]);
  if (!request) return null;
  return <PortOneSheet key={request.key} request={request} />;
}

function PortOneSheet({ request }: { request: PortOneWindowRequest }) {
  const { key, storeId, channelKey, identityVerificationId } = request;
  const controller = useRef<PortOneController>(null);
  const coverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scriptTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 먼저 온 끝(결과, 취소, 오류)과 그 까닭(개발 모드 로그). 그 뒤에 오는 것은 버린다 */
  const ending = useRef<{ outcome: PortOneWindowOutcome; reason: PortOneEndReason } | null>(null);
  /** iOS: 창을 닫는 중(Modal 을 숨기고 onDismiss 를 기다림) */
  const [hidden, setHidden] = useState(false);
  /** 첫 인증 페이지가 뜰 때까지만 가림판을 둔다. 그 뒤 페이지 사이 이동은 인증 페이지가 스스로 보인다 */
  const [loading, setLoading] = useState(true);
  // SDK 에 넘길 요청. 같은 창에서는 같은 값이라 웹뷰를 다시 읽지 않는다. 돌아올 주소는 SDK 가 portone://blank 로 정한다.
  // forceRedirect 는 넣지 않는다(브라우저 SDK 가 portone:// 주소와 함께면 오류를 던짐, 파일 머리 설명)
  const sdkRequest = useMemo(() => ({ storeId, channelKey, identityVerificationId }), [storeId, channelKey, identityVerificationId]);
  const userAgent = webViewUserAgent(Platform as { OS: string; isPad?: boolean });

  const stopScriptTimer = () => {
    if (scriptTimer.current) clearTimeout(scriptTimer.current);
    scriptTimer.current = null;
  };

  /** 이 창(key)이 아직 열려 있을 때만 기다리던 쪽에 넘긴다. 앞 창이 늦게 보낸 결과는 저장소가 버린다 */
  const settle = () => {
    if (dismissTimer.current) clearTimeout(dismissTimer.current);
    dismissTimer.current = null;
    if (ending.current) finishPortOneWindow(ending.current.outcome, key, ending.current.reason);
  };

  const finish = (outcome: PortOneWindowOutcome, reason: PortOneEndReason) => {
    if (ending.current) return;
    ending.current = { outcome, reason };
    stopScriptTimer();
    if (Platform.OS !== 'ios') return settle();
    // iOS: 다 닫힌 뒤 넘긴다(바로 알림창을 열어도 보이게). onDismiss 가 안 와도 잠시 뒤 넘긴다
    setHidden(true);
    dismissTimer.current = setTimeout(settle, DISMISS_WAIT_MS);
  };
  const cancel = () => finish({ kind: 'cancel' }, { kind: 'cancel', by: 'back' });
  const fail = (reason: PortOneEndReason) => finish({ kind: 'error' }, reason);
  /** SDK 가 알린 오류. 포트원 오류 글(message)은 읽지 않고 code 만 로그 까닭에 쓴다 */
  const onSdkError = (error: unknown) => {
    const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
    fail({ kind: 'sdk-error', code });
  };
  const onComplete = (response: unknown) => {
    const result = toPortOneResult(identityVerificationId, response);
    const code = typeof response === 'object' && response !== null ? (response as { code?: unknown }).code : undefined;
    finish({ kind: 'result', result }, { kind: 'result', failed: result.failed, code });
  };
  const processGone = () => fail({ kind: 'process-gone' });

  // 창을 열 때: 가림판 시간과 SDK 스크립트 읽기 제한 시간을 건다. 웹뷰가 주소를 담아 남기는 경고는 창이 열린 동안 버린다
  useEffect(() => {
    if (__DEV__ && Platform.OS === 'android') console.info(COVER_LOG);
    coverTimer.current = setTimeout(() => setLoading(false), COVER_MS);
    scriptTimer.current = setTimeout(() => {
      scriptTimer.current = null;
      // 스크립트가 정말 없을 때만 끝낸다(CHECK_SDK 가 SDK 오류 길로 알림 → onError). 확인조차 못 하면 바로 오류로
      const webview = controller.current?.webview;
      if (!webview) return fail({ kind: 'no-webview-timeout' });
      webview.injectJavaScript(CHECK_SDK);
    }, SDK_SCRIPT_LIMIT_MS);
    const loud = quietWebViewUrlLogs();
    return () => {
      for (const timer of [coverTimer, scriptTimer, dismissTimer]) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
      }
      loud();
    };
    // 창마다 한 번(key 가 바뀌면 이 부품이 새로 그려짐)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 인증 페이지로 넘어가기 시작했으면 SDK 스크립트는 읽혀 돈 것이다
  const onLoadStart = (event: LoadStartEvent) => {
    if (!isSdkStage(event.nativeEvent.url)) stopScriptTimer();
  };

  // 인증 페이지가 HTTP 오류 문서(400 이상)를 주면 읽기 끝이 정상으로 와도 결과가 오지 않으므로 창 오류로 끝낸다
  const onHttpError = (event: HttpErrorEvent) => {
    const { statusCode } = event.nativeEvent;
    if (typeof statusCode === 'number' && statusCode >= 400) fail({ kind: 'http', status: statusCode });
  };

  const onLoadEnd = (event: LoadEndEvent) => {
    const { url, code } = event.nativeEvent;
    // 페이지를 못 읽음(인터넷 끊김, 주소 못 찾음). 흰 화면이나 웹뷰 오류 화면에 머물지 않게 창 오류로 끝낸다
    if (typeof code === 'number') {
      event.preventDefault?.();
      return fail({ kind: 'load-error', code });
    }
    if (isSdkStage(url)) {
      // SDK 페이지(안드로이드는 about:blank 로 알려 올 수 있음): 스크립트를 읽었는지 스크립트가 스스로 보고 알린다.
      // SDK 페이지로 다 읽혔으면 스크립트 읽기는 끝났다(있으면 넘어가고, 없으면 CHECK_SDK 가 알림)
      controller.current?.webview?.injectJavaScript(CHECK_SDK);
      if (url?.startsWith(SDK_PAGE)) stopScriptTimer();
      return;
    }
    stopScriptTimer();
    setLoading(false);
  };

  return (
    <IdentityWindowFrame label="포트원 본인인증" visible={!hidden} onCancel={cancel} onDismiss={settle}>
      <Page title="본인인증" onBack={cancel} scroll={false} avoidKeyboard={Platform.OS !== 'android'}>
        <View style={styles.body}>
          {PORTONE_TEST_CHANNEL ? <Text style={styles.testNote}>테스트 채널, 실제 서비스 본인인증이 아니에요</Text> : null}
          <View style={styles.frame}>
            <IdentityVerification
              ref={controller}
              style={styles.web}
              request={sdkRequest}
              onComplete={onComplete}
              onError={onSdkError}
              onLoadStart={onLoadStart}
              onLoadEnd={onLoadEnd}
              onHttpError={onHttpError}
              onContentProcessDidTerminate={processGone}
              onRenderProcessGone={processGone}
              allowsBackForwardNavigationGestures={false}
              userAgent={userAgent}
            />
            {loading ? (
              <View style={styles.loading} accessible accessibilityLabel="본인인증 창을 여는 중">
                <ActivityIndicator color={colors.action} />
                <Text style={styles.loadingText}>본인인증 창을 여는 중이에요</Text>
              </View>
            ) : null}
          </View>
        </View>
      </Page>
    </IdentityWindowFrame>
  );
}
