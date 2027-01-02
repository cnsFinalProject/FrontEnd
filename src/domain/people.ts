// 사람 부름말: 실명에서 성을 뺀 이름(「이하린」 → 「하린」). 화면 글 「하린님이 QR을 찍었어요」, 「도윤님, 편한 방식으로 골라요」, 주인 진성민
// 피그마 1208 F2a 규칙: 「하린님」, 「도윤님」은 성을 뺀 부름말, 「이하린님」은 실명 전체. 이 파일은 node --test 로도 읽는다.

const HANGUL_NAME = /^[가-힣]+$/;
/** 가린 이름 가운데 둘째 글자가 보이는 것(「이하*」). 「이*」, 「이**」, 「이*린」은 아니다 */
const MASKED_WITH_GIVEN = /^[가-힣]{2}[가-힣]*\*[가-힣*]*$/;

/**
 * 성을 뺀 부름말. 한글 세 글자 이상이면 첫 글자(성)를 뺀다.
 * 두 글자 이름(「이준」)은 빼면 한 글자만 남아 그대로 둔다. 가린 이름(「이하*」), 한글이 아닌 이름, 빈 값도 그대로(앞뒤 빈칸만 뺌).
 * 두 글자 성(남궁, 제갈)은 구분하지 않는다(서버가 부름말을 주지 않아서, src/api/MISSING.md 와 별개로 화면 규칙만)
 */
export function callName(name: string): string {
  const trimmed = name.trim();
  if (!HANGUL_NAME.test(trimmed)) return trimmed;
  const chars = Array.from(trimmed);
  return chars.length >= 3 ? chars.slice(1).join('') : trimmed;
}

/**
 * 이름 동그라미에 넣는 글자: 부름말의 첫 글자(「이하린」 → 「하」). 한글 한 글자나 이모지 하나, 빈 값은 빈 글.
 * 가린 이름도 둘째 글자가 보이면 그 글자(「이하*」 → 「하」, 피그마 F2b), 안 보이면 첫 글자(「이*」 → 「이」). 연결 앞뒤로 글자가 바뀌지 않게.
 * 여기서 성을 빼므로 실명을 그대로 넘긴다(callName 을 먼저 부르면 네 글자 이름에서 두 번 빠진다)
 */
export function initialOf(name: string): string {
  const chars = Array.from(callName(name));
  return (MASKED_WITH_GIVEN.test(name.trim()) ? chars[1] : chars[0]) ?? '';
}
