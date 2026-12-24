// 앱 안 PDF 보기(안드로이드), 주인 진성민. iOS 는 PdfView.tsx, 웹은 PdfView.web.tsx.
// 안드로이드 웹뷰는 PDF 를 그리지 못해 기기에 있는 PdfRenderer 를 쓰는 react-native-pdf-renderer 로 그린다. 저장, 인쇄, 공유 버튼이 없는 보기 전용이다.
// 파일만 받으므로 받은 바이트를 앱 전용 캐시에 잠깐 쓰고 화면을 닫으면 지운다(src/lib/pdfTempFile.android.ts). 서버 PDF 주소는 넘기지 않는다.
// 쪽을 그림으로 그려 글자 고르기와 읽기 도구로 본문 읽기는 안 된다. 같은 내용은 차용증 보기 화면에 글로 있다.

import { useEffect, useRef, useState } from 'react';
import { UIManager, View } from 'react-native';
import PdfRendererView from 'react-native-pdf-renderer';

import { removePdfTemp, writePdfTemp } from '@/lib/pdfTempFile.android';

import type { PdfViewProps } from './PdfView';
import { styles } from './PdfView.styles';
import { spacing } from './theme';

/**
 * 쪽 그림의 긴 변 한도(픽셀). 확대해도 그림은 이보다 커지지 않는다(2048x2048x4바이트 = 약 17MB).
 * 한도 없이 크게 확대하면 안드로이드가 「too large bitmap」으로 앱을 끈다(패키지 이슈 26). 낮은 기기에서 꺼지면 1536 으로 낮춘다
 */
const MAX_PAGE_PIXELS = 2048;
/** 두 손가락, 두 번 누르기로 커지는 한도. 그림 한도 때문에 더 키워도 또렷해지지 않는다 */
const MAX_ZOOM = 4;

/** Expo Go 와 이 패키지를 넣기 전에 만든 개발 빌드에는 그리는 부품이 없다. 그대로 그리면 앱이 멈춰 개발 모드에서만 먼저 본다 */
const missingInThisBuild = () => __DEV__ && !UIManager.hasViewManagerConfig('RNPdfRendererView');

export function PdfView({ bytes, label, onError }: PdfViewProps) {
  const [file, setFile] = useState<{ bytes: PdfViewProps['bytes']; uri: string } | null>(null);
  const fail = useRef(onError);
  useEffect(() => {
    fail.current = onError;
  }, [onError]);

  useEffect(() => {
    let gone = false;
    let made: string | null = null;
    if (missingInThisBuild()) {
      console.warn('이 앱에는 PDF 보기 부품이 없어요. 개발 빌드를 다시 만들어 주세요(docs/frontend.md).');
      fail.current();
      return;
    }
    writePdfTemp(bytes).then(
      (uri) => {
        // 쓰는 사이 화면을 닫았으면 바로 지운다
        if (gone) return removePdfTemp(uri);
        made = uri;
        setFile({ bytes, uri });
      },
      () => {
        if (!gone) fail.current();
      },
    );
    return () => {
      gone = true;
      if (made) removePdfTemp(made);
    };
  }, [bytes]);

  // 바이트가 바뀌었으면 앞 파일은 지웠으므로 새 파일을 쓸 때까지 그리지 않는다
  const uri = file?.bytes === bytes ? file.uri : null;
  return (
    <View style={styles.view} accessible accessibilityLabel={label}>
      {uri ? (
        <PdfRendererView
          source={uri}
          style={styles.view}
          distanceBetweenPages={spacing.md}
          maxPageResolution={MAX_PAGE_PIXELS}
          maxZoom={MAX_ZOOM}
          onError={() => fail.current()}
        />
      ) : null}
    </View>
  );
}
