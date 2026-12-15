// 고르기 칩 선택 계산, Choice 가 쓴다, 주인 진성민
// RN 을 불러오지 않는다(node 테스트에서 읽음).

/**
 * 칩 하나를 눌렀을 때 새 선택.
 * multiple 이면 넣고 빼기. 하나만 고르면 누른 것 하나로 바꾸고, 이미 고른 것을 다시 누르면 required 가 아닐 때 비운다.
 */
export function toggleChoice<T>(selected: readonly T[], value: T, multiple = false, required = false): T[] {
  const has = selected.includes(value);
  if (multiple) return has ? selected.filter((item) => item !== value) : [...selected, value];
  if (has) return required ? [value] : [];
  return [value];
}
