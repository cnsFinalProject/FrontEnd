// 입력칸 글자 수 계산, Field 가 쓴다, 주인 진성민
// RN 을 불러오지 않는다(node 테스트에서 읽음).

/**
 * 글자 수. 코드 포인트 단위로 센다: 한글, 영문, 서로게이트 쌍 이모지(😀)는 한 글자.
 * ZWJ 로 이은 이모지(👨‍👩‍👧)나 피부색이 붙은 이모지는 여러 글자로 센다. Field 는 자르기도 이 단위로만 한다(TextInput maxLength 는 UTF-16 단위라 쓰지 않음).
 */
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
