// 받은 PDF 를 기기로 넘기기(차용증 내려받기 F4n)와 앱 안에서 볼 수 있는지, 주인 진성민
// 웹은 받은 바이트를 파일로 내려받고, 앱은 PDF 주소를 기기의 다른 앱으로 연다(파일 저장 패키지가 없어 저장됐는지는 알 수 없음, src/api/MISSING.md).
// 주소와 바이트는 로그나 저장소에 남기지 않는다.

import { Linking, Platform } from 'react-native';

/** 이 기기가 앱 안에서 PDF 를 그릴 수 있는지(src/ui/PdfView). 안드로이드 웹뷰는 PDF 를 그리지 못한다 */
export const canShowPdf = (): boolean => Platform.OS !== 'android';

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
