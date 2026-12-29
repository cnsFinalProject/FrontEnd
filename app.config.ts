// 앱 설정에서 환경 변수를 읽어야 하는 것만 더한다, 주인 탁유진
// 나머지는 모두 app.json 에 있다(여기서 config 로 받는다). app.json 은 환경 변수를 읽지 못해서 카카오 설정만 여기 둔다.
// 카카오 설정(@react-native-kakao/core 플러그인)은 카카오에서 앱으로 돌아오는 주소(kakao{네이티브 앱 키}://oauth)를 Android, iOS 에 적는다.
// 키가 없으면 플러그인이 오류를 내므로 넣지 않는다. 그래서 키가 없어도 웹, 개발 서버, 자동 검사, 앱 만들기는 그대로 된다(카카오만 「준비 중」, src/lib/kakao.ts).
// 키를 새로 넣거나 바꾸면 개발 빌드를 다시 만들어야 한다. 값은 .env 나 EAS 환경 변수에만 두고 여기에 적지 않는다.

import type { ConfigContext, ExpoConfig } from 'expo/config';

export default function appConfig({ config }: ConfigContext): ExpoConfig {
  // name, slug 는 app.json 에 늘 있다
  const base = config as ExpoConfig;
  const nativeAppKey = (process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY ?? '').trim();
  if (!nativeAppKey) return base;
  return {
    ...base,
    plugins: [
      ...(base.plugins ?? []),
      ['@react-native-kakao/core', { nativeAppKey, android: { authCodeHandlerActivity: true }, ios: { handleKakaoOpenUrl: true } }],
    ],
  };
}
