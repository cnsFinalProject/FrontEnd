// 입력칸 글자 수 계산, Field 가 쓴다, 주인 진성민
// RN 을 불러오지 않는다(node 테스트에서 읽음).

/** 보이는 글자 수. 이모지처럼 두 칸짜리 문자도 한 글자로 센다 */
export function charCount(value: string): number {
  return Array.from(value).length;
}

/** 「28 / 100」. max 가 없으면 「28」 */
export function countLabel(value: string, max?: number): string {
  const count = charCount(value);
  return max == null ? `${count}` : `${count} / ${max}`;
}

/** max 를 넘으면 앞에서 max 글자까지만 남긴다(붙여넣기로 넘친 경우) */
export function clampChars(value: string, max?: number): string {
  if (max == null) return value;
  const chars = Array.from(value);
  return chars.length > max ? chars.slice(0, max).join('') : value;
}
