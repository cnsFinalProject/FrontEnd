// 하단 탭을 숨길지, 주인 진성민(src/ui), 12.17 탁유진이 만듦(내 정보 묶음)
// 탭 안 세부 화면(내 정보 아래 F10b 계좌 관리, F10c 카카오 연결 등)은 위 뒤로 버튼으로 돌아가고 하단 메뉴가 없다(디자인 규칙 9, 피그마 F10b, F10c).
// 그래서 주소 조각(expo-router useSegments)이 탭 묶음 「(tabs)」 아래 두 칸보다 깊으면 하단 탭을 그리지 않는다.
// 예: ['(tabs)', 'me'] = F10a(보임), ['(tabs)', 'me', 'account'] = F10b(숨김). 첫 화면 index 는 조각에 나오지 않는다.
// 이 파일은 node --test 로도 읽는다.

export function isTabDetailOpen(segments: readonly string[]): boolean {
  return segments[0] === '(tabs)' && segments.length > 2 && segments[2] !== 'index';
}
