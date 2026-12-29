// 카카오에서 앱으로 돌아오는 주소 가려내기, 주인 탁유진
// iOS 는 카카오톡에서 돌아올 때 kakao{네이티브 앱 키}://oauth?code=... 로 앱을 연다. 이 주소는 카카오 SDK 가 받아 처리하는데,
// 같은 주소가 expo-router 에도 와서 그대로 두면 「없는 화면」이 뜨고 인가 코드가 앱 화면 주소에 남는다. app/+native-intent.ts 가 이 함수로 막는다.
// 주소와 코드는 로그에 남기지 않는다(AGENTS.md). 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

const KAKAO_RETURN = /^kakao[0-9a-z]+:\/\/oauth(?:[/?#]|$)/i;

/**
 * 앱으로 들어온 주소를 어느 화면으로 보낼지. 카카오에서 돌아온 주소면 보던 화면 그대로(null),
 * 그 주소로 앱이 새로 켜졌으면(initial) 첫 화면. 그 밖의 주소(초대 링크 등)는 그대로 둔다
 */
export function screenForSystemPath(path: string, initial: boolean): string | null {
  if (!KAKAO_RETURN.test(path)) return path;
  return initial ? '/' : null;
}
