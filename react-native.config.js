// 네이티브 패키지를 어느 앱에 넣을지. react-native-pdf-renderer 는 안드로이드 PDF 보기(src/ui/PdfView.android.tsx)만 쓴다.
// iOS 는 react-native-webview 로 그리므로 뺀다. 여기서 빼야 자동 연결과 코드 생성에서 함께 빠진다(package.json 의 autolinking exclude 는 자동 연결만 뺌).
module.exports = {
  dependencies: {
    'react-native-pdf-renderer': { platforms: { ios: null } },
  },
};
