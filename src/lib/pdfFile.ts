// 받은 PDF 를 기기로 넘기기(차용증 내려받기 F4n)와 PDF 를 그릴 수 있는 기기인지, 주인 진성민
// 웹은 받은 바이트를 파일로 내려받고, 앱은 PDF 주소를 기기의 다른 앱으로 연다(다른 앱에서 저장됐는지는 알 수 없음, src/api/MISSING.md).
// 주소와 바이트는 로그나 저장소에 남기지 않는다.

import { Linking, Platform, UIManager } from 'react-native';

/**
 * 휴대폰, 태블릿 브라우저인지. 안드로이드 크롬은 iframe 의 PDF 대신 여는 버튼을 넣고, iOS 사파리는 첫 쪽만 보인다.
 * navigator.pdfViewerEnabled 는 PDF 로 바로 갈 때의 값이라 iframe 에는 쓸 수 없다. iPad 사파리는 자신을 Macintosh 라고 해 손가락 수로 가린다
 */
export function isMobileWeb(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  const { userAgent = '', maxTouchPoints = 0 } = navigator;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
}

/**
 * 안드로이드 앱에 PDF 를 그리는 부품(react-native-pdf-renderer)이 없는지. Expo Go 와 이 패키지를 넣기 전에 만든 개발 빌드가 그렇다.
 * 그대로 그리면 앱이 멈춘다. 배포용에는 늘 들어 있어 개발 모드에서만 본다
 */
export const missingPdfPart = (): boolean => __DEV__ && Platform.OS === 'android' && !UIManager.hasViewManagerConfig('RNPdfRendererView');

/** 이 기기에서 PDF 를 그릴 수 있는지(src/ui/PdfView). 휴대폰 브라우저와 그리는 부품이 없는 안드로이드 앱은 그리지 못한다 */
export const canShowPdf = (): boolean => !isMobileWeb() && !missingPdfPart();

/** 웹: 바이트를 name 파일로 내려받는다 */
export function savePdfOnWeb(bytes: Uint8Array<ArrayBuffer>, name: string): void {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // 브라우저가 내려받기를 시작한 뒤 지운다
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** 앱: 주소를 다른 앱(브라우저 등)으로 연다 */
export async function openPdfOutside(url: string): Promise<void> {
  await Linking.openURL(url);
}
