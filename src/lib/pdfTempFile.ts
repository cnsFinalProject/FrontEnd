// PDF 를 그리려고 잠깐 쓰는 파일, 주인 진성민. 안드로이드만 쓴다(pdfTempFile.android.ts).
// 웹과 iOS 는 받은 바이트를 메모리에서 바로 그리므로 할 일이 없다. 이 파일 덕분에 웹과 iOS 묶음에 expo-file-system 코드가 들어가지 않는다.

/** 앱 시작 때 한 번: 지난번에 남은 파일을 지우고, 로그인이나 로그아웃 때도 지우게 한다 */
export function installPdfTempFiles(): void {}
