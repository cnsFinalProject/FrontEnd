// 앱 안 PDF 보기(휴대폰 앱), 주인 진성민. 차용증 보기 F4n s4(4.4.10)가 먼저 쓰고 7d, 7n, F9e b3 이 같이 쓸 자리
// 웹은 PdfView.web.tsx(브라우저 PDF 보기)가 쓰여 웹뷰 패키지가 웹 번들에 들어가지 않는다.
// iOS 는 이미 있는 react-native-webview 에 받은 바이트를 data 주소로 넣는다. 서버 PDF 주소는 웹뷰에 주지 않는다.
// 안드로이드 웹뷰는 PDF 를 그리지 못한다(PDF_VIEW_READY false). PDF 패키지를 정하면 여기만 바꾼다(src/api/MISSING.md).
// 웹뷰 경고에는 주소(여기서는 문서 바이트)가 실릴 수 있어 onError 를 꼭 주고, 문서 밖으로 가는 이동은 막는다.

import { useMemo } from 'react';
import { Platform } from 'react-native';
import { WebView } from 'react-native-webview';

import { bytesToBase64 } from '@/lib/base64';

import { styles } from './PdfView.styles';

/** 이 기기가 앱 안에서 PDF 를 그릴 수 있는지 */
export const PDF_VIEW_READY = Platform.OS === 'ios';

export type PdfViewProps = {
  bytes: Uint8Array<ArrayBuffer>;
  /** 읽기 도구가 읽는 이름. 예: 「차용증 PDF」 */
  label: string;
  /** 브라우저 PDF 도구 줄(내려받기 버튼이 있음)을 숨긴다. 웹만 */
  hideToolbar?: boolean;
  onError: () => void;
};

export function PdfView({ bytes, label, onError }: PdfViewProps) {
  const uri = useMemo(() => `data:application/pdf;base64,${bytesToBase64(bytes)}`, [bytes]);
  return (
    <WebView
      source={{ uri }}
      style={styles.view}
      accessibilityLabel={label}
      // 목록 밖 주소는 웹뷰가 다른 앱으로 열므로 모두 받아 놓고 아래에서 막는다
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={(request) => request.url.startsWith('data:application/pdf') || request.url === 'about:blank'}
      javaScriptEnabled={false}
      incognito
      onError={(event) => {
        event.preventDefault();
        onError();
      }}
      onContentProcessDidTerminate={onError}
    />
  );
}
